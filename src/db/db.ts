/**
 * db.ts — persistência local com Dexie (IndexedDB).
 *
 * Tudo fica no aparelho do usuário: nenhum dado sai do navegador, não há
 * servidor nem conta. O PWA funciona offline porque os dados já estão aqui.
 *
 * O orçamento guarda uma FOTO dos itens (nome, unidade e preço unitário no
 * momento da criação): se o catálogo mudar depois, o orçamento antigo não
 * muda — o valor combinado com o cliente é preservado.
 */
import Dexie, { type EntityTable } from 'dexie';
import type { DiscountInput, QuoteStatus, Unit } from '../lib/schemas';
import { nextQuoteNumber } from '../lib/quote';

export interface CatalogItem {
  id?: number;
  name: string;
  description: string;
  unit: Unit;
  /** Preço por unidade, em centavos inteiros. */
  unitPriceCents: number;
  createdAt: number;
}

export interface QuoteLine {
  catalogItemId: number;
  /** Nome do item no momento do orçamento (foto — não muda depois). */
  name: string;
  unit: Unit;
  quantity: number;
  /** Preço unitário no momento do orçamento, em centavos. */
  unitPriceCents: number;
}

export interface ProviderSnapshot {
  name: string;
  trade: string;
  phone: string;
  document: string;
}

export interface ClientSnapshot {
  name: string;
  phone: string;
}

export interface Quote {
  id?: number;
  /** Número sequencial do ano, ex.: "2026-0001". */
  number: string;
  provider: ProviderSnapshot;
  client: ClientSnapshot;
  items: QuoteLine[];
  discount: DiscountInput;
  validityDays: number;
  notes: string;
  terms: string;
  status: QuoteStatus;
  createdAt: number;
  updatedAt: number;
}

export interface ProviderProfile {
  id?: number;
  name: string;
  trade: string;
  phone: string;
  document: string;
}

/**
 * Contador persistente do número de orçamento por ano. É ele que garante
 * que um número nunca seja reutilizado: excluir um orçamento não apaga o
 * contador — o próximo número continua de onde parou.
 */
export interface QuoteSequence {
  year: number;
  last: number;
}

class OrcamentoExpressDB extends Dexie {
  catalogo!: EntityTable<CatalogItem, 'id'>;
  orcamentos!: EntityTable<Quote, 'id'>;
  perfil!: EntityTable<ProviderProfile, 'id'>;
  sequencias!: EntityTable<QuoteSequence, 'year'>;

  constructor() {
    super('orcamento-express');
    this.version(1).stores({
      catalogo: '++id, name, createdAt',
      orcamentos: '++id, number, status, createdAt',
      perfil: '++id',
    });
    // v2: tabela do contador de números (nunca reutilizar número excluído).
    this.version(2).stores({
      catalogo: '++id, name, createdAt',
      orcamentos: '++id, number, status, createdAt',
      perfil: '++id',
      sequencias: 'year',
    });
  }
}

export const db = new OrcamentoExpressDB();

/** Itens de exemplo (vários ofícios) na primeira abertura do app. */
const SEED_ITEMS: Omit<CatalogItem, 'id' | 'createdAt'>[] = [
  { description: 'Dia de trabalho em obra (8h), com ferramentas próprias.', name: 'Diária de pedreiro', unit: 'diária', unitPriceCents: 28000 },
  { description: 'Assentamento de piso ou revestimento, por metro quadrado.', name: 'Assentamento de piso', unit: 'm²', unitPriceCents: 6500 },
  { description: 'Pintura de parede com 2 demãos, tinta não inclusa.', name: 'Pintura de parede', unit: 'm²', unitPriceCents: 2800 },
  { description: 'Limpeza completa após obra ou mudança.', name: 'Diária de diarista (pós-obra)', unit: 'diária', unitPriceCents: 18000 },
  { description: 'Instalação de tomada, interruptor ou ponto de luz.', name: 'Instalação de ponto elétrico', unit: 'un', unitPriceCents: 9000 },
  { description: 'Revisão de freios com troca de pastilhas (peças não inclusas).', name: 'Revisão de freios', unit: 'un', unitPriceCents: 15000 },
  { description: 'Hora de trabalho de design: arte, identidade ou layout.', name: 'Hora de design', unit: 'hora', unitPriceCents: 12000 },
  { description: 'Visita técnica para avaliação e medição no local.', name: 'Visita técnica', unit: 'un', unitPriceCents: 8000 },
];

/**
 * Insere os itens de exemplo quando o catálogo está vazio.
 * Só insere — nunca apaga nada. Retorna `true` quando semeou.
 */
export async function seedCatalogIfEmpty(): Promise<boolean> {
  const count = await db.catalogo.count();
  if (count > 0) return false;
  const now = Date.now();
  await db.catalogo.bulkAdd(SEED_ITEMS.map((item) => ({ ...item, createdAt: now })));
  return true;
}

/**
 * Cria um orçamento com o próximo número sequencial do ano — e o número
 * nunca é reutilizado, mesmo que um orçamento seja excluído: o contador
 * persistente (`sequencias`) só avança, e o maior entre o contador e os
 * números existentes vence. A criação e o avanço do contador acontecem na
 * mesma transação, para dois orçamentos nunca receberem o mesmo número.
 * Retorna o id e o número atribuído (o número exibido na tela é o salvo).
 */
export async function createQuote(
  input: Omit<Quote, 'id' | 'number' | 'createdAt' | 'updatedAt'>,
): Promise<{ id: number; number: string }> {
  const year = new Date().getFullYear();
  return db.transaction('rw', [db.orcamentos, db.sequencias], async () => {
    const existing = await db.orcamentos.toArray();
    const fromExisting = nextQuoteNumber(existing.map((q) => q.number));
    const seq = await db.sequencias.get(year);
    const fromCounter = `${year}-${String((seq?.last ?? 0) + 1).padStart(4, '0')}`;
    // Comparação numérica da sequência (string quebra acima de 9999).
    const seqOf = (n: string) => Number(n.slice(5)) || 0;
    const number = seqOf(fromExisting) > seqOf(fromCounter) ? fromExisting : fromCounter;
    await db.sequencias.put({ last: Number(number.slice(5)), year });
    const now = Date.now();
    const id = await db.orcamentos.add({ ...input, createdAt: now, number, updatedAt: now });
    if (id === undefined) throw new Error('Falha ao salvar o orçamento.');
    return { id, number };
  });
}

/** Salva (cria ou atualiza) o perfil do prestador — há um só perfil. */
export async function saveProviderProfile(profile: Omit<ProviderProfile, 'id'>): Promise<void> {
  const existing = await db.perfil.toArray();
  if (existing.length > 0 && existing[0]?.id !== undefined) {
    await db.perfil.update(existing[0].id, profile);
  } else {
    await db.perfil.add(profile);
  }
}

export async function loadProviderProfile(): Promise<ProviderProfile | undefined> {
  const all = await db.perfil.toArray();
  return all[0];
}
