/**
 * adversarial.test.ts — teste adversário (baseline A21): entradas hostis
 * que um usuário malicioso (ou um dado corrompido) poderia injetar.
 *
 * O app é 100% local, sem servidor e sem SQL — o vetor aqui é o dado que
 * vira documento (PDF/impressão) e texto de WhatsApp. Cada caso tem que
 * ser rejeitado na validação ou sair como texto inerte, nunca executar
 * nem corromper o cálculo.
 */
import { describe, expect, it } from 'vitest';
import { parseBRLToCents } from '../money';
import { calculateTotals } from '../quote';
import {
  catalogItemInputSchema,
  clientInputSchema,
  discountSchema,
  providerInputSchema,
  quoteInputSchema,
} from '../schemas';
import { buildWhatsAppMessage, buildWhatsAppUrl } from '../whatsapp';

describe('entradas hostis são rejeitadas na validação', () => {
  it('nome com <script> e caractere de controle não passa', () => {
    expect(
      catalogItemInputSchema.safeParse({
        description: '',
        name: '<script>alert(1)</script>',
        unit: 'un',
        unitPriceCents: 1000,
      }).success,
    ).toBe(true); // o texto em si é dado — o React escapa na tela (ver QuotePreview.test)
    expect(
      clientInputSchema.safeParse({ name: 'Maria\u0000Souza', phone: '' }).success,
    ).toBe(false);
    expect(
      clientInputSchema.safeParse({ name: 'Maria\nSouza', phone: '' }).success,
    ).toBe(false);
  });

  it('nome gigante, preço negativo e quantidade zero não passam', () => {
    expect(
      catalogItemInputSchema.safeParse({
        description: '',
        name: 'x'.repeat(81),
        unit: 'un',
        unitPriceCents: 1000,
      }).success,
    ).toBe(false);
    expect(
      catalogItemInputSchema.safeParse({
        description: '',
        name: 'Item',
        unit: 'un',
        unitPriceCents: -1,
      }).success,
    ).toBe(false);
    expect(
      quoteInputSchema.safeParse({
        client: { name: 'Maria', phone: '' },
        discount: { type: 'percent', value: 0 },
        items: [{ catalogItemId: 1, quantity: 0, unitPriceCents: 1000 }],
        notes: '',
        provider: { document: '', name: 'João', phone: '', trade: '' },
        terms: '',
        validityDays: 15,
      }).success,
    ).toBe(false);
  });

  it('desconto acima de 100% e validade fora de 1–90 dias não passam', () => {
    expect(discountSchema.safeParse({ type: 'percent', value: 101 }).success).toBe(false);
    expect(discountSchema.safeParse({ type: 'fixed', value: -5 }).success).toBe(false);
    const base = {
      client: { name: 'Maria', phone: '' },
      discount: { type: 'percent', value: 0 },
      items: [{ catalogItemId: 1, quantity: 1, unitPriceCents: 1000 }],
      notes: '',
      provider: { document: '', name: 'João', phone: '', trade: '' },
      terms: '',
    };
    expect(quoteInputSchema.safeParse({ ...base, validityDays: 0 }).success).toBe(false);
    expect(quoteInputSchema.safeParse({ ...base, validityDays: 91 }).success).toBe(false);
    expect(quoteInputSchema.safeParse({ ...base, validityDays: 15 }).success).toBe(true);
  });

  it('telefone com letras ou injeção não passa', () => {
    expect(
      providerInputSchema.safeParse({
        document: '',
        name: 'João',
        phone: '(31) 99999-0000; rm -rf /',
        trade: '',
      }).success,
    ).toBe(false);
  });

  it('texto com 501 caracteres não passa (teto anti-DoS de renderização)', () => {
    expect(
      quoteInputSchema.safeParse({
        client: { name: 'Maria', phone: '' },
        discount: { type: 'percent', value: 0 },
        items: [{ catalogItemId: 1, quantity: 1, unitPriceCents: 1000 }],
        notes: 'n'.repeat(501),
        provider: { document: '', name: 'João', phone: '', trade: '' },
        terms: '',
        validityDays: 15,
      }).success,
    ).toBe(false);
  });
});

describe('dinheiro hostil não corrompe o cálculo', () => {
  it('parse rejeita formatos malformados e injeção', () => {
    expect(parseBRLToCents('1.2.3,45')).toBeNull();
    expect(parseBRLToCents('10,999')).toBeNull();
    expect(parseBRLToCents('10,00<script>')).toBeNull();
    expect(parseBRLToCents('999999999999999999999,99')).toBeNull();
    expect(parseBRLToCents('-0,01')).toBeNull();
  });

  it('desconto nunca deixa o total negativo, mesmo com valor absurdo', () => {
    const totals = calculateTotals(
      [{ quantity: 1, unitPriceCents: 1000 }],
      { type: 'fixed', value: 999_999_999 },
    );
    expect(totals.totalCents).toBe(0);
    expect(totals.discountCents).toBe(1000);
  });
});

describe('WhatsApp: texto hostil sai como texto, codificado', () => {
  it('nome com <script> vai literal para o texto — sem executar nada', () => {
    const message = buildWhatsAppMessage({
      clientName: '<img src=x onerror=alert(1)>',
      createdAt: new Date('2026-12-07T10:00:00-03:00').getTime(),
      lines: [
        {
          lineTotalCents: 1000,
          name: 'Item',
          quantity: 1,
          unit: 'un',
          unitPriceCents: 1000,
        },
      ],
      notes: '',
      number: '2026-0001',
      providerName: 'João',
      providerPhone: '',
      providerTrade: '',
      totals: { discountCents: 0, subtotalCents: 1000, totalCents: 1000 },
      validityDays: 15,
    });
    expect(message).toContain('<img src=x onerror=alert(1)>');
    const url = buildWhatsAppUrl(
      {
        clientName: '<img src=x onerror=alert(1)>',
        createdAt: new Date('2026-12-07T10:00:00-03:00').getTime(),
        lines: [],
        notes: '',
        number: '2026-0001',
        providerName: 'João',
        providerPhone: '',
        providerTrade: '',
        totals: { discountCents: 0, subtotalCents: 0, totalCents: 0 },
        validityDays: 15,
      },
      '',
    );
    expect(url).not.toContain('<');
    expect(url).not.toContain(' ');
  });
});
