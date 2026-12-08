# Teste Adversário — Orçamento Express (baseline A21)

> Antes de cada release, um teste adversário tenta QUEBRAR o sistema.
> Vetores tentados, resultado de cada um e correções. Os vetores
> automatizados vivem em `src/lib/__tests__/adversarial.test.ts` (rodam em
> todo `npm test`); o vetor de renderização vive em
> `src/components/__tests__/QuotePreview.test.tsx`; o fuzzing sistemático
> das funções puras vive em `src/lib/__tests__/property.test.ts`
> (fast-check, 100 casos gerados por propriedade).
>
> Superfície de ataque deste app (PWA 100% local, sem servidor, sem SQL,
> sem login): o vetor é o **dado digitado nos formulários** que vira
> documento (PDF/impressão) e texto de WhatsApp, e o **cálculo** (dinheiro,
> desconto, numeração). Não há autenticação para burlar, nem banco remoto
> para injetar, nem upload para atravessar — ver THREAT-MODEL.md §4.

## Vetores automatizados (todos bloqueados ou tratados)

| # | Vetor | Resultado |
| - | ----- | --------- |
| 1 | Nome com `<script>alert(1)</script>` | Aceito como **dado** — o React escapa na tela; nunca executa (ver vetor 21) |
| 2 | Nome com caractere de controle (`\u0000`) | Rejeitado na validação |
| 3 | Nome com quebra de linha (`\n`) | Rejeitado na validação |
| 4 | Nome com 81 caracteres (teto: 80) | Rejeitado na validação |
| 5 | Preço negativo (−1 centavo) | Rejeitado na validação |
| 6 | Quantidade zero | Rejeitado na validação |
| 7 | Desconto percentual de 101% | Rejeitado na validação |
| 8 | Desconto fixo negativo (−5) | Rejeitado na validação |
| 9 | Validade de 0 dias | Rejeitado na validação |
| 10 | Validade de 91 dias (teto: 90) | Rejeitado na validação |
| 11 | Telefone com injeção `(31) 99999-0000; rm -rf /` | Rejeitado na validação |
| 12 | Observação com 501 caracteres (teto: 500) | Rejeitado na validação |
| 13 | Preço `1.2.3,45` (milhar malformado) | Rejeitado pelo parse — não vira R$ 123,45 |
| 14 | Preço `10,999` (3 casas decimais) | Rejeitado pelo parse |
| 15 | Preço `10,00<script>` | Rejeitado pelo parse |
| 16 | Preço com 21 dígitos (`999999999999999999999,99`) | Rejeitado pelo parse (acima do teto) |
| 17 | Preço negativo `-0,01` | Rejeitado pelo parse |
| 18 | Desconto fixo absurdo (R$ 9.999.999,99) sobre subtotal de R$ 10,00 | Travado no subtotal — total R$ 0,00, nunca negativo |
| 19 | Nome com `<img src=x onerror=alert(1)>` no texto do WhatsApp | Vai literal para o texto; a URL não contém `<` nem espaço (tudo codificado) |
| 20 | Validade de 15 dias (caso válido de controle) | Aceito — o teste prova que a validação não rejeita o legítimo |

## Vetor de renderização (QuotePreview)

| # | Vetor | Resultado |
| - | ----- | --------- |
| 21 | Nome do cliente `<img src=x onerror=alert(1)>` renderizado no documento | Sai como **texto** nas duas seções onde o nome aparece; `querySelector('img')` retorna nulo — nenhum `<img>` real é criado, nada executa |

## Fuzzing sistemático (fast-check, A21)

`src/lib/__tests__/property.test.ts` — 18 propriedades, 100 casos gerados
por propriedade (1.800 casos por `npm test`), com redução automática ao
menor contraexemplo quando uma propriedade falha:

| Categoria | Propriedades | O que prova |
| --------- | ------------ | ----------- |
| money.ts | 6 | `formatBRL` → `parseBRLToCents` é identidade; o parse nunca devolve negativo nem acima do teto para **qualquer texto**; `reaisToCents(cents/100)` é exato; `ceilCents(x)` é o menor inteiro ≥ x |
| quote.ts | 6 | total = subtotal − desconto, desconto ≤ subtotal, total nunca negativo; subtotal é a soma das linhas; 0% não muda, 100% zera; `nextQuoteNumber` nunca reutiliza número do mesmo ano; validade/expiração consistentes; `formatQuantity` nunca devolve "—" para número finito |
| schemas.ts | 2 | desconto percentual aceita exatamente 0–100 e fixo 0–teto; telefone só com caracteres permitidos passa, com letra nunca passa |
| whatsapp.ts | 4 | `digitsOnly` devolve só dígitos; normalização 10/11 dígitos → prefixo 55, 12/13 ficam, resto vira vazio; a URL é reversível (decodificar o `?text=` devolve a mensagem exata); a mensagem sempre contém o número do orçamento e o total formatado |

## Vetores verificados fora dos testes (manual, nesta release)

| # | Vetor | Resultado |
| - | ----- | --------- |
| 22 | `dangerouslySetInnerHTML` / `innerHTML` / `eval(` no código | Nenhuma ocorrência em `src/` (só a menção no comentário de `schemas.ts`) |
| 23 | URL `http://` fora de localhost em código, config ou docs | Nenhuma ocorrência |
| 24 | Service worker cacheando dado de usuário | Precace só de shell e assets públicos versionados (12 entradas no `dist/sw.js`); nenhum `runtimeCaching`; dado vive no IndexedDB e nunca passa pelo worker |
| 25 | CSP via `<meta>` no HTML servido | Presente no HTML ao vivo (`default-src 'self'`, sem `unsafe-inline`/`unsafe-eval` em scripts); `frame-ancestors` **não** está na meta (A39 — a diretiva só vale por header e gerava mensagem no console; a proteção contra framing é o frame-buster em `src/main.tsx`) |
| 26 | Dependência comprometida conhecida (verme ChainDrop/Shai-Hulud, A36) | Lockfile limpo: `flat-cache@4.0.1`, `file-entry-cache@8.0.0`, `keyv@4.5.4` — todos abaixo das versões comprometidas; `npm audit --audit-level=high`: 0 vulnerabilidades |
| 27 | Console do navegador (A39) | **Totalmente silencioso** — leitura real do console (Chromium headless, app montado): 0 mensagens de qualquer nível, 0 page errors, 0 requisições falhadas (verificado em 08/12/2026, antes e depois da correção) |

## Vazamentos reais achados pelo A21 e corrigidos NA MESMA release

(nada registrado como exceção — corrigido e re-verificado, regra 23)

1. `parseBRLToCents` aceitava milhar malformado `1.2.3,45` e o convertia em
   R$ 123,45 — corrigido (grupos de milhar têm que ter exatamente 3 dígitos).
2. O número do orçamento era reutilizado após a exclusão de um orçamento —
   corrigido (contador persistente por ano, só avança; o número exibido é o
   atribuído pelo banco, nunca o da pré-visualização).
3. (Fuzzing, 08/12/2026) A primeira versão da propriedade de `ceilCents`
   falhava para o valor subnormal `5e-324` — não era defeito do código e
   sim da propriedade (`x + 1` arredonda para `1` em float); a propriedade
   foi reescrita para comparar do lado do teto (`result − 1 < x`) e passa.

## Vetores NÃO tentados nesta release (limitação registrada)

- Teste de carga / DoS: o app é 100% local, sem servidor — não há endpoint
  para sobrecarregar; o teto de tamanho dos campos (80/500 caracteres) é a
  defesa contra texto gigante na renderização.
- Bypass de autenticação / escalação de privilégio: não há autenticação nem
  multiusuário — não há o que burlar (THREAT-MODEL §5, A01/A07 N/A).

## Conclusão

Nenhum vetor burlado. O sistema nega por padrão (fail-closed) em todos os
vetores de validação, trava o desconto no subtotal, escapa todo dado na
renderização e no link do WhatsApp — 56 testes unitários + 18 propriedades
de fuzzing (1.800 casos gerados), todos verdes em 08/12/2026.
