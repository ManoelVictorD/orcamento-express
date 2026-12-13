/**
 * property.test.ts — testes de propriedade (fast-check, baseline A21).
 *
 * Em vez de exemplos fixos, cada propriedade é verificada contra centenas
 * de entradas geradas aleatoriamente (com semente fixa do Vitest, para o
 * mesmo `npm test` gerar os mesmos casos em qualquer máquina). Se uma
 * propriedade falhar, o fast-check reduz o caso até o menor contraexemplo.
 *
 * Propriedades cobertas (funções puras de src/lib):
 * - money.ts: round-trip formatação↔parse, teto e não-negatividade do parse,
 *   conversão reais↔centavos sem perda, teto do arredondamento.
 * - quote.ts: invariantes do cálculo (total nunca negativo, desconto
 *   travado no subtotal, soma das linhas), numeração sem reuso,
 *   validade/expiração consistentes.
 * - schemas.ts: desconto e telefone aceitam exatamente o intervalo válido.
 * - whatsapp.ts: normalização do número, URL sempre válida e reversível.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  ceilCents,
  centsToReais,
  formatBRL,
  parseBRLToCents,
  reaisToCents,
} from '../money';
import {
  calculateTotals,
  formatQuantity,
  isExpired,
  nextQuoteNumber,
  validityDate,
} from '../quote';
import { discountSchema, phoneSchema } from '../schemas';
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  digitsOnly,
  normalizeWhatsAppNumber,
  type WhatsAppQuote,
} from '../whatsapp';

const MAX_CENTS = 9_999_999_999;

describe('money — propriedades', () => {
  it('formatBRL → parseBRLToCents é identidade para qualquer valor válido', () => {
    fc.assert(
      fc.property(fc.integer({ max: MAX_CENTS, min: 0 }), (cents) => {
        expect(parseBRLToCents(formatBRL(cents))).toBe(cents);
      }),
    );
  });

  it('parseBRLToCents nunca devolve negativo nem acima do teto, para qualquer texto', () => {
    fc.assert(
      fc.property(fc.string(), (text) => {
        const result = parseBRLToCents(text);
        if (result !== null) {
          expect(Number.isInteger(result)).toBe(true);
          expect(result).toBeGreaterThanOrEqual(0);
          expect(result).toBeLessThanOrEqual(MAX_CENTS);
        }
      }),
    );
  });

  it('reaisToCents(cents/100) devolve os centavos exatos', () => {
    fc.assert(
      fc.property(fc.integer({ max: 1_000_000_000, min: 0 }), (cents) => {
        expect(reaisToCents(cents / 100)).toBe(cents);
      }),
    );
  });

  it('centsToReais é o inverso exato de reaisToCents em valores inteiros', () => {
    fc.assert(
      fc.property(fc.integer({ max: 1_000_000_000, min: 0 }), (cents) => {
        expect(centsToReais(cents)).toBe(cents / 100);
      }),
    );
  });

  it('ceilCents(x) é o menor inteiro >= x', () => {
    fc.assert(
      fc.property(fc.double({ max: 1e9, min: -1e9, noNaN: true }), (value) => {
        const result = ceilCents(value);
        expect(Number.isInteger(result)).toBe(true);
        expect(result).toBeGreaterThanOrEqual(value);
        // ceil(x) − 1 < x (em float, x + 1 arredonda para 1 quando x é
        // subnormal, então a comparação é feita do lado do teto).
        expect(result === value || result - 1 < value).toBe(true);
      }),
    );
  });

  it('formatBRL de inteiro é sempre parseável e nunca lança', () => {
    fc.assert(
      fc.property(fc.integer({ max: MAX_CENTS, min: 0 }), (cents) => {
        expect(() => formatBRL(cents)).not.toThrow();
        expect(formatBRL(cents)).toContain('R$');
      }),
    );
  });
});

describe('quote — propriedades do cálculo', () => {
  const itemArb = fc.record({
    quantity: fc.double({ max: 100, min: 0.01, noNaN: true }),
    unitPriceCents: fc.integer({ max: 10_000_000, min: 0 }),
  });
  const discountArb = fc.oneof(
    fc.record({
      type: fc.constant('percent' as const),
      value: fc.double({ max: 100, min: 0, noNaN: true }),
    }),
    fc.record({
      type: fc.constant('fixed' as const),
      value: fc.integer({ max: MAX_CENTS, min: 0 }),
    }),
  );

  it('total = subtotal − desconto; desconto nunca passa do subtotal; total nunca negativo', () => {
    fc.assert(
      fc.property(fc.array(itemArb, { maxLength: 10 }), discountArb, (items, discount) => {
        const totals = calculateTotals(items, discount);
        expect(totals.subtotalCents).toBeGreaterThanOrEqual(0);
        expect(totals.discountCents).toBeLessThanOrEqual(totals.subtotalCents);
        expect(totals.totalCents).toBe(totals.subtotalCents - totals.discountCents);
        expect(totals.totalCents).toBeGreaterThanOrEqual(0);
      }),
    );
  });

  it('subtotal é a soma dos totais de linha arredondados', () => {
    fc.assert(
      fc.property(fc.array(itemArb, { maxLength: 10 }), (items) => {
        const totals = calculateTotals(items, { type: 'percent', value: 0 });
        const expected = items.reduce(
          (sum, item) => sum + Math.round(item.quantity * item.unitPriceCents),
          0,
        );
        expect(totals.subtotalCents).toBe(expected);
      }),
    );
  });

  it('desconto de 0% não muda o total; desconto de 100% zera o total', () => {
    fc.assert(
      fc.property(fc.array(itemArb, { maxLength: 10, minLength: 1 }), (items) => {
        const zero = calculateTotals(items, { type: 'percent', value: 0 });
        expect(zero.totalCents).toBe(zero.subtotalCents);
        const full = calculateTotals(items, { type: 'percent', value: 100 });
        expect(full.totalCents).toBe(0);
        expect(full.discountCents).toBe(full.subtotalCents);
      }),
    );
  });

  it('nextQuoteNumber nunca reutiliza número do mesmo ano e avança do maior', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ max: 9999, min: 1 }), { maxLength: 20 }),
        fc.array(fc.integer({ max: 9999, min: 1 }), { maxLength: 5 }),
        (sameYear, otherYear) => {
          const now = new Date('2026-06-15T12:00:00-03:00');
          const existing = [
            ...sameYear.map((n) => `2026-${String(n).padStart(4, '0')}`),
            ...otherYear.map((n) => `2025-${String(n).padStart(4, '0')}`),
          ];
          const next = nextQuoteNumber(existing, now);
          // 4 dígitos com zero à esquerda; acima de 9999 o número cresce
          // (padStart não trunca) — o que importa é nunca reutilizar.
          expect(next).toMatch(/^2026-\d{4,}$/);
          const nextSeq = Number(next.slice(5));
          const maxSame = sameYear.length > 0 ? Math.max(...sameYear) : 0;
          expect(nextSeq).toBe(maxSame + 1);
          expect(existing).not.toContain(next);
        },
      ),
    );
  });

  it('validityDate soma exatamente os dias; isExpired é consistente com ela', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 1_800_000_000_000, min: 1_500_000_000_000 }),
        fc.integer({ max: 90, min: 1 }),
        fc.integer({ max: 1_900_000_000_000, min: 1_400_000_000_000 }),
        (createdAt, validityDays, now) => {
          const expiry = validityDate(createdAt, validityDays);
          expect(expiry.getTime()).toBe(createdAt + validityDays * 24 * 60 * 60 * 1000);
          expect(isExpired(createdAt, validityDays, now)).toBe(expiry.getTime() < now);
        },
      ),
    );
  });

  it('formatQuantity nunca devolve "—" para número finito', () => {
    fc.assert(
      fc.property(fc.double({ max: 10_000, min: 0.01, noNaN: true }), (quantity) => {
        expect(formatQuantity(quantity)).not.toBe('—');
      }),
    );
  });
});

describe('schemas — propriedades de validação', () => {
  it('desconto percentual aceita 0–100 e rejeita fora; fixo aceita 0–teto', () => {
    fc.assert(
      fc.property(fc.double({ max: 200, min: -10, noNaN: true }), (value) => {
        const percent = discountSchema.safeParse({ type: 'percent', value });
        expect(percent.success).toBe(value >= 0 && value <= 100);
        const fixed = discountSchema.safeParse({ type: 'fixed', value });
        expect(fixed.success).toBe(value >= 0 && value <= MAX_CENTS);
      }),
    );
  });

  it('telefone só com caracteres permitidos sempre passa; com letra, nunca', () => {
    fc.assert(
      fc.property(
        fc.string({
          maxLength: 20,
          minLength: 0,
          unit: fc.constantFrom(...'+() -0123456789'.split('')),
        }),
        (phone) => {
          expect(phoneSchema.safeParse(phone).success).toBe(true);
        },
      ),
    );
    fc.assert(
      fc.property(fc.string({ minLength: 1, unit: fc.constantFrom(..."abcXYZ;".split('')) }), (junk) => {
        expect(phoneSchema.safeParse(junk).success).toBe(false);
      }),
    );
  });
});

describe('whatsapp — propriedades', () => {
  it('digitsOnly devolve só dígitos, nunca mais longo que a entrada', () => {
    fc.assert(
      fc.property(fc.string(), (text) => {
        const digits = digitsOnly(text);
        expect(digits).toMatch(/^\d*$/);
        expect(digits.length).toBeLessThanOrEqual(text.length);
      }),
    );
  });

  it('normalizeWhatsAppNumber: 10/11 dígitos ganham 55; 12/13 ficam; resto vira vazio', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 15, unit: fc.constantFrom(..."0123456789".split('')) }), (digits) => {
        const normalized = normalizeWhatsAppNumber(digits);
        const dddOk = (d: string) => Number(d) >= 11 && Number(d) <= 99;
        if (digits.length === 10 || digits.length === 11) {
          expect(normalized).toBe(dddOk(digits.slice(0, 2)) ? `55${digits}` : '');
        } else if (digits.length === 12 || digits.length === 13) {
          expect(normalized).toBe(
            digits.startsWith('55') && dddOk(digits.slice(2, 4)) ? digits : '',
          );
        } else {
          expect(normalized).toBe('');
        }
      }),
    );
  });

  it('buildWhatsAppUrl é reversível: decodificar o ?text= devolve a mensagem exata', () => {
    const quoteArb: fc.Arbitrary<WhatsAppQuote> = fc.record({
      clientName: fc.string({ maxLength: 80 }),
      createdAt: fc.integer({ max: 1_800_000_000_000, min: 1_700_000_000_000 }),
      lines: fc.array(
        fc.record({
          lineTotalCents: fc.integer({ max: 1_000_000, min: 0 }),
          name: fc.string({ maxLength: 80 }),
          quantity: fc.double({ max: 100, min: 0.01, noNaN: true }),
          unit: fc.constantFrom('un', 'hora', 'diária', 'm²'),
          unitPriceCents: fc.integer({ max: 1_000_000, min: 0 }),
        }),
        { maxLength: 5 },
      ),
      notes: fc.string({ maxLength: 200 }),
      number: fc.string({ maxLength: 12 }),
      providerName: fc.string({ maxLength: 80 }),
      providerPhone: fc.string({ maxLength: 20 }),
      providerTrade: fc.string({ maxLength: 80 }),
      totals: fc.record({
        discountCents: fc.integer({ max: 1_000_000, min: 0 }),
        subtotalCents: fc.integer({ max: 1_000_000, min: 0 }),
        totalCents: fc.integer({ max: 1_000_000, min: 0 }),
      }),
      validityDays: fc.integer({ max: 90, min: 1 }),
    });
    fc.assert(
      fc.property(quoteArb, fc.string({ maxLength: 20 }), (quote, phone) => {
        const url = buildWhatsAppUrl(quote, phone);
        expect(url.startsWith('https://wa.me/')).toBe(true);
        expect(url).not.toContain('<');
        expect(url).not.toContain(' ');
        const encoded = url.split('?text=')[1];
        expect(decodeURIComponent(encoded ?? '')).toBe(buildWhatsAppMessage(quote));
      }),
    );
  });

  it('a mensagem sempre contém o número do orçamento e o total formatado', () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 9999, min: 1 }),
        fc.integer({ max: 1_000_000, min: 0 }),
        (seq, totalCents) => {
          const quote: WhatsAppQuote = {
            clientName: 'Cliente',
            createdAt: new Date('2026-12-07T10:00:00-03:00').getTime(),
            lines: [],
            notes: '',
            number: `2026-${String(seq).padStart(4, '0')}`,
            providerName: 'Prestador',
            providerPhone: '',
            providerTrade: '',
            totals: { discountCents: 0, subtotalCents: totalCents, totalCents },
            validityDays: 15,
          };
          const message = buildWhatsAppMessage(quote);
          expect(message).toContain(quote.number);
          expect(message).toContain(formatBRL(totalCents));
        },
      ),
    );
  });
});
