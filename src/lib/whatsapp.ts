/**
 * whatsapp.ts — texto do orçamento para o WhatsApp + URL oficial wa.me.
 *
 * Nada é enviado sozinho: o app só monta o texto e abre o link oficial do
 * WhatsApp — o usuário vê o texto e escolhe para quem enviar. Nenhum dado
 * sai do aparelho sem o toque do usuário.
 */
import { formatBRL } from './money';
import { formatDateBR, formatQuantity, type QuoteTotals } from './quote';

export interface WhatsAppLine {
  name: string;
  quantity: number;
  unit: string;
  unitPriceCents: number;
  lineTotalCents: number;
}

export interface WhatsAppQuote {
  number: string;
  providerName: string;
  providerTrade: string;
  providerPhone: string;
  clientName: string;
  lines: WhatsAppLine[];
  totals: QuoteTotals;
  validityDays: number;
  createdAt: number;
  notes: string;
}

/** Só dígitos — o wa.me aceita apenas o número internacional sem `+`. */
export function digitsOnly(phone: string): string {
  return phone.replace(/\D/g, '');
}

/**
 * Normaliza um telefone brasileiro para o wa.me: se tiver 10 ou 11 dígitos
 * (DDD + número), prefixa o código do Brasil (55). Se já tiver 12–13
 * dígitos (55 + DDD + número), usa como está. Retorna `''` quando não dá
 * para normalizar.
 */
export function normalizeWhatsAppNumber(phone: string): string {
  const digits = digitsOnly(phone);
  const dddValido = (ddd: string) => {
    const n = Number(ddd);
    return n >= 11 && n <= 99;
  };
  if (digits.length === 10 || digits.length === 11) {
    // Só prefixa 55 com DDD brasileiro válido (11-99).
    return dddValido(digits.slice(0, 2)) ? `55${digits}` : '';
  }
  if (digits.length === 12 || digits.length === 13) {
    if (digits.startsWith('55')) {
      return dddValido(digits.slice(2, 4)) ? digits : '';
    }
    // Número estrangeiro com código do país: usa como está.
    return phone.trim().startsWith('+') ? digits : '';
  }
  return '';
}

/** Texto do orçamento, pronto para colar/enviar no WhatsApp. */
export function buildWhatsAppMessage(quote: WhatsAppQuote): string {
  const lines: string[] = [];
  lines.push(`*ORÇAMENTO ${quote.number}*`);
  lines.push('');
  lines.push(`*${quote.providerName}${quote.providerTrade ? ` — ${quote.providerTrade}` : ''}*`);
  if (quote.providerPhone) lines.push(`Contato: ${quote.providerPhone}`);
  lines.push('');
  lines.push(`Cliente: ${quote.clientName}`);
  lines.push(`Validade: ${quote.validityDays} dias (até ${formatDateBR(quote.createdAt + quote.validityDays * 24 * 60 * 60 * 1000)})`);
  lines.push('');
  lines.push('*Itens:*');
  for (const line of quote.lines) {
    lines.push(
      `• ${line.name} — ${formatQuantity(line.quantity)} ${line.unit} × ${formatBRL(line.unitPriceCents)} = ${formatBRL(line.lineTotalCents)}`,
    );
  }
  lines.push('');
  lines.push(`Subtotal: ${formatBRL(quote.totals.subtotalCents)}`);
  if (quote.totals.discountCents > 0) {
    lines.push(`Desconto: − ${formatBRL(quote.totals.discountCents)}`);
  }
  lines.push(`*Total: ${formatBRL(quote.totals.totalCents)}*`);
  if (quote.notes) {
    lines.push('');
    lines.push(`Observações: ${quote.notes}`);
  }
  lines.push('');
  lines.push('Orçamento gerado no Orçamento Express.');
  return lines.join('\n');
}

/**
 * URL oficial do WhatsApp com o texto. Sem telefone do cliente, abre o
 * seletor de contato do WhatsApp (`wa.me/?text=...`); com telefone válido,
 * abre a conversa direta.
 */
export function buildWhatsAppUrl(quote: WhatsAppQuote, clientPhone: string): string {
  const message = buildWhatsAppMessage(quote);
  const normalized = normalizeWhatsAppNumber(clientPhone);
  const base = normalized === '' ? 'https://wa.me/' : `https://wa.me/${normalized}`;
  return `${base}?text=${encodeURIComponent(message)}`;
}
