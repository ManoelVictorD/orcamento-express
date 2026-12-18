# Orçamento Express

[![CI](https://github.com/ManoelVictorD/orcamento-express/actions/workflows/ci.yml/badge.svg)](https://github.com/ManoelVictorD/orcamento-express/actions/workflows/ci.yml)
[![Pages](https://github.com/ManoelVictorD/orcamento-express/actions/workflows/pages.yml/badge.svg)](https://github.com/ManoelVictorD/orcamento-express/actions/workflows/pages.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-terracotta.svg)](LICENSE)

**Orçamento profissional em PDF, em minutos, no celular — para quem vive do ofício.**

> Use no ar: **https://manoelvictord.github.io/orcamento-express/** · também instalável como app (PWA) no celular.

## A dor

O prestador de serviço faz o orçamento à mão no WhatsApp: digita item por item, soma na cabeça, manda um texto sem padrão — lento, sujeito a erro de conta e com cara de amador. O cliente recebe um amontoado de mensagens; o prestador perde tempo e passa uma imagem que não combina com a qualidade do serviço.

O **Orçamento Express** resolve isso em 3 passos: cadastre seus serviços no catálogo (com o preço), monte o orçamento (itens, quantidades, desconto, validade) e envie um documento profissional — em PDF ou direto no WhatsApp, com número, validade e assinatura. Tudo offline, em pt-BR, sem conta e sem pagar nada.

## O que a v1 faz

- **Catálogo de itens/serviços** — nome, descrição, unidade (un, diária, hora, m², m, kg, pacote, mês) e preço. Na primeira abertura já há 8 serviços de exemplo (sintéticos, com preços ilustrativos).
- **Novo orçamento** — prestador, cliente, itens do catálogo com quantidade e preço editáveis, desconto percentual ou fixo, validade de 1 a 90 dias, observações e condições. O total aparece ao vivo, antes de salvar.
- **Pré-visualização do documento** — o que aparece na tela é exatamente o que sai no PDF e no WhatsApp: timbre, número, itens, totais, validade e assinatura.
- **PDF** — botão "Baixar / imprimir PDF" abre a impressão do navegador: escolha "Salvar como PDF" (A4, só o documento é impresso).
- **WhatsApp** — link oficial `wa.me` com o texto do orçamento pronto; com o telefone do cliente, abre a conversa direta; sem ele, abre o seletor de contatos. Nada é enviado sem você tocar — o texto pode ser conferido antes.
- **Histórico** — busca por cliente/número/item, filtro por status (rascunho, enviado, aprovado, recusado), ver documento, duplicar, enviar no WhatsApp, imprimir em PDF, excluir. O número do orçamento é sequencial por ano (ex.: `2026-0001`) e **nunca é reutilizado**, mesmo que um orçamento seja excluído.
- **Perfil do prestador** — nome, ofício, telefone e CPF/CNPJ (opcional), pré-preenchidos em todo orçamento novo.
- **PWA instalável e offline-first** — instale na tela inicial e use na obra sem internet. Todos os dados ficam no aparelho (IndexedDB); nada é enviado para servidor nenhum.

## Exemplo verificado à mão

Orçamento `2026-0001` — João Silva (Pedreiro) para Maria Souza, com desconto de 10%:

| Item | Quantidade | Unitário | Total |
|---|---|---|---|
| Diária de pedreiro | 2 diária | R$ 280,00 | R$ 560,00 |
| Assentamento de piso | 10,5 m² | R$ 65,00 | R$ 682,50 |
| **Subtotal** | | | **R$ 1.242,50** |
| Desconto (10%) | | | − R$ 124,25 |
| **Total** | | | **R$ 1.118,25** |

Validade: 15 dias (emitido em 07/12/2026, válido até 22/12/2026). Esse exemplo é
o dado dos testes automatizados (`src/components/__tests__/QuotePreview.test.tsx`
e `src/lib/__tests__/whatsapp.test.ts`).

## Como rodar em 5 minutos

```bash
git clone https://github.com/ManoelVictorD/orcamento-express.git
cd orcamento-express
npm install
npm run dev      # abre em http://localhost:5173
```

Outros comandos:

```bash
npm test         # 56 testes (Vitest + Testing Library)
npm run lint     # ESLint
npm run typecheck
npm run build    # typecheck + build de produção (gera o PWA em dist/)
```

Requer Node 24.24.0+ (o mínimo com o patch de segurança vigente; o CI usa 24.24.0).

## Stack

| Peça | Escolha | Por quê |
|---|---|---|
| Front-end | React 19 + TypeScript + Vite | Padrão do programa; tipagem pega erro de cálculo em compilação |
| Estilo | Tailwind CSS v4 | Utilitário; identidade própria: terracota `#C2410C`, areia `#FFF7ED`, verde-sálvia `#4D7C0F` |
| Dados locais | Dexie (IndexedDB) | Offline de verdade; dados no aparelho do prestador |
| Validação | Zod v4 | Esquemas em todo formulário; limites de tamanho e faixa |
| PWA | vite-plugin-pwa | Manifest + service worker + ícones; `autoUpdate` |
| Testes | Vitest + Testing Library | Lógica de cálculo pura e testável sem navegador + testes de componente |
| Hospedagem | GitHub Pages | Grátis; site estático; CSP via `<meta>` |

## Regras de cálculo (as que protegem o bolso)

1. **Dinheiro em centavos inteiros, sempre.** Nenhum cálculo usa float para R$. O desconto percentual é calculado sobre o subtotal e arredondado para o centavo mais próximo.
2. **O desconto nunca passa do subtotal.** O total nunca fica negativo.
3. **Preço travado no orçamento.** O orçamento guarda uma foto do item (nome, unidade e preço no momento da criação): se o catálogo mudar depois, o orçamento antigo não muda.
4. **Número nunca reutilizado.** Um contador persistente por ano garante que excluir um orçamento não recicla o número.
5. **Cálculo em funções puras** (`src/lib/quote.ts`, `src/lib/money.ts`) — testáveis sem navegador.

## Checklist manual (PWA)

1. Abra o site e crie um orçamento com 2 itens — o total tem que bater com a conta feita à mão.
2. Toque em "Baixar / imprimir PDF" e escolha "Salvar como PDF" — o PDF tem que conter só o documento, com timbre, itens e totais.
3. Toque em "Enviar no WhatsApp" — o WhatsApp abre com o texto do orçamento; nada é enviado sem você confirmar.
4. Instale o app na tela inicial (menu do navegador → "Instalar app" / "Adicionar à tela inicial").
5. Ative o modo avião e recarregue: o app continua funcionando e os dados continuam lá.
6. Feche o app e reabra: catálogo, histórico e perfil continuam lá.

## Capturas de tela

_A adicionar após a primeira publicação no Pages._

## Fora da v1 (de propósito)

Multiusuário/login, sincronização em nuvem, pagamento (Pix/cartão), emissão de nota fiscal, envio automático de WhatsApp (sem o toque do usuário). Ver o roadmap abaixo.

## Segurança

- Nenhum dado sai do aparelho: sem servidor, sem analytics, sem rastreador. A única saída é o link oficial `wa.me`, aberto por você.
- Validação Zod em toda entrada; React sem `dangerouslySetInnerHTML`; sem `eval`; CSP via `<meta>` no `index.html`.
- Service worker com precache **só de assets públicos** — nenhum dado de usuário entra no cache.
- Dependabot + `npm audit` no CI; Gitleaks com varredura de histórico completo; Trivy nas dependências; Semgrep SAST com SARIF.
- Modelo de ameaça em [`THREAT-MODEL.md`](THREAT-MODEL.md). Para reportar uma vulnerabilidade, veja [`SECURITY.md`](SECURITY.md).
- **Canary token (A49):** tripwire de detecção — https://canarytokens.com/stuff/terms/about/bdrk7jfvl6aggmolyqu21lezf/index.html — se alguém acessar essa URL, um alerta vai para o e-mail de monitoramento do mantenedor.
## Próximos passos / Roadmap (v2)

A v1 é a versão recomendada; as expansões abaixo já estão definidas e documentadas (sem promessa de prazo):

- **Exportar/importar backup (JSON)** — os dados vivem no navegador; sem backup, trocar de aparelho apaga tudo. Prioridade máxima.
- **Editar item do catálogo e do orçamento salvo** (hoje o catálogo só cria/exclui; o orçamento é recriado por duplicação).
- **Foto do serviço** no item do catálogo (anexo local, sem upload).
- **Relatório do mês** — orçamentos enviados/aprovados e valor total, exportar CSV.
- **Testes e2e (Chrome headless via CDP, sem Playwright)** — fluxo completo offline no CI. (A instalação do Playwright foi sinalizada por um check de segurança do sistema — a rota é o Chrome pré-instalado pilotado via CDP, como no job de console A39.)
- **Lembrete de validade vencida** — orçamentos enviados há mais de X dias sem retorno.

## Licença

MIT — veja [`LICENSE`](LICENSE).


Matriz de camadas de testes (baseline A65): [docs/MATRIZ-TESTES.md](docs/MATRIZ-TESTES.md).

## Como usar

```bash
npm ci --ignore-scripts
npm run dev
```

Testes: rode a suíte do repositório antes de qualquer mudança (comando no `package.json`/CI). Contribuição: veja `CONTRIBUTING.md`.
