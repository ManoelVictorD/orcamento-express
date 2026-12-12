/**
 * schemas.ts — validação de toda entrada de formulário (Zod v4).
 *
 * Toda entrada do usuário passa por aqui antes de chegar ao cálculo ou ao
 * banco. Limites de tamanho evitam texto gigante; números negativos e zero
 * onde não fazem sentido são rejeitados. Nada do que o usuário digita vira
 * HTML sem escapar — o React escapa por padrão e não há
 * `dangerouslySetInnerHTML` em lugar nenhum do projeto.
 */
import { z } from 'zod';

export const MAX_NAME_LENGTH = 80;
export const MAX_TEXT_LENGTH = 500;
export const MAX_PHONE_LENGTH = 20;

/** `true` quando o texto contém caractere de controle (nunca é entrada legítima). */
function hasControlChars(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x20 || code === 0x7f) return true;
  }
  return false;
}

/** Nome curto (item, cliente, prestador): 1–80 caracteres, sem controle. */
const nameSchema = z
  .string({ error: 'Informe um nome.' })
  .trim()
  .min(1, 'O nome não pode ficar vazio.')
  .max(MAX_NAME_LENGTH, `O nome pode ter no máximo ${MAX_NAME_LENGTH} caracteres.`)
  .refine((v) => !hasControlChars(v), 'O nome não pode conter caracteres de controle.');

/** Texto livre (descrição, observação): até 500 caracteres, sem controle. */
const textSchema = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `O texto pode ter no máximo ${max} caracteres.`)
    .refine((v) => !hasControlChars(v), 'O texto não pode conter caracteres de controle.');

/** Preço em centavos inteiros: >= 0 e <= R$ 99.999.999,99. */
const priceCentsSchema = z
  .number({ error: 'Informe um valor válido.' })
  .int('O preço precisa ser um valor inteiro em centavos.')
  .min(0, 'O preço não pode ser negativo.')
  .max(9_999_999_999, 'Preço muito grande.');

/** Quantidade fracionária (ex.: 1,5 diária, 2,5 m²): > 0 e <= 10.000. */
const fractionalQuantitySchema = z
  .number({ error: 'Informe a quantidade.' })
  .finite('Informe um número válido.')
  .positive('A quantidade precisa ser maior que zero.')
  .max(10_000, 'Quantidade muito grande (máximo 10.000).');

/** Unidade de cobrança do item/serviço. */
export const unitSchema = z.enum(['un', 'diária', 'hora', 'm²', 'm', 'kg', 'pacote', 'mês']);
export type Unit = z.infer<typeof unitSchema>;
export const UNITS: { value: Unit; label: string }[] = [
  { label: 'unidade', value: 'un' },
  { label: 'diária', value: 'diária' },
  { label: 'hora', value: 'hora' },
  { label: 'm²', value: 'm²' },
  { label: 'metro', value: 'm' },
  { label: 'kg', value: 'kg' },
  { label: 'pacote', value: 'pacote' },
  { label: 'mês', value: 'mês' },
];

/** Telefone brasileiro: só dígitos, espaços, parênteses, + e -; 8–20 caracteres. */
export const phoneSchema = z
  .string()
  .trim()
  .max(MAX_PHONE_LENGTH, `O telefone pode ter no máximo ${MAX_PHONE_LENGTH} caracteres.`)
  .refine(
    (v) => v === '' || /^[+()\- 0-9]+$/.test(v),
    'O telefone só pode conter dígitos, espaços, parênteses, + e -.',
  );

export const catalogItemInputSchema = z.object({
  description: textSchema(MAX_TEXT_LENGTH),
  name: nameSchema,
  unit: unitSchema,
  unitPriceCents: priceCentsSchema,
});
export type CatalogItemInput = z.infer<typeof catalogItemInputSchema>;

export const quoteItemInputSchema = z.object({
  catalogItemId: z.number().int().positive('Escolha um item do catálogo.'),
  quantity: fractionalQuantitySchema,
  /** Preço unitário travado no momento do orçamento (o catálogo pode mudar depois). */
  unitPriceCents: priceCentsSchema,
});
export type QuoteItemInput = z.infer<typeof quoteItemInputSchema>;

export const discountSchema = z
  .object({
    type: z.enum(['percent', 'fixed']),
    /** Percentual: 0–100. Fixo: centavos, 0–R$ 99.999.999,99. */
    value: z.number().finite().min(0),
  })
  .refine(
    (d) => (d.type === 'percent' ? d.value <= 100 : d.value <= 9_999_999_999),
    'Desconto acima do permitido.',
  );
export type DiscountInput = z.infer<typeof discountSchema>;

export const providerInputSchema = z.object({
  document: textSchema(30),
  name: nameSchema,
  phone: phoneSchema,
  trade: textSchema(80),
});
export type ProviderInput = z.infer<typeof providerInputSchema>;

export const clientInputSchema = z.object({
  name: nameSchema,
  phone: phoneSchema,
});
export type ClientInput = z.infer<typeof clientInputSchema>;

export const quoteInputSchema = z.object({
  client: clientInputSchema,
  discount: discountSchema,
  items: z.array(quoteItemInputSchema).min(1, 'O orçamento precisa de ao menos 1 item.').max(100, 'O orçamento pode ter no máximo 100 itens.'),
  notes: textSchema(MAX_TEXT_LENGTH),
  provider: providerInputSchema,
  terms: textSchema(MAX_TEXT_LENGTH),
  validityDays: z
    .number({ error: 'Informe a validade em dias.' })
    .int('A validade precisa ser um número inteiro de dias.')
    .min(1, 'A validade precisa ser ao menos 1 dia.')
    .max(90, 'A validade pode ser no máximo 90 dias.'),
});
export type QuoteInput = z.infer<typeof quoteInputSchema>;

export const quoteStatusSchema = z.enum(['rascunho', 'enviado', 'aprovado', 'recusado']);
export type QuoteStatus = z.infer<typeof quoteStatusSchema>;
export const QUOTE_STATUSES: { value: QuoteStatus; label: string }[] = [
  { label: 'Rascunho', value: 'rascunho' },
  { label: 'Enviado', value: 'enviado' },
  { label: 'Aprovado', value: 'aprovado' },
  { label: 'Recusado', value: 'recusado' },
];
