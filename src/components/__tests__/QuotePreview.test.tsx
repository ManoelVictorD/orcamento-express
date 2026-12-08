import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QuotePreview, type PreviewData } from '../QuotePreview';

// ATENÇÃO: os valores em R$ aqui usam ESPAÇO COMUM (U+0020), nunca o
// espaço inseparável (U+00A0) que o Intl.NumberFormat emite. O `getByText`
// normaliza o texto do nó (NBSP vira espaço comum), mas NÃO normaliza a
// consulta — com NBSP na consulta, nada é encontrado. (Verificado em
// 2026-12-08: 2 testes falhavam só por causa disso.)

const data: PreviewData = {
  clientName: 'Maria Souza',
  clientPhone: '(31) 98888-0000',
  createdAt: new Date('2026-12-07T10:00:00-03:00').getTime(),
  discountLabel: '10%',
  lines: [
    { name: 'Diária de pedreiro', quantity: 2, unit: 'diária', unitPriceCents: 28000 },
    { name: 'Assentamento de piso', quantity: 10.5, unit: 'm²', unitPriceCents: 6500 },
  ],
  notes: 'Execução em até 5 dias úteis.',
  number: '2026-0001',
  providerDocument: '123.456.789-00',
  providerName: 'João Silva',
  providerPhone: '(31) 99999-0000',
  providerTrade: 'Pedreiro',
  terms: 'Valores válidos dentro do prazo.',
  totals: { discountCents: 12425, subtotalCents: 124250, totalCents: 111825 },
  validityDays: 15,
};

describe('QuotePreview', () => {
  it('mostra número, prestador, cliente, itens e totais', () => {
    render(<QuotePreview data={data} />);
    expect(screen.getByText('2026-0001')).toBeInTheDocument();
    // O nome aparece 2× de propósito: no timbre e na assinatura.
    expect(screen.getAllByText('João Silva')).toHaveLength(2);
    expect(screen.getAllByText('Maria Souza')).toHaveLength(2);
    expect(screen.getByText('Diária de pedreiro')).toBeInTheDocument();
    expect(screen.getByText('R$ 1.242,50')).toBeInTheDocument();
    expect(screen.getByText('R$ 1.118,25')).toBeInTheDocument();
    expect(screen.getByText(/Válido até 22\/12\/2026/)).toBeInTheDocument();
  });

  it('mostra a quantidade fracionária formatada em pt-BR', () => {
    render(<QuotePreview data={data} />);
    expect(screen.getByText('10,5')).toBeInTheDocument();
  });

  it('escapa HTML digitado no nome do cliente (não executa)', () => {
    const evil: PreviewData = {
      ...data,
      clientName: '<img src=x onerror=alert(1)>',
    };
    const { container } = render(<QuotePreview data={evil} />);
    // O texto aparece como texto, não como elemento — nenhum <img> real.
    // (2×: seção do cliente e assinatura — o texto é o mesmo nos dois.)
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getAllByText('<img src=x onerror=alert(1)>')).toHaveLength(2);
  });

  it('mostra estado vazio com elegância quando faltam dados', () => {
    const empty: PreviewData = {
      ...data,
      clientName: '',
      lines: [],
      providerName: '',
      totals: { discountCents: 0, subtotalCents: 0, totalCents: 0 },
    };
    render(<QuotePreview data={empty} />);
    expect(screen.getByText('Seu nome aqui')).toBeInTheDocument();
    // "Cliente" aparece 2×: o nome vazio vira "Cliente" na seção e na assinatura.
    expect(screen.getAllByText('Cliente')).toHaveLength(2);
    // R$ 0,00 aparece 2×: subtotal e total.
    expect(screen.getAllByText('R$ 0,00')).toHaveLength(2);
  });
});
