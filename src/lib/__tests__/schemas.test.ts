import { describe, expect, it } from 'vitest';
import {
  catalogItemInputSchema,
  clientInputSchema,
  discountSchema,
  providerInputSchema,
  quoteInputSchema,
  quoteItemInputSchema,
} from '../schemas';

const validProvider = { document: '', name: 'João Silva', phone: '(31) 99999-0000', trade: 'Pedreiro' };
const validClient = { name: 'Maria Souza', phone: '(31) 98888-0000' };
const validItem = { catalogItemId: 1, quantity: 2, unitPriceCents: 28000 };

describe('catalogItemInputSchema', () => {
  it('aceita um item válido', () => {
    expect(
      catalogItemInputSchema.safeParse({
        description: 'Com ferramentas próprias.',
        name: 'Diária de pedreiro',
        unit: 'diária',
        unitPriceCents: 28000,
      }).success,
    ).toBe(true);
  });

  it('rejeita preço negativo, nome vazio e unidade fora da lista', () => {
    expect(
      catalogItemInputSchema.safeParse({ description: '', name: 'X', unit: 'diária', unitPriceCents: -1 }).success,
    ).toBe(false);
    expect(
      catalogItemInputSchema.safeParse({ description: '', name: '', unit: 'diária', unitPriceCents: 100 }).success,
    ).toBe(false);
    expect(
      catalogItemInputSchema.safeParse({ description: '', name: 'X', unit: 'litro', unitPriceCents: 100 }).success,
    ).toBe(false);
  });

  it('rejeita nome gigante e caracteres de controle (adversário)', () => {
    expect(
      catalogItemInputSchema.safeParse({
        description: '',
        name: 'A'.repeat(81),
        unit: 'un',
        unitPriceCents: 100,
      }).success,
    ).toBe(false);
    expect(
      catalogItemInputSchema.safeParse({
        description: '',
        name: 'Diária\u0000pedreiro',
        unit: 'un',
        unitPriceCents: 100,
      }).success,
    ).toBe(false);
  });
});

describe('quoteItemInputSchema', () => {
  it('aceita quantidade fracionária e rejeita zero/negativa/gigante', () => {
    expect(quoteItemInputSchema.safeParse({ ...validItem, quantity: 2.5 }).success).toBe(true);
    expect(quoteItemInputSchema.safeParse({ ...validItem, quantity: 0 }).success).toBe(false);
    expect(quoteItemInputSchema.safeParse({ ...validItem, quantity: -1 }).success).toBe(false);
    expect(quoteItemInputSchema.safeParse({ ...validItem, quantity: 10001 }).success).toBe(false);
    expect(quoteItemInputSchema.safeParse({ ...validItem, quantity: Number.NaN }).success).toBe(false);
  });
});

describe('discountSchema', () => {
  it('aceita 0–100% e valor fixo', () => {
    expect(discountSchema.safeParse({ type: 'percent', value: 10 }).success).toBe(true);
    expect(discountSchema.safeParse({ type: 'percent', value: 100 }).success).toBe(true);
    expect(discountSchema.safeParse({ type: 'fixed', value: 5000 }).success).toBe(true);
  });

  it('rejeita percentual acima de 100 e valor negativo (adversário)', () => {
    expect(discountSchema.safeParse({ type: 'percent', value: 101 }).success).toBe(false);
    expect(discountSchema.safeParse({ type: 'percent', value: 1000 }).success).toBe(false);
    expect(discountSchema.safeParse({ type: 'fixed', value: -1 }).success).toBe(false);
    expect(discountSchema.safeParse({ type: 'percent', value: Number.NaN }).success).toBe(false);
  });
});

describe('providerInputSchema / clientInputSchema', () => {
  it('aceita prestador e cliente válidos', () => {
    expect(providerInputSchema.safeParse(validProvider).success).toBe(true);
    expect(clientInputSchema.safeParse(validClient).success).toBe(true);
    expect(clientInputSchema.safeParse({ name: 'Maria', phone: '' }).success).toBe(true);
  });

  it('rejeita telefone com letras (adversário)', () => {
    expect(clientInputSchema.safeParse({ name: 'Maria', phone: 'abc123' }).success).toBe(false);
    expect(
      providerInputSchema.safeParse({ ...validProvider, phone: '99999; DROP TABLE x' }).success,
    ).toBe(false);
  });
});

describe('quoteInputSchema', () => {
  const validQuote = {
    client: validClient,
    discount: { type: 'percent', value: 5 },
    items: [validItem],
    notes: '',
    provider: validProvider,
    terms: '',
    validityDays: 15,
  };

  it('aceita um orçamento completo válido', () => {
    expect(quoteInputSchema.safeParse(validQuote).success).toBe(true);
  });

  it('rejeita orçamento sem itens, validade 0 e validade 91', () => {
    expect(quoteInputSchema.safeParse({ ...validQuote, items: [] }).success).toBe(false);
    expect(quoteInputSchema.safeParse({ ...validQuote, validityDays: 0 }).success).toBe(false);
    expect(quoteInputSchema.safeParse({ ...validQuote, validityDays: 91 }).success).toBe(false);
    expect(quoteInputSchema.safeParse({ ...validQuote, validityDays: 1.5 }).success).toBe(false);
  });

  it('rejeita texto gigante em observações (adversário)', () => {
    expect(quoteInputSchema.safeParse({ ...validQuote, notes: 'x'.repeat(501) }).success).toBe(false);
  });
});
