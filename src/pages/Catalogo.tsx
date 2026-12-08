/**
 * Catálogo — itens e serviços com preço.
 *
 * O preço do catálogo é o preço de tabela. Quando o item entra num
 * orçamento, o preço é travado na foto do orçamento — mudar o catálogo
 * depois não altera orçamentos já feitos.
 */
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db, type CatalogItem } from '../db/db';
import { parseBRLToCents } from '../lib/money';
import { catalogItemInputSchema, UNITS, type Unit } from '../lib/schemas';
import { Button, Card, Field, inputClassName } from '../components/ui';

export function Catalogo() {
  const items = useLiveQuery(() => db.catalogo.orderBy('name').toArray(), []);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [unit, setUnit] = useState<Unit>('un');
  const [price, setPrice] = useState('');
  const [editingId, setEditingId] = useState<number | undefined>(undefined);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function resetForm() {
    setName('');
    setDescription('');
    setUnit('un');
    setPrice('');
    setEditingId(undefined);
    setError('');
  }

  function startEdit(item: CatalogItem) {
    setEditingId(item.id);
    setName(item.name);
    setDescription(item.description);
    setUnit(item.unit);
    setPrice((item.unitPriceCents / 100).toFixed(2).replace('.', ','));
    setError('');
    setNotice('');
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    const priceCents = parseBRLToCents(price);
    if (priceCents === null) {
      setError('Informe um preço válido, ex.: 150,00.');
      return;
    }
    const parsed = catalogItemInputSchema.safeParse({
      description,
      name,
      unit,
      unitPriceCents: priceCents,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Dados inválidos.');
      return;
    }
    try {
      if (editingId !== undefined) {
        await db.catalogo.update(editingId, { ...parsed.data });
        setNotice('Item atualizado no catálogo.');
      } else {
        await db.catalogo.add({ ...parsed.data, createdAt: Date.now() });
        setNotice('Item adicionado ao catálogo.');
      }
      resetForm();
    } catch {
      setError('Não foi possível salvar o item. Tente novamente.');
    }
  }

  async function remove(item: CatalogItem) {
    if (item.id === undefined) return;
    if (!window.confirm(`Excluir "${item.name}" do catálogo? Orçamentos já feitos não mudam.`)) {
      return;
    }
    await db.catalogo.delete(item.id);
    setNotice('Item excluído do catálogo.');
  }

  return (
    <div className="space-y-6">
      <Card>
        <h2 className="font-display text-xl font-bold text-sage-900">
          {editingId !== undefined ? 'Editar item' : 'Novo item / serviço'}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          Monte sua tabela de preços uma vez — depois é só escolher os itens na hora de orçar.
        </p>
        <form onSubmit={save} className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Nome do item / serviço" error={error || undefined}>
            <input
              className={inputClassName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Diária de pedreiro"
              maxLength={80}
              autoComplete="off"
            />
          </Field>
          <Field label="Preço por unidade (R$)" hint="Ex.: 150,00 — use vírgula ou ponto.">
            <input
              className={inputClassName}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="150,00"
              inputMode="decimal"
              autoComplete="off"
            />
          </Field>
          <Field label="Unidade de cobrança">
            <select
              className={inputClassName}
              value={unit}
              onChange={(e) => setUnit(e.target.value as Unit)}
            >
              {UNITS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label} ({u.value})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Descrição (opcional)" hint="Detalhe que aparece no orçamento.">
            <input
              className={inputClassName}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: com ferramentas próprias, 8h de trabalho"
              maxLength={500}
              autoComplete="off"
            />
          </Field>
          <div className="flex items-end gap-2 sm:col-span-2">
            <Button type="submit" variant="primary">
              {editingId !== undefined ? 'Salvar alterações' : 'Adicionar ao catálogo'}
            </Button>
            {editingId !== undefined && (
              <Button type="button" variant="ghost" onClick={resetForm}>
                Cancelar edição
              </Button>
            )}
          </div>
        </form>
        {notice && (
          <p role="status" className="mt-3 text-sm font-semibold text-sage-800">
            {notice}
          </p>
        )}
      </Card>

      <Card>
        <h2 className="font-display text-xl font-bold text-sage-900">
          Seu catálogo ({items?.length ?? 0} {items?.length === 1 ? 'item' : 'itens'})
        </h2>
        {items === undefined && <p className="mt-2 text-sm text-ink-soft">Carregando…</p>}
        {items !== undefined && items.length === 0 && (
          <p className="mt-2 text-sm text-ink-soft">
            Nenhum item ainda — adicione o primeiro acima. Na primeira abertura, o app já traz
            8 serviços de exemplo de vários ofícios.
          </p>
        )}
        <ul className="mt-4 divide-y divide-stone-200">
          {items?.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-semibold text-ink">{item.name}</p>
                <p className="text-sm text-ink-soft">
                  {(item.unitPriceCents / 100).toLocaleString('pt-BR', {
                    currency: 'BRL',
                    style: 'currency',
                  })}{' '}
                  por {item.unit}
                  {item.description ? ` — ${item.description}` : ''}
                </p>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => startEdit(item)}>
                  Editar
                </Button>
                <Button variant="danger" onClick={() => remove(item)}>
                  Excluir
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
