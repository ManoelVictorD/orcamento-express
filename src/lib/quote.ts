/**
 * quote.ts — cálculo puro do orçamento (sem DOM, sem banco, testável).
 *
 * Tudo em centavos inteiros. O desconto percentual é calculado sobre o
 * subtotal e arredondado para o centavo mais próximo (metade para cima);
 * o desconto nunca pode deixar o total negativo — é travado no subtotal.
 */
import type { DiscountInput, QuoteItemInput } from './schemas';

export interface QuoteTotals {
  /** Soma de quantidade × preço unitário de todos os itens, em centavos. */
  subtotalCents: number;
  /** Valor do desconto aplicado, em centavos (0 quando não há desconto). */
  discountCents: number;
  /** subtotal − desconto, nunca negativo, em centavos. */
  totalCents: number;
}

export function calculateTotals(
  items: Pick<QuoteItemInput, 'quantity' | 'unitPriceCents'>[],
  discount: DiscountInput,
): QuoteTotals {
  if (!Number.isFinite(discount.value) || discount.value < 0) {
    throw new RangeError('Desconto inválido no cálculo do orçamento.');
  }
  if (discount.type === 'percent' && discount.value > 100) {
    throw new RangeError('Desconto percentual acima de 100%.');
  }
  const subtotalCents = items.reduce((sum, item) => {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0 || item.quantity > 10_000) {
      throw new RangeError('Quantidade inválida no cálculo do orçamento.');
    }
    const lineCents = Math.round(item.quantity * item.unitPriceCents);
    if (!Number.isSafeInteger(lineCents) || lineCents < 0) {
      throw new RangeError('Item com valor inválido no cálculo do orçamento.');
    }
    const total = sum + lineCents;
    if (!Number.isSafeInteger(total)) {
      throw new RangeError('Subtotal acima do limite seguro em centavos.');
    }
    return total;
  }, 0);
  let discountCents: number;
  if (discount.type === 'percent') {
    discountCents = Math.round((subtotalCents * discount.value) / 100);
  } else {
    discountCents = Math.round(discount.value);
  }
  // O desconto nunca pode passar do subtotal.
  discountCents = Math.min(discountCents, subtotalCents);
  return {
    discountCents,
    subtotalCents,
    totalCents: subtotalCents - discountCents,
  };
}

/** Total de uma linha (quantidade × preço unitário), em centavos. */
export function lineTotalCents(item: Pick<QuoteItemInput, 'quantity' | 'unitPriceCents'>): number {
  return Math.round(item.quantity * item.unitPriceCents);
}

/**
 * Próximo número de orçamento do ano, no formato `AAAA-NNNN`
 * (ex.: `2026-0007`). Baseia-se nos números já existentes — nunca reutiliza
 * um número, mesmo que um orçamento tenha sido excluído.
 */
export function nextQuoteNumber(existingNumbers: string[], now = new Date()): string {
  const year = now.getFullYear();
  const prefix = `${year}-`;
  let max = 0;
  for (const n of existingNumbers) {
    if (typeof n !== 'string' || !/^\d{4}-\d+$/.test(n) || !n.startsWith(prefix)) continue;
    const seq = Number(n.slice(prefix.length));
    if (Number.isInteger(seq) && seq > max) max = seq;
  }
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}

/** Data de validade: criado em `createdAt` + `validityDays` dias. */
export function validityDate(createdAt: number, validityDays: number): Date {
  return new Date(createdAt + validityDays * 24 * 60 * 60 * 1000);
}

/** `true` quando a validade já passou (comparado com `now`, padrão: agora). */
export function isExpired(createdAt: number, validityDays: number, now = Date.now()): boolean {
  return validityDate(createdAt, validityDays).getTime() < now;
}

/** Formata uma data como `dd/mm/aaaa` em pt-BR. */
export function formatDateBR(timestamp: number | Date): string {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR').format(date);
}

/** Formata quantidade sem zeros desnecessários: 2,5 (não 2,50); 3 (não 3,0). */
export function formatQuantity(quantity: number): string {
  if (!Number.isFinite(quantity)) return '—';
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(quantity);
}
