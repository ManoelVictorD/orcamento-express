/**
 * QuotePreview — o documento do orçamento, com cara de papel timbrado.
 *
 * É o que o cliente recebe: pré-visualização na tela e o que sai no PDF
 * (a impressão usa só este elemento — ver o `@media print` do index.css).
 * Componente puramente apresentacional: recebe os dados prontos, não lê
 * banco nem estado global — por isso é fácil de testar.
 */
import { formatBRL } from '../lib/money';
import {
  formatDateBR,
  formatQuantity,
  validityDate,
  type QuoteTotals,
} from '../lib/quote';

export interface PreviewLine {
  name: string;
  unit: string;
  quantity: number;
  unitPriceCents: number;
}

export interface PreviewData {
  number: string;
  createdAt: number;
  validityDays: number;
  providerName: string;
  providerTrade: string;
  providerPhone: string;
  providerDocument: string;
  clientName: string;
  clientPhone: string;
  lines: PreviewLine[];
  totals: QuoteTotals;
  discountLabel: string;
  notes: string;
  terms: string;
}

export function QuotePreview({ data }: { data: PreviewData }) {
  const validUntil = validityDate(data.createdAt, data.validityDays);
  return (
    <article
      id="documento-orcamento"
      className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-lg shadow-stone-900/10"
      aria-label={`Pré-visualização do orçamento ${data.number}`}
    >
      {/* Timbre */}
      <header className="border-b-4 border-terra-600 bg-sage-900 px-6 py-6 text-white sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-terra-300">
              Orçamento
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold leading-tight sm:text-4xl">
              {data.providerName || 'Seu nome aqui'}
            </h2>
            {data.providerTrade && (
              <p className="mt-1 text-sm text-sage-100">{data.providerTrade}</p>
            )}
            <p className="mt-2 text-xs text-white/80">
              {data.providerPhone && <span>{data.providerPhone}</span>}
              {data.providerPhone && data.providerDocument && <span> · </span>}
              {data.providerDocument && <span>{data.providerDocument}</span>}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/70">Nº</p>
            <p className="font-display text-2xl font-bold text-terra-300">{data.number}</p>
            <p className="mt-1 text-xs text-white/80">
              Emitido em {formatDateBR(data.createdAt)}
            </p>
            <p className="text-xs text-white/80">
              Válido até {formatDateBR(validUntil)} ({data.validityDays}{' '}
              {data.validityDays === 1 ? 'dia' : 'dias'})
            </p>
          </div>
        </div>
      </header>

      <div className="px-6 py-6 sm:px-8">
        {/* Cliente */}
        <section aria-label="Cliente">
          <p className="text-xs font-bold uppercase tracking-widest text-ink-soft">
            Orçamento para
          </p>
          <p className="mt-1 font-display text-xl font-bold">{data.clientName || 'Cliente'}</p>
          {data.clientPhone && <p className="text-sm text-ink-soft">{data.clientPhone}</p>}
        </section>

        {/* Itens */}
        <section className="mt-6" aria-label="Itens do orçamento">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b-2 border-sage-900 text-xs uppercase tracking-wider text-sage-900">
                <th scope="col" className="py-2 pr-2 font-bold">
                  Item / serviço
                </th>
                <th scope="col" className="w-20 py-2 text-right font-bold">
                  Qtd.
                </th>
                <th scope="col" className="w-28 py-2 text-right font-bold">
                  Unitário
                </th>
                <th scope="col" className="w-28 py-2 text-right font-bold">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {data.lines.map((line, index) => (
                <tr key={`${line.name}-${index}`} className="border-b border-stone-200">
                  <td className="py-2.5 pr-2">
                    <span className="font-semibold text-ink">{line.name}</span>
                    <span className="block text-xs text-ink-soft">por {line.unit}</span>
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    {formatQuantity(line.quantity)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    {formatBRL(line.unitPriceCents)}
                  </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums">
                    {formatBRL(Math.round(line.quantity * line.unitPriceCents))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Totais */}
        <section className="mt-5 flex justify-end" aria-label="Totais">
          <dl className="w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-soft">Subtotal</dt>
              <dd className="font-semibold tabular-nums">{formatBRL(data.totals.subtotalCents)}</dd>
            </div>
            {data.totals.discountCents > 0 && (
              <div className="flex justify-between">
                <dt className="text-ink-soft">Desconto ({data.discountLabel})</dt>
                <dd className="font-semibold text-sage-800 tabular-nums">
                  − {formatBRL(data.totals.discountCents)}
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-terra-600 pt-2">
              <dt className="font-display text-lg font-bold text-sage-900">Total</dt>
              <dd className="font-display text-lg font-bold text-sage-900 tabular-nums">
                {formatBRL(data.totals.totalCents)}
              </dd>
            </div>
          </dl>
        </section>

        {/* Observações e condições */}
        {(data.notes || data.terms) && (
          <section className="mt-6 space-y-3 text-sm">
            {data.notes && (
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-ink-soft">
                  Observações
                </p>
                <p className="mt-1 whitespace-pre-wrap text-ink">{data.notes}</p>
              </div>
            )}
            {data.terms && (
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-ink-soft">
                  Condições
                </p>
                <p className="mt-1 whitespace-pre-wrap text-ink">{data.terms}</p>
              </div>
            )}
          </section>
        )}

        {/* Assinatura */}
        <section className="mt-10 grid grid-cols-2 gap-6 text-center text-xs text-ink-soft">
          <div>
            <p className="border-t border-stone-400 pt-2 font-semibold text-ink">
              {data.providerName || 'Prestador(a)'}
            </p>
            <p>Prestador(a) de serviço</p>
          </div>
          <div>
            <p className="border-t border-stone-400 pt-2 font-semibold text-ink">
              {data.clientName || 'Cliente'}
            </p>
            <p>Cliente — aceite do orçamento</p>
          </div>
        </section>

        <footer className="mt-8 border-t border-stone-200 pt-3 text-center text-[11px] text-ink-soft">
          Orçamento {data.number} · emitido em {formatDateBR(data.createdAt)} · válido até{' '}
          {formatDateBR(validUntil)} · Gerado no Orçamento Express.
        </footer>
      </div>
    </article>
  );
}
