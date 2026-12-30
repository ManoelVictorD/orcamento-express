import { describe, expect, it } from "vitest";
import { calculateTotals } from "../quote";
import type { DiscountInput } from "../schemas";

// A196 ESP-14: pares entre quantidade, preço unitário, tipo e valor
// do desconto, que interagem no total em centavos.
describe("pares de parâmetros do orçamento (A196)", () => {
  it("cobre os pares e nunca deixa total negativo nem desconto maior que o subtotal", () => {
    const quantidades = [1, 2.5, 40];
    const precos = [0, 4990, 250000];
    const descontos: DiscountInput[] = [
      { type: "percent", value: 0 },
      { type: "percent", value: 10 },
      { type: "percent", value: 100 },
      { type: "fixed", value: 1500 },
      { type: "fixed", value: 99999999 },
    ];
    const pares = new Set<string>();
    for (const q of quantidades)
      for (const p of precos)
        for (const [di, d] of descontos.entries()) {
          const valores = [q, p, di];
          for (let i = 0; i < 3; i++)
            for (let j = i + 1; j < 3; j++)
              pares.add(`${i}:${valores[i]}|${j}:${valores[j]}`);
          const t = calculateTotals([{ quantity: q, unitPriceCents: p }], d);
          expect(t.subtotalCents).toBe(Math.round(q * p));
          expect(t.discountCents).toBeLessThanOrEqual(t.subtotalCents);
          expect(t.totalCents).toBe(t.subtotalCents - t.discountCents);
          expect(t.totalCents).toBeGreaterThanOrEqual(0);
        }
    expect(pares.size).toBe(3 * 3 + 3 * 5 + 3 * 5);
  });
});
