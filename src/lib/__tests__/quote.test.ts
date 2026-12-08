import { describe, expect, it } from 'vitest';
import {
  calculateTotals,
  formatDateBR,
  formatQuantity,
  isExpired,
  lineTotalCents,
  nextQuoteNumber,
  validityDate,
} from '../quote';
import type { DiscountInput } from '../schemas';

const noDiscount: DiscountInput = { type: 'percent', value: 0 };

describe('calculateTotals', () => {
  it('soma quantidade × preço unitário em centavos', () => {
    const totals = calculateTotals(
      [
        { quantity: 2, unitPriceCents: 28000 },
        { quantity: 10.5, unitPriceCents: 6500 },
      ],
      noDiscount,
    );
    // 2 × 280,00 = 560,00; 10,5 × 65,00 = 682,50; total 1.242,50.
    expect(totals.subtotalCents).toBe(124250);
    expect(totals.discountCents).toBe(0);
    expect(totals.totalCents).toBe(124250);
  });

  it('desconto percentual arredonda para o centavo mais próximo', () => {
    const totals = calculateTotals([{ quantity: 1, unitPriceCents: 333 }], {
      type: 'percent',
      value: 10,
    });
    expect(totals.subtotalCents).toBe(333);
    expect(totals.discountCents).toBe(33); // 33,3 → 33
    expect(totals.totalCents).toBe(300);
  });

  it('desconto de 100% zera o total, nunca negativa', () => {
    const totals = calculateTotals([{ quantity: 1, unitPriceCents: 10000 }], {
      type: 'percent',
      value: 100,
    });
    expect(totals.totalCents).toBe(0);
  });

  it('desconto fixo maior que o subtotal é travado no subtotal', () => {
    const totals = calculateTotals([{ quantity: 1, unitPriceCents: 5000 }], {
      type: 'fixed',
      value: 99999,
    });
    expect(totals.discountCents).toBe(5000);
    expect(totals.totalCents).toBe(0);
  });

  it('quantidade fracionária multiplica com arredondamento por linha', () => {
    expect(lineTotalCents({ quantity: 2.5, unitPriceCents: 333 })).toBe(833); // 832,5 → 833
  });

  it('orçamento sem itens totaliza zero', () => {
    expect(calculateTotals([], noDiscount)).toEqual({
      discountCents: 0,
      subtotalCents: 0,
      totalCents: 0,
    });
  });

  it('rejeita item com valor inválido em vez de calcular errado', () => {
    expect(() =>
      calculateTotals([{ quantity: Number.NaN, unitPriceCents: 100 }], noDiscount),
    ).toThrow(RangeError);
  });
});

describe('nextQuoteNumber', () => {
  it('começa em 0001 quando não há números', () => {
    expect(nextQuoteNumber([], new Date('2026-12-07T10:00:00-03:00'))).toBe('2026-0001');
  });

  it('incrementa o maior número do ano e nunca reutiliza', () => {
    expect(
      nextQuoteNumber(['2026-0001', '2026-0003', '2026-0002'], new Date('2026-12-07T10:00:00-03:00')),
    ).toBe('2026-0004');
  });

  it('ignora números de outros anos', () => {
    expect(
      nextQuoteNumber(['2025-0099', '2026-0001'], new Date('2026-12-07T10:00:00-03:00')),
    ).toBe('2026-0002');
  });

  it('ignora entradas malformadas sem quebrar', () => {
    expect(
      nextQuoteNumber(['lixo', '2026-abc', '2026-0005'], new Date('2026-12-07T10:00:00-03:00')),
    ).toBe('2026-0006');
  });
});

describe('validade', () => {
  it('calcula a data de validade a partir da criação', () => {
    const created = new Date('2026-12-07T10:00:00-03:00').getTime();
    expect(formatDateBR(validityDate(created, 15))).toBe('22/12/2026');
  });

  it('detecta validade vencida', () => {
    const created = new Date('2026-12-01T10:00:00-03:00').getTime();
    const now = new Date('2026-12-20T10:00:00-03:00').getTime();
    expect(isExpired(created, 15, now)).toBe(true);
    expect(isExpired(created, 30, now)).toBe(false);
  });
});

describe('formatação', () => {
  it('formata data inválida sem quebrar', () => {
    expect(formatDateBR(Number.NaN)).toBe('—');
    expect(formatDateBR(new Date('2026-12-07T10:00:00-03:00').getTime())).toBe('07/12/2026');
  });

  it('formata quantidade sem zeros desnecessários', () => {
    expect(formatQuantity(3)).toBe('3');
    expect(formatQuantity(2.5)).toBe('2,5');
    expect(formatQuantity(10.25)).toBe('10,25');
    expect(formatQuantity(Number.NaN)).toBe('—');
  });
});
