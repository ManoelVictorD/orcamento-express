/**
 * QuoteBuilder — montar o orçamento: prestador, cliente, itens, desconto,
 * validade, observações. A pré-visualização ao lado é o documento de verdade
 * — o que aparece no PDF e no WhatsApp é exatamente o que está na tela.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { createQuote, db, loadProviderProfile, type QuoteLine } from '../db/db';
import { formatBRL, parseBRLToCents } from '../lib/money';
import { calculateTotals, nextQuoteNumber } from '../lib/quote';
import { providerInputSchema, clientInputSchema, discountSchema } from '../lib/schemas';
import { buildWhatsAppMessage, buildWhatsAppUrl, type WhatsAppQuote } from '../lib/whatsapp';
import { Button, Card, Field, inputClassName } from '../components/ui';
import { QuotePreview, type PreviewData } from '../components/QuotePreview';

interface BuilderLine {
  key: number;
  catalogItemId: number;
  name: string;
  unit: string;
  quantityText: string;
  priceText: string;
}

let lineKey = 0;

/** Marca um orçamento salvo como enviado (fora do componente: sem Date.now() no render). */
async function markQuoteAsSent(id: number): Promise<void> {
  await db.orcamentos.update(id, { status: 'enviado', updatedAt: Date.now() });
}

export function QuoteBuilder() {
  const catalog = useLiveQuery(() => db.catalogo.orderBy('name').toArray(), []);
  const existingQuotes = useLiveQuery(() => db.orcamentos.toArray(), []);

  const [providerName, setProviderName] = useState('');
  const [providerTrade, setProviderTrade] = useState('');
  const [providerPhone, setProviderPhone] = useState('');
  const [providerDocument, setProviderDocument] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [lines, setLines] = useState<BuilderLine[]>([]);
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [discountText, setDiscountText] = useState('');
  const [validityDays, setValidityDays] = useState('15');
  const [notes, setNotes] = useState('');
  const [terms, setTerms] = useState('Valores válidos dentro do prazo. Materiais não inclusos, salvo quando indicado no item. Pagamento a combinar.');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [savedNumber, setSavedNumber] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  // Data de emissão da pré-visualização: fixada na montagem, para a data
  // não mudar a cada render (e para o componente ser puro).
  const [previewCreatedAt] = useState(() => Date.now());

  // Pré-preenche o prestador com o perfil salvo (só na primeira carga).
  useEffect(() => {
    loadProviderProfile()
      .then((profile) => {
        if (profile) {
          setProviderName(profile.name);
          setProviderTrade(profile.trade);
          setProviderPhone(profile.phone);
          setProviderDocument(profile.document);
        }
      })
      .catch(() => undefined);
  }, []);

  const previewNumber = useMemo(() => {
    if (savedNumber) return savedNumber;
    return nextQuoteNumber((existingQuotes ?? []).map((q) => q.number));
  }, [existingQuotes, savedNumber]);

  /** Linhas válidas para o cálculo (quantidade e preço numéricos e > 0). */
  const parsedLines: { name: string; unit: string; quantity: number; unitPriceCents: number; catalogItemId: number }[] =
    lines.flatMap((line) => {
      const quantity = Number(line.quantityText.replace(',', '.'));
      const unitPriceCents = parseBRLToCents(line.priceText);
      if (!Number.isFinite(quantity) || quantity <= 0 || unitPriceCents === null) return [];
      return [{ catalogItemId: line.catalogItemId, name: line.name, quantity, unit: line.unit, unitPriceCents }];
    });

  const discount = useMemo(() => {
    if (discountText.trim() === '') return { type: discountType, value: 0 };
    if (discountType === 'percent') {
      const value = Number(discountText.replace(',', '.'));
      return { type: discountType, value: Number.isFinite(value) ? value : 0 };
    }
    const cents = parseBRLToCents(discountText);
    return { type: discountType, value: cents ?? 0 };
  }, [discountText, discountType]);

  const totals = useMemo(() => {
    try {
      return calculateTotals(parsedLines, discount);
    } catch {
      return { discountCents: 0, subtotalCents: 0, totalCents: 0 };
    }
  }, [parsedLines, discount]);

  const previewData: PreviewData = {
    clientName,
    clientPhone,
    createdAt: previewCreatedAt,
    discountLabel:
      discount.type === 'percent' ? `${discount.value}%` : formatBRL(Math.round(discount.value)),
    lines: parsedLines.map((l) => ({
      name: l.name,
      quantity: l.quantity,
      unit: l.unit,
      unitPriceCents: l.unitPriceCents,
    })),
    notes,
    number: previewNumber,
    providerDocument,
    providerName,
    providerPhone,
    providerTrade,
    terms,
    totals,
    validityDays: Number(validityDays) || 15,
  };

  function addLine() {
    const item = (catalog ?? []).find((c) => String(c.id) === selectedCatalogId);
    if (!item || item.id === undefined) {
      setError('Escolha um item do catálogo para adicionar.');
      return;
    }
    setError('');
    lineKey += 1;
    setLines((prev) => [
      ...prev,
      {
        catalogItemId: item.id as number,
        key: lineKey,
        name: item.name,
        priceText: (item.unitPriceCents / 100).toFixed(2).replace('.', ','),
        quantityText: '1',
        unit: item.unit,
      },
    ]);
  }

  function updateLine(key: number, patch: Partial<BuilderLine>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function removeLine(key: number) {
    setLines((prev) => prev.filter((l) => l.key !== key));
  }

  function whatsappQuote(): WhatsAppQuote {
    return {
      clientName,
      createdAt: previewCreatedAt,
      lines: parsedLines.map((l) => ({
        lineTotalCents: Math.round(l.quantity * l.unitPriceCents),
        name: l.name,
        quantity: l.quantity,
        unit: l.unit,
        unitPriceCents: l.unitPriceCents,
      })),
      notes,
      number: previewNumber,
      providerName,
      providerPhone,
      providerTrade,
      totals,
      validityDays: Number(validityDays) || 15,
    };
  }

  async function save(status: 'rascunho' | 'enviado') {
    setError('');
    setNotice('');
    const provider = providerInputSchema.safeParse({
      document: providerDocument,
      name: providerName,
      phone: providerPhone,
      trade: providerTrade,
    });
    if (!provider.success) {
      setError(provider.error.issues[0]?.message ?? 'Dados do prestador inválidos.');
      return;
    }
    const client = clientInputSchema.safeParse({ name: clientName, phone: clientPhone });
    if (!client.success) {
      setError(client.error.issues[0]?.message ?? 'Dados do cliente inválidos.');
      return;
    }
    const discountParsed = discountSchema.safeParse(discount);
    if (!discountParsed.success) {
      setError(discountParsed.error.issues[0]?.message ?? 'Desconto inválido.');
      return;
    }
    const validity = Number(validityDays);
    if (!Number.isInteger(validity) || validity < 1 || validity > 90) {
      setError('A validade precisa ser de 1 a 90 dias.');
      return;
    }
    if (parsedLines.length === 0) {
      setError('Adicione ao menos 1 item com quantidade e preço válidos.');
      return;
    }
    if (notes.length > 500 || terms.length > 500) {
      setError('Observações e condições têm no máximo 500 caracteres cada.');
      return;
    }
    const quoteLines: QuoteLine[] = parsedLines.map((l) => ({
      catalogItemId: l.catalogItemId,
      name: l.name,
      quantity: l.quantity,
      unit: l.unit as QuoteLine['unit'],
      unitPriceCents: l.unitPriceCents,
    }));
    try {
      const { id, number } = await createQuote({
        client: client.data,
        discount: discountParsed.data,
        items: quoteLines,
        notes: notes.trim(),
        provider: provider.data,
        status,
        terms: terms.trim(),
        validityDays: validity,
      });
      setSavedId(id);
      // O número exibido é o atribuído pelo banco — nunca o da prévia.
      setSavedNumber(number);
      setNotice(
        status === 'enviado'
          ? `Orçamento ${number} salvo como enviado.`
          : `Orçamento ${number} salvo como rascunho.`,
      );
    } catch {
      setError('Não foi possível salvar o orçamento. Tente novamente.');
    }
  }

  function newQuote() {
    setLines([]);
    setClientName('');
    setClientPhone('');
    setDiscountText('');
    setNotes('');
    setSavedNumber(null);
    setSavedId(null);
    setNotice('');
    setError('');
  }

  async function markAsSent() {
    if (savedId === null) return;
    await markQuoteAsSent(savedId);
    setNotice(`Orçamento ${previewNumber} marcado como enviado.`);
  }

  function printQuote() {
    window.print();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Formulário */}
      <div className="space-y-6">
        <Card>
          <h2 className="font-display text-xl font-bold text-sage-900">Quem faz o serviço</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Preencha uma vez em <strong>Meu perfil</strong> e estes campos já vêm prontos.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Seu nome / negócio">
              <input className={inputClassName} value={providerName} onChange={(e) => setProviderName(e.target.value)} placeholder="Ex.: João Silva — Reformas" maxLength={80} autoComplete="off" />
            </Field>
            <Field label="Ofício">
              <input className={inputClassName} value={providerTrade} onChange={(e) => setProviderTrade(e.target.value)} placeholder="Ex.: Pedreiro" maxLength={80} autoComplete="off" />
            </Field>
            <Field label="WhatsApp / telefone">
              <input className={inputClassName} value={providerPhone} onChange={(e) => setProviderPhone(e.target.value)} placeholder="(31) 99999-0000" inputMode="tel" maxLength={20} autoComplete="off" />
            </Field>
            <Field label="CPF / CNPJ (opcional)">
              <input className={inputClassName} value={providerDocument} onChange={(e) => setProviderDocument(e.target.value)} placeholder="000.000.000-00" maxLength={30} autoComplete="off" />
            </Field>
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-xl font-bold text-sage-900">Para quem é o orçamento</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Nome do cliente">
              <input className={inputClassName} value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Ex.: Maria Souza" maxLength={80} autoComplete="off" />
            </Field>
            <Field label="WhatsApp do cliente (opcional)" hint="Para abrir a conversa direta no envio.">
              <input className={inputClassName} value={clientPhone} onChange={(e) => setClientPhone(e.target.value)} placeholder="(31) 98888-0000" inputMode="tel" maxLength={20} autoComplete="off" />
            </Field>
          </div>
        </Card>

        <Card>
          <h2 className="font-display text-xl font-bold text-sage-900">Itens do orçamento</h2>
          <div className="mt-4 flex gap-2">
            <select
              className={inputClassName}
              value={selectedCatalogId}
              onChange={(e) => setSelectedCatalogId(e.target.value)}
              aria-label="Item do catálogo"
            >
              <option value="">Escolha um item do catálogo…</option>
              {(catalog ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} — {formatBRL(item.unitPriceCents)} / {item.unit}
                </option>
              ))}
            </select>
            <Button variant="primary" onClick={addLine}>
              Adicionar
            </Button>
          </div>
          {lines.length === 0 && (
            <p className="mt-3 text-sm text-ink-soft">
              Nenhum item ainda. Se o catálogo estiver vazio, crie os itens na aba{' '}
              <strong>Catálogo</strong> — na primeira abertura já há 8 serviços de exemplo.
            </p>
          )}
          <ul className="mt-4 space-y-3">
            {lines.map((line) => (
              <li key={line.key} className="rounded-xl border border-stone-200 bg-white p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-ink">
                    {line.name} <span className="text-sm font-normal text-ink-soft">por {line.unit}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => removeLine(line.key)}
                    className="text-sm font-semibold text-red-700 hover:underline"
                    aria-label={`Remover ${line.name}`}
                  >
                    Remover
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <Field label="Quantidade">
                    <input
                      className={inputClassName}
                      value={line.quantityText}
                      onChange={(e) => updateLine(line.key, { quantityText: e.target.value })}
                      inputMode="decimal"
                      aria-label={`Quantidade de ${line.name}`}
                    />
                  </Field>
                  <Field label="Preço unitário (R$)">
                    <input
                      className={inputClassName}
                      value={line.priceText}
                      onChange={(e) => updateLine(line.key, { priceText: e.target.value })}
                      inputMode="decimal"
                      aria-label={`Preço unitário de ${line.name}`}
                    />
                  </Field>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="font-display text-xl font-bold text-sage-900">Desconto e validade</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field label="Tipo de desconto">
              <select
                className={inputClassName}
                value={discountType}
                onChange={(e) => {
                  setDiscountType(e.target.value as 'percent' | 'fixed');
                  setDiscountText('');
                }}
              >
                <option value="percent">Percentual (%)</option>
                <option value="fixed">Valor fixo (R$)</option>
              </select>
            </Field>
            <Field
              label={discountType === 'percent' ? 'Desconto (%)' : 'Desconto (R$)'}
              hint={discountType === 'percent' ? 'De 0 a 100.' : 'Ex.: 50,00.'}
            >
              <input
                className={inputClassName}
                value={discountText}
                onChange={(e) => setDiscountText(e.target.value)}
                placeholder={discountType === 'percent' ? '0' : '0,00'}
                inputMode="decimal"
                autoComplete="off"
              />
            </Field>
            <Field label="Validade (dias)" hint="De 1 a 90 dias. Padrão: 15.">
              <input
                className={inputClassName}
                value={validityDays}
                onChange={(e) => setValidityDays(e.target.value)}
                inputMode="numeric"
                autoComplete="off"
              />
            </Field>
          </div>
          <div className="mt-4 grid gap-4">
            <Field label="Observações (opcional)" hint="Ex.: prazo de execução, o que está incluso.">
              <textarea
                className={`${inputClassName} min-h-20 resize-y`}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                maxLength={500}
                placeholder="Ex.: execução em até 5 dias úteis após o aceite."
              />
            </Field>
            <Field label="Condições (opcional)">
              <textarea
                className={`${inputClassName} min-h-20 resize-y`}
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
                maxLength={500}
              />
            </Field>
          </div>
        </Card>

        {error && (
          <p role="alert" className="text-sm font-semibold text-red-700">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-sm font-semibold text-sage-800">
            {notice}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {savedId === null ? (
            <>
              <Button variant="primary" onClick={() => save('rascunho')}>
                Salvar rascunho
              </Button>
              <Button variant="terra" onClick={() => save('enviado')}>
                Salvar como enviado
              </Button>
            </>
          ) : (
            <>
              <Button variant="terra" onClick={printQuote}>
                Baixar / imprimir PDF
              </Button>
              <a
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-sage-900 px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-sage-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-terra-600"
                href={buildWhatsAppUrl(whatsappQuote(), clientPhone)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void markAsSent()}
              >
                Enviar no WhatsApp
              </a>
              <Button variant="ghost" onClick={newQuote}>
                Novo orçamento
              </Button>
            </>
          )}
        </div>
        {savedId !== null && (
          <p className="text-xs text-ink-soft">
            Dica: no diálogo de impressão, escolha “Salvar como PDF”. O documento impresso é
            exatamente a pré-visualização ao lado. O texto do WhatsApp pode ser conferido antes
            de enviar — nada é enviado sem você tocar.
          </p>
        )}
        {savedId === null && (
          <p className="text-xs text-ink-soft">
            O botão de WhatsApp aparece depois de salvar — o texto do orçamento é montado com os
            dados da pré-visualização e você confere tudo antes de enviar.
          </p>
        )}
      </div>

      {/* Pré-visualização */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl font-bold text-sage-900">Pré-visualização</h2>
          <p className="text-sm font-semibold tabular-nums text-ink-soft">
            Total: {formatBRL(totals.totalCents)}
          </p>
        </div>
        <QuotePreview data={previewData} />
        {savedId === null && (
          <details className="rounded-xl border border-stone-200 bg-parchment p-3 text-sm">
            <summary className="cursor-pointer font-semibold text-sage-900">
              Ver o texto que vai para o WhatsApp
            </summary>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-xs text-ink">
              {buildWhatsAppMessage(whatsappQuote())}
            </pre>
          </details>
        )}
      </div>
    </div>
  );
}
