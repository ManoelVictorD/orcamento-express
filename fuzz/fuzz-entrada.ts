// fuzz-entrada.ts — fuzzing da entrada não confiável (A46, 14/12/2026).
//
// Entrada NÃO CONFIÁVEL: tudo que a pessoa digita/importa (formulários,
// valores em texto, itens do orçamento). Propriedades: safeParse nunca
// lança para QUALQUER valor JSON; valor aceito respeita os limites de
// src/lib/schemas.ts; parseBRLToCents nunca devolve fora de [0, teto];
// calculateTotals nunca devolve total negativo nem desconto > subtotal
// para itens/desconto dentro dos limites do schema — e rejeita com
// RangeError (documentado) fora deles, nunca quebra com outro erro.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseBRLToCents } from '../src/lib/money';
import { calculateTotals } from '../src/lib/quote';
import {
  catalogItemInputSchema,
  clientInputSchema,
  discountSchema,
  providerInputSchema,
  quoteInputSchema,
  quoteItemInputSchema,
} from '../src/lib/schemas';

const RUNS = Number(
  (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.['FUZZ_RUNS'] ?? 1000,
);
const MAX_CENTS = 9_999_999_999;

const SCHEMAS = [
  ['catalogItem', catalogItemInputSchema],
  ['quoteItem', quoteItemInputSchema],
  ['discount', discountSchema],
  ['provider', providerInputSchema],
  ['client', clientInputSchema],
  ['quote', quoteInputSchema],
] as const;

describe('fuzzing da entrada (A46)', () => {
  for (const [name, schema] of SCHEMAS) {
    it(`safeParse de ${name} nunca lança exceção`, () => {
      fc.assert(
        fc.property(fc.jsonValue(), (raw) => {
          expect(typeof schema.safeParse(raw).success).toBe('boolean');
        }),
        { numRuns: RUNS },
      );
    });
  }

  it('orçamento aceito respeita os limites documentados', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (raw) => {
        const parsed = quoteInputSchema.safeParse(raw);
        if (!parsed.success) return;
        expect(parsed.data.items.length).toBeGreaterThanOrEqual(1);
        expect(parsed.data.items.length).toBeLessThanOrEqual(100);
        for (const item of parsed.data.items) {
          expect(item.quantity).toBeGreaterThan(0);
          expect(item.quantity).toBeLessThanOrEqual(10_000);
          expect(Number.isInteger(item.unitPriceCents)).toBe(true);
          expect(item.unitPriceCents).toBeGreaterThanOrEqual(0);
          expect(item.unitPriceCents).toBeLessThanOrEqual(MAX_CENTS);
        }
        expect(parsed.data.validityDays).toBeGreaterThanOrEqual(1);
        expect(parsed.data.validityDays).toBeLessThanOrEqual(90);
      }),
      { numRuns: RUNS },
    );
  });

  it('parseBRLToCents: qualquer texto -> null ou centavos em [0, teto]', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 64 }), (text) => {
        const cents = parseBRLToCents(text);
        if (cents === null) return;
        expect(Number.isInteger(cents)).toBe(true);
        expect(cents).toBeGreaterThanOrEqual(0);
        expect(cents).toBeLessThanOrEqual(MAX_CENTS);
      }),
      { numRuns: RUNS },
    );
  });

  it('calculateTotals: total nunca negativo, desconto nunca passa do subtotal', () => {
    const item = fc.record({
      quantity: fc.double({ max: 10_000, min: 0.01, noNaN: true }),
      unitPriceCents: fc.integer({ max: 1_000_000_000, min: 0 }),
    });
    const discount = fc.oneof(
      fc.record({
        type: fc.constant('percent' as const),
        value: fc.double({ max: 100, min: 0, noNaN: true }),
      }),
      fc.record({
        type: fc.constant('fixed' as const),
        value: fc.integer({ max: MAX_CENTS, min: 0 }),
      }),
    );
    fc.assert(
      fc.property(fc.array(item, { maxLength: 100 }), discount, (items, d) => {
        const totals = calculateTotals(items, d);
        expect(totals.subtotalCents).toBeGreaterThanOrEqual(0);
        expect(totals.discountCents).toBeGreaterThanOrEqual(0);
        expect(totals.discountCents).toBeLessThanOrEqual(totals.subtotalCents);
        expect(totals.totalCents).toBe(totals.subtotalCents - totals.discountCents);
        expect(totals.totalCents).toBeGreaterThanOrEqual(0);
      }),
      { numRuns: RUNS },
    );
  });
});
