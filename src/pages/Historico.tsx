/**
 * Histórico — todos os orçamentos salvos no aparelho, com busca por cliente,
 * filtro por status, visualização do documento, duplicação, envio no
 * WhatsApp, impressão em PDF e exclusão.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { createQuote, db, type Quote, validQuotes } from '../db/db';
import { formatBRL } from '../lib/money';
import { calculateTotals, formatDateBR, isExpired } from '../lib/quote';
import { QUOTE_STATUSES, type QuoteStatus } from '../lib/schemas';
import { buildWhatsAppUrl, type WhatsAppQuote } from '../lib/whatsapp';
import { Button, Card, StatusBadge, inputClassName } from '../components/ui';
import { QuotePreview, type PreviewData } from '../components/QuotePreview';

function toPreviewData(quote: Quote): PreviewData {
  const totals = calculateTotals(quote.items, quote.discount);
  return {
    clientName: quote.client.name,
    clientPhone: quote.client.phone,
    createdAt: quote.createdAt,
    discountLabel:
      quote.discount.type === 'percent'
        ? `${quote.discount.value}%`
        : formatBRL(Math.round(quote.discount.value)),
    lines: quote.items.map((item) => ({
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      unitPriceCents: item.unitPriceCents,
    })),
    notes: quote.notes,
    number: quote.number,
    providerDocument: quote.provider.document,
    providerName: quote.provider.name,
    providerPhone: quote.provider.phone,
    providerTrade: quote.provider.trade,
    terms: quote.terms,
    totals,
    validityDays: quote.validityDays,
  };
}

function toWhatsAppQuote(quote: Quote): WhatsAppQuote {
  const totals = calculateTotals(quote.items, quote.discount);
  return {
    clientName: quote.client.name,
    createdAt: quote.createdAt,
    lines: quote.items.map((item) => ({
      lineTotalCents: Math.round(item.quantity * item.unitPriceCents),
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      unitPriceCents: item.unitPriceCents,
    })),
    notes: quote.notes,
    number: quote.number,
    providerName: quote.provider.name,
    providerPhone: quote.provider.phone,
    providerTrade: quote.provider.trade,
    totals,
    validityDays: quote.validityDays,
  };
}

/** Atualiza o status de um orçamento (fora do componente: sem Date.now() no render). */
async function updateQuoteStatus(id: number, status: QuoteStatus): Promise<void> {
  await db.orcamentos.update(id, { status, updatedAt: Date.now() });
}

export function Historico() {
  const quotes = useLiveQuery(async () => validQuotes(await db.orcamentos.orderBy('createdAt').reverse().toArray()), []);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | QuoteStatus>('todos');
  const [viewingId, setViewingId] = useState<number | undefined>(undefined);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const list = quotes ?? [];
    const term = search.trim().toLowerCase();
    return list.filter((q) => {
      if (statusFilter !== 'todos' && q.status !== statusFilter) return false;
      if (term === '') return true;
      return (
        q.client.name.toLowerCase().includes(term) ||
        q.number.toLowerCase().includes(term) ||
        q.items.some((item) => item.name.toLowerCase().includes(term))
      );
    });
  }, [quotes, search, statusFilter]);

  async function changeStatus(quote: Quote, status: QuoteStatus) {
    if (quote.id === undefined) return;
    await updateQuoteStatus(quote.id, status);
    setNotice(`Orçamento ${quote.number} marcado como ${status}.`);
  }

  async function duplicate(quote: Quote) {
    try {
      const { id } = await createQuote({
        client: quote.client,
        discount: quote.discount,
        items: quote.items,
        notes: quote.notes,
        provider: quote.provider,
        status: 'rascunho',
        terms: quote.terms,
        validityDays: quote.validityDays,
      });
      setNotice(`Cópia criada como rascunho (novo número gerado).`);
      setViewingId(id);
    } catch {
      setError('Não foi possível duplicar o orçamento.');
    }
  }

  async function remove(quote: Quote) {
    if (quote.id === undefined) return;
    if (!window.confirm(`Excluir o orçamento ${quote.number} (${quote.client.name})?`)) return;
    await db.orcamentos.delete(quote.id);
    if (viewingId === quote.id) setViewingId(undefined);
    setNotice(`Orçamento ${quote.number} excluído.`);
  }

  const stats = useMemo(() => {
    const list = quotes ?? [];
    const approved = list.filter((q) => q.status === 'aprovado');
    const approvedTotal = approved.reduce(
      (sum, q) => sum + calculateTotals(q.items, q.discount).totalCents,
      0,
    );
    return {
      approvedTotal,
      count: list.length,
      sent: list.filter((q) => q.status === 'enviado').length,
    };
  }, [quotes]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Orçamentos</p>
          <p className="mt-1 font-display text-2xl font-bold text-sage-900">{stats.count}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Aguardando retorno</p>
          <p className="mt-1 font-display text-2xl font-bold text-terra-700">{stats.sent}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Aprovados (valor)</p>
          <p className="mt-1 font-display text-2xl font-bold text-sage-900">
            {formatBRL(stats.approvedTotal)}
          </p>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap gap-3">
          <input
            className={`${inputClassName} max-w-xs`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por cliente, número ou item…"
            aria-label="Buscar orçamentos"
          />
          <select
            className={`${inputClassName} max-w-44`}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'todos' | QuoteStatus)}
            aria-label="Filtrar por status"
          >
            <option value="todos">Todos os status</option>
            {QUOTE_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {notice && (
          <p role="status" className="mt-3 text-sm font-semibold text-sage-800">
            {notice}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm font-semibold text-red-700">
            {error}
          </p>
        )}

        {quotes === undefined && <p className="mt-4 text-sm text-ink-soft">Carregando…</p>}
        {quotes !== undefined && filtered.length === 0 && (
          <p className="mt-4 text-sm text-ink-soft">
            Nenhum orçamento encontrado. Crie o primeiro na aba <strong>Novo orçamento</strong>.
          </p>
        )}
        <ul className="mt-4 divide-y divide-stone-200">
          {filtered.map((quote) => {
            const totals = calculateTotals(quote.items, quote.discount);
            const expired = isExpired(quote.createdAt, quote.validityDays);
            return (
              <li key={quote.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-ink">
                      {quote.number} — {quote.client.name}{' '}
                      <StatusBadge status={quote.status} />
                      {expired && quote.status !== 'aprovado' && (
                        <span className="ml-2 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                          Validade vencida
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-ink-soft">
                      {formatDateBR(quote.createdAt)} · {quote.items.length}{' '}
                      {quote.items.length === 1 ? 'item' : 'itens'} · Total{' '}
                      <strong className="text-ink">{formatBRL(totals.totalCents)}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="ghost" onClick={() => setViewingId(viewingId === quote.id ? undefined : quote.id)}>
                      {viewingId === quote.id ? 'Fechar' : 'Ver documento'}
                    </Button>
                    <a
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-sage-900 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-sage-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-terra-600"
                      href={buildWhatsAppUrl(toWhatsAppQuote(quote), quote.client.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => void changeStatus(quote, 'enviado')}
                    >
                      WhatsApp
                    </a>
                    <Button variant="ghost" onClick={() => void duplicate(quote)}>
                      Duplicar
                    </Button>
                    <select
                      className="rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-ink focus:border-sage-700 focus:outline-none"
                      value={quote.status}
                      onChange={(e) => void changeStatus(quote, e.target.value as QuoteStatus)}
                      aria-label={`Status do orçamento ${quote.number}`}
                    >
                      {QUOTE_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <Button variant="danger" onClick={() => void remove(quote)}>
                      Excluir
                    </Button>
                  </div>
                </div>
                {viewingId === quote.id && (
                  <div className="mt-4 space-y-3">
                    <QuotePreview data={toPreviewData(quote)} />
                    <div>
                      <Button variant="terra" onClick={() => window.print()}>
                        Baixar / imprimir PDF
                      </Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
