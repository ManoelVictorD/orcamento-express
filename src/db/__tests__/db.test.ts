import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createQuote, db, seedCatalogIfEmpty } from '../db';

const baseQuote = {
  client: { name: 'Maria Souza', phone: '(31) 98888-0000' },
  discount: { type: 'percent', value: 0 } as const,
  items: [
    {
      catalogItemId: 1,
      name: 'Diária de pedreiro',
      quantity: 2,
      unit: 'diária' as const,
      unitPriceCents: 28000,
    },
  ],
  notes: '',
  provider: { document: '', name: 'João Silva', phone: '(31) 99999-0000', trade: 'Pedreiro' },
  status: 'rascunho' as const,
  terms: '',
  validityDays: 15,
};

describe('db (Dexie + IndexedDB)', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  afterEach(async () => {
    await db.delete();
  });

  it('semeia 8 itens de exemplo só quando o catálogo está vazio', async () => {
    expect(await seedCatalogIfEmpty()).toBe(true);
    expect(await db.catalogo.count()).toBe(8);
    expect(await seedCatalogIfEmpty()).toBe(false);
    expect(await db.catalogo.count()).toBe(8);
  });

  it('cria orçamentos com número sequencial do ano e nunca reutiliza', async () => {
    const year = new Date().getFullYear();
    const { id: id1 } = await createQuote(baseQuote);
    const { id: id2 } = await createQuote(baseQuote);
    const q1 = await db.orcamentos.get(id1);
    const q2 = await db.orcamentos.get(id2);
    expect(q1?.number).toBe(`${year}-0001`);
    expect(q2?.number).toBe(`${year}-0002`);
    await db.orcamentos.delete(id2);
    const { id: id3, number: number3 } = await createQuote(baseQuote);
    const q3 = await db.orcamentos.get(id3);
    expect(number3).toBe(`${year}-0003`);
    expect(q3?.number).toBe(`${year}-0003`);
  });

  it('a foto do item no orçamento não muda quando o catálogo muda', async () => {
    await seedCatalogIfEmpty();
    const item = await db.catalogo.where('name').equals('Diária de pedreiro').first();
    expect(item).toBeDefined();
    const { id } = await createQuote({
      ...baseQuote,
      items: [
        {
          catalogItemId: item?.id ?? 0,
          name: 'Diária de pedreiro',
          quantity: 1,
          unit: 'diária',
          unitPriceCents: 28000,
        },
      ],
    });
    await db.catalogo.update(item?.id ?? 0, { name: 'Diária de pedreiro (novo preço)', unitPriceCents: 99900 });
    const saved = await db.orcamentos.get(id);
    expect(saved?.items[0]?.name).toBe('Diária de pedreiro');
    expect(saved?.items[0]?.unitPriceCents).toBe(28000);
  });
});
