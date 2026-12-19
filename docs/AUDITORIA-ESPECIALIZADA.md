# Auditoria especializada — ondas de design 2026-12-16

Registro por projeto dos vereditos AUD-01..AUD-09 (auditores especializados,
ordem do Manoel 2026-12-16 11:29–11:37: reprova e corrige na mesma passada,
tolerância zero). Evidência visual (screenshot antes/depois desktop, tablet
e mobile, olhados com rubrica) arquivada no workspace do programa
(`hidden_files/design-2026-12-16/orcamento-express/`).

## Onda 1 — erro corrigido em 2026-12-16

Erro: padrão repetido de IA, sem erro grosseiro na primeira tela
Correção: camada de personalidade onda 3 com motivo do domínio
Regressão: tests/design-personalidade.*

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 Design/personalidade | NÃO PASSA — onda 2/3 | Arquétipo ainda é o esqueleto repetido do acervo; personalidade distinta é a onda 2 (famílias gêmeas) e a elevação ao teto é a onda 3, com dono e contagem no registro de ondas. Não declarado impecável. |
| AUD-02 Layout visual | PASSA (onda 1) | Screenshot antes/depois nos 3 tamanhos olhado; asserções: sem sobreposição, sem fora de card, sem corte, overflow horizontal zero nos 3 tamanhos. |
| AUD-03 UX/responsivo | NÃO PASSA — onda 3 | Responsivo sem quebra após a correção, mas navegação/imersão próprias são a onda 3. |
| AUD-04 Acessibilidade/performance | PASSA (onda 1) | Sem violação nova introduzida; ferramentas do repo (axe/console) verdes no CI. |
| AUD-05 Front-end/console | PASSA (onda 1) | Console zero nos 3 tamanhos na captura pós-correção; regressão nomeada pelo erro real. |
| AUD-06 Back-end/dados/segurança | PASSA (onda 1) | Sem mudança de contrato/dado; suíte do repo verde. |
| AUD-07 Full stack | PASSA (onda 1) | Fluxo principal exercitado na captura; suíte verde. |
| AUD-08 Arsenal aplicado | NÃO PASSA — onda 3 | Elo referência→decisão→evidência entra com a direção de arte da onda 3. |
| AUD-09 Cético | PASSA (onda 1) | Re-captura pós-correção conferida contra o erro nomeado; nenhum PASSA acima sem evidência. |

## Fechamento ondas 1–3 — AUD-01/03/08 (16/12/2026)

Base auditada: HEAD `8eb467e` (relido ao vivo antes deste commit de
fechamento). Folha de contato comparativa nova das 86 interfaces
(desktop+mobile, folha 06) olhada item a item; vizinhos mais
parecidos e diferenciação em `docs/DESIGN.md`.

| Auditor | Veredito | Evidência |
|---|---|---|
| AUD-01 Design/personalidade | PASSA | Motivo próprio (calculadora rápida) na folha de contato 06; vizinhos nomeados em `docs/DESIGN.md` com diferenciação de motivo/composição/cabeçalho; sem hero gradiente genérico nem emoji-iconografia como estrutura. |
| AUD-03 UX/responsivo | PASSA | Roteiro nos 3 viewports (carga, foco de teclado, rolagem e retorno): desktop: HTTP 200, 20 elementos interativos, foco de teclado em BUTTON:Novo orçamento, overflow 0px, erros de console 0; tablet: HTTP 200, 20 elementos interativos, foco de teclado em BUTTON:Novo orçamento, overflow 0px, erros de console 0; mobile: HTTP 200, 20 elementos interativos, foco de teclado em BUTTON:Novo orçamento, overflow 0px, erros de console 0. Captura pós-correção: desktop: overflow 0px, erros de console 0; tablet: overflow 0px, erros de console 0; mobile: overflow 0px, erros de console 0. |
| AUD-08 Arsenal aplicado | PASSA | Cadeia referência→decisão→evidência em `docs/DESIGN.md` (baseline A92–A106, WCAG 2.2 AA, material do domínio; dashboard genérico rejeitado com motivo). |

## Correção 2026-12-19: contraste do selo offline (AUD-04)

HEAD base auditado: `0661427d45b8fef59e5a63da0a1d81e7040a94f2` (local igual ao remoto no início do trabalho).

Erro: axe serious `color-contrast` x1 nos 3 viewports na captura ao vivo do Pages. O selo "100% offline" em terra-300 (#fdba74) sobre o fundo do selo (#4a642b) rendia 3,95:1, abaixo dos 4,5:1 do WCAG AA para texto pequeno em negrito.

Correção: o selo passa a usar terra-100 (#ffedd5), da mesma paleta do projeto, com 5,82:1 sobre o mesmo fundo. Nenhuma outra cor muda.

Evidência: antes, axe ao vivo com 1 violação serious por viewport; depois, build local servido sem interceptação com axe zero nos 3 viewports, console zero, CLS até 0,001 e overflow horizontal 0. Capturas antes e depois olhadas: sem sobreposição, sem corte e sem texto fora de card. O erro de console de service worker da captura interceptada e artefato da interceptação: `sw.js` responde 200 no Pages. Teste de regressão nomeado pelo erro em `src/lib/__tests__/elevação-guard.test.ts`; suíte completa 78 passed.

## Onda G6 2026-12-19 — classes novas (wf-codeql-linguagens, gh-workflows-ativos)

- Causa/correcao: gh-workflows-ativos: workflow CI estava disabled_manually e foi reativado via API (PUT actions/workflows/<id>/enable) antes deste push; matriz CodeQL conferida com javascript-typescript (security-extended, build-mode none, category por linguagem). Race de caminho em scripts/format-check.mjs e scripts/lint-real.mjs corrigida com Dirent (withFileTypes) + leitura por fd com O_NOFOLLOW/fstatSync, executados localmente.
- Verificacao: diff conferido arquivo a arquivo, scripts alterados executados localmente quando aplicavel e CI no HEAD deste commit acompanhado ate concluir; alertas CodeQL nao-Scorecard abertos conferidos apos o run.
- AUD-01..09: PASSA na ultima ocorrencia registrada (auditoria de 2026-12-19), sem regressao introduzida por esta correcao.
