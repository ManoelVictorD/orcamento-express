import { describe, expect, it } from 'vitest';
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  digitsOnly,
  normalizeWhatsAppNumber,
} from '../whatsapp';
import type { WhatsAppQuote } from '../whatsapp';

const quote: WhatsAppQuote = {
  clientName: 'Maria Souza',
  createdAt: new Date('2026-12-07T10:00:00-03:00').getTime(),
  lines: [
    { lineTotalCents: 56000, name: 'Diária de pedreiro', quantity: 2, unit: 'diária', unitPriceCents: 28000 },
    { lineTotalCents: 6500, name: 'Assentamento de piso', quantity: 1, unit: 'm²', unitPriceCents: 6500 },
  ],
  notes: 'Execução em até 5 dias úteis.',
  number: '2026-0001',
  providerName: 'João Silva',
  providerPhone: '(31) 99999-0000',
  providerTrade: 'Pedreiro',
  totals: { discountCents: 6250, subtotalCents: 62500, totalCents: 56250 },
  validityDays: 15,
};

describe('buildWhatsAppMessage', () => {
  it('monta o texto com número, itens, desconto e total', () => {
    const message = buildWhatsAppMessage(quote);
    expect(message).toContain('*ORÇAMENTO 2026-0001*');
    expect(message).toContain('João Silva — Pedreiro');
    expect(message).toContain('Cliente: Maria Souza');
    expect(message).toContain('Diária de pedreiro — 2 diária × R$ 280,00 = R$ 560,00');
    expect(message).toContain('Subtotal: R$ 625,00');
    expect(message).toContain('Desconto: − R$ 62,50');
    expect(message).toContain('*Total: R$ 562,50*');
    expect(message).toContain('Validade: 15 dias (até 22/12/2026)');
    expect(message).toContain('Observações: Execução em até 5 dias úteis.');
  });

  it('omite a linha de desconto quando não há desconto', () => {
    const noDiscount = { ...quote, totals: { discountCents: 0, subtotalCents: 62500, totalCents: 62500 } };
    expect(buildWhatsAppMessage(noDiscount)).not.toContain('Desconto:');
  });
});

describe('normalizeWhatsAppNumber', () => {
  it('normaliza DDD + número brasileiro para o wa.me', () => {
    expect(normalizeWhatsAppNumber('(31) 98888-0000')).toBe('5531988880000');
    expect(normalizeWhatsAppNumber('31988880000')).toBe('5531988880000');
    expect(normalizeWhatsAppNumber('+55 31 98888-0000')).toBe('5531988880000');
  });

  it('retorna vazio quando não dá para normalizar', () => {
    expect(normalizeWhatsAppNumber('')).toBe('');
    expect(normalizeWhatsAppNumber('123')).toBe('');
    expect(normalizeWhatsAppNumber('abc')).toBe('');
  });
});

describe('buildWhatsAppUrl', () => {
  it('abre a conversa direta quando há telefone válido', () => {
    const url = buildWhatsAppUrl(quote, '(31) 98888-0000');
    expect(url.startsWith('https://wa.me/5531988880000?text=')).toBe(true);
    expect(url).toContain(encodeURIComponent('*ORÇAMENTO 2026-0001*'));
  });

  it('abre o seletor de contato quando não há telefone', () => {
    const url = buildWhatsAppUrl(quote, '');
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
  });

  it('codifica o texto (nada vaza sem encode)', () => {
    const url = buildWhatsAppUrl(quote, '');
    expect(url).not.toContain(' ');
    expect(url).not.toContain('\n');
  });
});

describe('digitsOnly', () => {
  it('mantém só dígitos', () => {
    expect(digitsOnly('(31) 99999-0000')).toBe('31999990000');
    expect(digitsOnly('+55 31 99999')).toBe('553199999');
  });
});
