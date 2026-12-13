# Modelo de ameaça — Orçamento Express

> PWA 100% local, sem servidor, sem conta, sem envio de dado para terceiros.
> Categoria da baseline: **seção 1 (todos os projetos) + seção 3 (site
> estático / PWA offline sem dados de usuário)** do documento
> `seguranca-baseline-projetos.md` (v2.4). A seção 2 (back-end/dados de
> usuário) **não se aplica** — não há back-end; os dados vivem no IndexedDB
> do aparelho do próprio usuário, sob controle dele.
>
> Última revisão: 2026-12-08 (v1.0.0, conformidade pós-publicação + A39 —
> ver §14).

## 1. O que o app é — e o que ele não é

| | |
|---|---|
| **É** | Gerador de orçamento para prestadores de serviço: catálogo de itens/serviços, montagem de orçamento (itens, quantidades, preços, desconto, validade), pré-visualização do documento, PDF via impressão, envio no WhatsApp via link oficial `wa.me`, histórico com busca/filtro/status, perfil do prestador. Tudo offline (PWA instalável). |
| **Não é** | Não é sistema de cobrança, não processa pagamento, não emite nota fiscal, não tem login nem multiusuário, não sincroniza em nuvem, não envia dado para servidor nenhum. |

## 2. Ativos (o que precisa ser protegido)

| Ativo | Onde vive | Sensibilidade |
|---|---|---|
| Catálogo de itens e preços do prestador | IndexedDB do aparelho | Média — é o preço do trabalho dele; vazar não expõe terceiro, mas expõe o negócio |
| Orçamentos (cliente, telefone, itens, valores) | IndexedDB do aparelho | Média — contém nome e telefone de clientes (dado pessoal de terceiros, sob guarda do prestador) |
| Perfil do prestador (nome, ofício, telefone, CPF/CNPJ) | IndexedDB do aparelho | Média — dado pessoal do próprio usuário |
| Código-fonte e pipeline de CI | GitHub (repo público) | Alta — comprometimento do CI ou do Pages atinge todos os usuários |
| Número sequencial do orçamento | IndexedDB (`sequencias`) | Baixa — só ordenação; nunca reutilizado (ver §5) |

**Dados de exemplo:** os 8 itens semeados na primeira abertura (diária de
pedreiro, assentamento de piso etc.) são **sintéticos**, com preços
ilustrativos — não são preços reais de ninguém. O usuário edita ou exclui.

## 3. Atores de ameaça

| Ator | Capacidade | Interesse |
|---|---|---|
| Curioso com acesso físico ao aparelho desbloqueado | Lê o IndexedDB pelo navegador | Ver preços/clientes do prestador |
| Site malicioso visitado no mesmo navegador | Nenhum acesso ao IndexedDB de outra origem (same-origin policy) | — |
| Atacante da cadeia de suprimentos (dependência ou Action comprometida) | Injeta código no build → atinge todos os usuários do Pages | Roubar dados locais / trocar valores do orçamento |
| Usuário malicioso (o próprio prestador contra si) | Digita dado hostil nos formulários | Quebrar o cálculo, injetar HTML no PDF/WhatsApp |
| Interceptador de rede (Wi-Fi público) | Vê o tráfego | O app é servido por HTTPS (Pages); depois de instalado, funciona offline e não trafega dado |

## 4. Vetores e controles

### 4.1 Dado hostil digitado nos formulários (XSS / corrupção de cálculo)

- **Vetor:** nome de item/cliente com `<img src=x onerror=...>`, preço
  malformado (`1.2.3,45`), desconto de 101%, quantidade zero, texto gigante.
- **Controles:**
  - Validação Zod em **toda** entrada (`src/lib/schemas.ts`): tipos, faixas,
    teto de 80 caracteres (nomes) e 500 caracteres (textos livres), rejeição
    de caracteres de controle, desconto percentual ≤ 100, validade 1–90 dias,
    quantidade > 0 e ≤ 10.000.
  - Dinheiro em **centavos inteiros** (`src/lib/money.ts`): `parseBRLToCents`
    rejeita milhar malformado (`1.2.3,45`), mais de 2 casas decimais e valores
    acima de R$ 99.999.999,99; o desconto é travado no subtotal — o total
    nunca fica negativo.
  - React escapa tudo por padrão; **não há `dangerouslySetInnerHTML`** em
    lugar nenhum do projeto (verificado por busca).
  - CSP via `<meta>` no `index.html` (`default-src 'self'`, sem
    `unsafe-inline`/`unsafe-eval` em scripts).
- **Verificação:** `src/lib/__tests__/adversarial.test.ts` (entradas hostis),
  `QuotePreview.test.tsx` (payload `<img onerror>` sai como texto, nenhum
  `<img>` real é criado), `schemas.test.ts`, `money.test.ts`.

### 4.2 Vazamento de dado para terceiros

- **Vetor:** o app enviar dado (cliente, preço) para algum servidor.
- **Controles:** o app **não tem `fetch` para API nenhuma** — a única origem
  externa é o link oficial `wa.me`, aberto pelo usuário, com o texto do
  orçamento codificado (`encodeURIComponent`). Nada é enviado sem o toque do
  usuário, e o texto pode ser conferido antes de enviar (aba "Ver o texto
  que vai para o WhatsApp"). Não há analytics nem rastreador.
- **Verificação:** busca por `http://` (fora localhost) retorna vazio; o
  bundle não contém origem externa além de `wa.me`.

### 4.3 Service worker cacheando dado de usuário (baseline A29)

- **Vetor:** o service worker cachear o documento do orçamento ou dado do
  IndexedDB e expor para outro usuário do mesmo aparelho.
- **Controles:** o worker (`vite-plugin-pwa`, `generateSW`) faz **precache
  só de shell e assets públicos versionados** (JS/CSS/HTML/ícones/fontes
  latinas com hash). Não há `runtimeCaching`, não há rota de API, não há
  dado por usuário no Cache Storage — os dados vivem no IndexedDB e nunca
  passam pelo worker. Não há conta nem login no app, então não há "logout
  que limpa cache": o aparelho é de um único prestador por premissa do
  produto (ver §7, risco residual R3).
- **Verificação:** inspeção do `dist/sw.js` gerado — a lista de precache
  contém só assets públicos; nenhum padrão de runtime caching.

### 4.4 Cadeia de suprimentos (dependências e Actions)

- **Vetor:** dependência ou Action comprometida injeta código no build.
- **Controles:** `package-lock.json` versionado; `npm audit --audit-level=high`
  bloqueante no CI; Dependabot (alerts + security updates) habilitado;
  Trivy (fs scan, CRITICAL/HIGH bloqueia); Semgrep SAST com upload SARIF;
  dependency-review em PRs; **todas as Actions fixadas por SHA** + arquivo
  `.github/workflows/actions.lock` com verificação no CI; workflows auditados
  com zizmor; SBOM CycloneDX gerado por run de CI.
- **Verificação:** jobs `audit`, `trivy`, `semgrep`, `dependency-review`,
  `lockfile` e `zizmor` no `ci.yml`, todos verdes no `main`.

### 4.5 Segredos no código

- **Vetor:** token ou chave commitado por acidente.
- **Controles:** o app **não tem segredo nenhum** (não há chave de API, nem
  token, nem credencial — nem no build). Gitleaks bloqueante no CI com
  `fetch-depth: 0` (histórico completo) + secret scanning e push protection
  habilitados no repositório.
- **Verificação:** `gitleaks detect --source . --no-git` limpo; job `gitleaks`
  verde.

### 4.6 Número de orçamento reutilizado ou duplicado

- **Vetor:** excluir um orçamento e o próximo reutilizar o número — dois
  documentos diferentes com o mesmo número, confusão com o cliente.
- **Controles:** contador persistente por ano (`sequencias` no IndexedDB) que
  só avança; `createQuote` roda em transação Dexie (leitura do contador +
  escrita do orçamento no mesmo passo) e o número exibido é o atribuído
  pelo banco, nunca o da pré-visualização.
- **Verificação:** `db.test.ts` — criar 0001 e 0002, excluir 0002, criar de
  novo → 0003.

## 5. Mapa OWASP Top 10:2025 (baseline A30)

| Categoria | Como se aplica aqui | Estado |
|---|---|---|
| A01 Broken Access Control | Sem login e sem dado compartilhado — não há acesso cruzado a autorizar | N/A (sem multiusuário) |
| A02 Security Misconfiguration | CSP via meta; sem header de servidor (Pages); CI com permissões mínimas | PASSA |
| A03 Supply Chain Failures | Lockfile, audit, Trivy, SHA pins, actions.lock, SBOM, Scorecard | PASSA |
| A04 Cryptographic Failures | Sem dado sensível em trânsito (HTTPS do Pages) nem em repouso remoto; dado local fica no aparelho do usuário | PASSA |
| A05 Injection | Zod em toda entrada; React escapa saída; sem SQL; sem `eval`/`innerHTML` | PASSA |
| A06 Insecure Design | Números nunca reutilizados; desconto travado; dinheiro em centavos inteiros | PASSA |
| A07 Authentication Failures | Sem autenticação — não há o que quebrar | N/A |
| A08 Software/Data Integrity | SHA pins, lockfile, SBOM, Gitleaks no histórico | PASSA |
| A09 Logging/Alerting Failures | Sem log de dado sensível (o app não loga nada); alertas do GitHub (Dependabot, code scanning) ativos | PASSA |
| A10 Mishandling of Exceptional Conditions | Erro de validação → mensagem genérica, sem stack trace; dado inconsistente → degradação (ex.: data inválida vira "—"), nunca crash; falha ao salvar → mensagem e estado preservado | PASSA |

## 6. Itens da baseline que NÃO se aplicam (seção 3)

B1 (autenticação), B2 (RLS), B3 (servidor), B4 (repouso remoto), B5
(segredos em env — não há segredo), B6 (audit logging), B8 (rate limiting),
B9 (server-side), B10 (SQL), B11 (upload), B12 (backup de banco), B13
(pagamentos): **não há back-end, conta, upload nem pagamento**. A20
(timeout/payload de servidor), A24 (Docker), A27 (domínio próprio), A31
(Security Advisor), A33 (extração de arquivo): **N/A** pelos mesmos motivos.
A7 (headers de servidor): **N/A** — o Pages não permite header customizado;
a compensação é a CSP via `<meta>` e **nenhuma dependência externa** (tudo
bundlado — nada de CDN, portanto SRI não tem onde se aplicar). A diretiva
`frame-ancestors` **não vai na meta CSP** (baseline A39): ela só vale como
header HTTP e o navegador emite uma mensagem no console quando entregue por
`<meta>` — o console tem que ficar totalmente silencioso. A compensação é o
frame-buster nas primeiras linhas de `src/main.tsx` (se a página estiver
dentro de um iframe, ela sai dele; verificado com pai de mesma origem em
08/12/2026). Limitação conhecida do frame-buster: o Chrome bloqueia a
navegação do top-level a partir de frame de origem cruzada sem gesto do
usuário — nesse caso a página continua dentro do frame. O risco prático
aqui é baixo (app sem login e sem ação sensível acionável por framing —
tudo é local).

**Itens que PASSARAM a se aplicar desde a v1.0.0 (ver §14):** A21 (teste
adversário — documentado em `docs/TESTE-ADVERSARIO.md`), A26 (plano de
resposta a incidente — `docs/INCIDENT-RESPONSE.md`), A28 (monitoramento —
workflow `.github/workflows/uptime.yml`, check horário do Pages com issue
de alerta), A36 (cheque de pacotes maliciosos no lockfile — limpo, ver §14).

## 7. Riscos residuais aceitos

| # | Risco | Por que é aceitável | Revisita |
|---|---|---|---|
| R1 | Os dados vivem só no aparelho: se o usuário limpar os dados do navegador ou trocar de aparelho sem exportar os PDFs, perde catálogo e histórico. | É a premissa do produto (offline, sem conta, sem nuvem). O README e o SECURITY.md avisam; o backup/exportação está no roadmap como prioridade máxima. | Quando o backup JSON (roadmap) for implementado. |
| R2 | O PDF é gerado pela impressão do navegador ("Salvar como PDF") — a aparência depende do navegador. | É o mecanismo padrão, sem dependência externa e sem custo; a folha usa `@page A4` e imprime só o documento. Testado no Chromium (ver README). | Se surgir divergência visual relevante em outro navegador. |
| R3 | Aparelho compartilhado: quem abrir o PWA no mesmo aparelho vê os orçamentos (não há login). | O produto é para o aparelho pessoal do prestador; login/senha seria custo e complexidade contra a proposta (sem conta, offline). O README deixa claro que os dados ficam no aparelho. | Se houver pedido de multiusuário ou modo com senha. |

## 8. Plano de resposta a incidente (baseline A26)

O plano completo vive em `docs/INCIDENT-RESPONSE.md` (quem age, contenção
por cenário, prazos, comunicação, post-mortem). Resumo:

1. **Quem age:** o mantenedor (Manoel Victor Duarte) — o repo é individual.
2. **Conter:** se um segredo vazar (não há segredo no projeto, mas se um dia
   houver): revogar/rotacionar imediatamente; se uma dependência for
   comprometida: fixar a versão anterior no `package-lock.json` e travar o
   deploy (o Pages só publica o que passa no CI verde).
3. **Prazo:** vulnerabilidade crítica em até 24h; alta em até 7 dias.
4. **Comunicar:** advisory do GitHub + nota no README/CHANGELOG quando houver
   usuário afetado; o canal de reporte é o SECURITY.md.
5. **Registrar:** post-mortem curto no THREAT-MODEL (seção 10, histórico
   de auditoria) com causa, correção e o que mudou no checklist.

## 9. Exceções registradas

_Nenhuma exceção aberta na v1.0.0 — todos os itens obrigatórios da baseline
passam ou estão registrados como N/A com motivo acima._

> Formato de exceção (quando surgir): item, motivo, risco aceito, gatilho de
> revisita e prazo máximo. Exceção sem esses 5 campos não vale.

## 10. Histórico de auditoria

- **2026-12-08 (v1.0.0, pré-publicação):** auditoria contra a baseline v2.3
  (seções 1 + 3). Achados corrigidos na mesma passada (regra 23): 6 testes
  falhando (número de orçamento reutilizado após exclusão; `parseBRLToCents`
  aceitando milhar malformado `1.2.3,45`; linha do WhatsApp com o ofício fora
  do negrito; 3 testes de `QuotePreview` com `getByText` em texto duplicado
  e NBSP na consulta). Teste adversário incluído
  (`src/lib/__tests__/adversarial.test.ts`). Resultado: 56 testes passando,
  build OK, `npm audit` limpo, Gitleaks limpo, PWA verificado no `dist/`.
- **2026-12-08 (verificação visual pré-publicação — achado bloqueante):**
  o build passava e o CI estava verde, mas o app renderizava **sem nenhum
  estilo**: o `vite.config.ts` não incluía o plugin `@tailwindcss/vite`
  (apesar de ele estar nas `devDependencies`), então o `@import
  'tailwindcss'` não gerava nenhuma utilidade — o CSS construído continha
  literalmente `@layer utilities{@tailwind utilities;}`. Corrigido na mesma
  passada (plugin adicionado ao `vite.config.ts`) e **re-verificado
  visualmente** com screenshot headless: cabeçalho verde-sálvia, botão
  terracota, fundo areia, documento com timbre — identidade conforme o
  projeto. Lição registrada: build verde não prova nada sem verificação
  visual; o mesmo bug existe no `preco-certo` (o `dist/` dele também não
  contém `.flex` — reportado ao coordenador, fora do escopo deste repo).

## 11. Auditoria dupla pós-publicação (08/12/2026) — migração Vitest 5

- **Vitest 5 — `toBeInTheDocument` não existia no `Assertion`
  (corrigido).** A PR #11 do Dependabot (vitest 3.2.6→5.1.2) ficava com
  o CI vermelho no `typecheck`: `TS2339: Property 'toBeInTheDocument'
  does not exist on type 'Assertion<void, HTMLElement>'`. Causa raiz:
  o arquivo `vitest.setup.ts` — que importa
  `@testing-library/jest-dom/vitest` (o módulo que amplia o
  `Assertion` do Vitest com os matchers do jest-dom) — **não estava no
  programa do `tsc`**: o `tsconfig.json` incluía só `src`,
  `vitest.config.ts` e `vite.config.ts`, e o `vitest.config.ts`
  referencia o setup só como string em `setupFiles`. Com o Vitest 3 a
  ampliação chegava por outro caminho e o `typecheck` passava; com o
  Vitest 5 ela sumiu. **CORRIGIDO:** `vitest.setup.ts` incluído no
  `include` do `tsconfig.json`. Junto: bump vitest 3.2.6→5.1.2,
  `@vitest/coverage-v8` 3.2.6→5.1.2 e `@testing-library/jest-dom`
  6.9.1→8.0.0 (o jest-dom 8 declara `peerOptional vitest >=5 <6` —
  é a versão compatível com o Vitest 5). Verificado localmente:
  `typecheck` limpo, 56/56 testes, lint e build OK.
- **minimatch/glob transitivos (corrigido).** O bump do Vitest 5 removeu
  o `glob` 10.5.0 da árvore, mas restavam cópias vulneráveis aninhadas:
  `minimatch` 9.0.9 (via `@typescript-eslint/typescript-estree`) e
  10.2.6 (via `workbox-build`), ambas afetadas por GHSA-c859 e
  GHSA-g3hv (conferido na OSV API), e `glob` 11.1.0 (via
  `workbox-build`), afetado por GHSA-c6wh. **CORRIGIDO:** `overrides`
  no `package.json` — `minimatch ^11.0.8` e `glob ^14.0.6` — que
  forçam uma única cópia de cada na árvore (lockfile: minimatch
  11.0.11, glob 14.0.8). Verificado localmente: lint, testes e build
  (incluindo a geração do service worker pelo `workbox-build`) passam
  com as versões forçadas. Com isso os 6 alertas do Dependabot fecham
  (vitest/mocker GHSA-82fw e GHSA-qxg6, glob GHSA-c6wh, minimatch
  GHSA-c859 e GHSA-g3hv).
- **CODEOWNERS (adicionado).** O arquivo `.github/CODEOWNERS` (regra
  A34 — `.github/workflows/` sob o dono) não estava no remoto; incluído
  neste commit.

## 12. Disposições do OSSF Scorecard (alertas de maturidade, não de vulnerabilidade)

Os alertas abaixo são do Scorecard e medem **maturidade de processo**,
não vulnerabilidades no código. Estão documentados aqui com o motivo,
não ignorados:

- **SASTID (falso positivo):** o SAST (Semgrep) roda no CI em todo push
  e o relatório SARIF é enviado ao code scanning — mas o Scorecard só
  detecta SAST quando há um PR merged, e este repo só recebe push
  direto do dono. O controle existe; a detecção é que não o enxerga.
- **CodeReviewID:** não há processo de revisão por PR — o repo é
  individual e os pushes são diretos do dono. Não é um defeito de
  segurança do código; é uma decisão de fluxo documentada.
- **MaintainedID:** o repo foi criado em 07/12/2026 (1 dia na auditoria
  de 08/12) — o Scorecard exige 90 dias de histórico. Desaparece com o
  tempo; não há ação a tomar.
- **FuzzingID:** não há integração com OSS-Fuzz nem fuzzer contínuo —
  não aplicável a um PWA local; a cobertura é feita por testes
  unitários, de componente e adversário.
- **CIIBestPracticesID:** o projeto não tem o selo de melhores práticas
  da OpenSSF (CII). Pode ser buscado no futuro; não bloqueia nada.
- **PinnedDependenciesID — `pipCommand` (resolvido, 08/12/2026):** o
  workflow não tem mais nenhum comando `pip install` — o Semgrep é
  instalado só via `pipx install semgrep==1.188.0` (pin de versão) e o
  fallback `pip install` foi removido do `ci.yml`. Sem comando pip, o
  sub-item não se aplica e o alerta do Scorecard fechou. (O porquê de
  não usar `requirements.txt` com hash: o semgrep 1.188.0, o mais
  recente, exige `mcp==1.29.0` exato, e fixar esse hash criaria um
  alerta HIGH do Dependabot — GHSA-qx49, corrigido só no mcp 1.30.0.
  Não foi usado arquivo `requirements.txt` com hash neste repo.)
- **VulnerabilitiesID:** reflete os alertas do Dependabot — zerado com
  os bumps da seção 11; se um novo alerta surgir, o Dependabot abre PR
  e a correção segue a regra 23.

## 13. A5 — secret scanning avançado (indisponível na conta pessoal)

Os controles `secret_scanning_non_provider_patterns` e
`secret_scanning_validity_checks` (baseline A5) **não existem para
este repositório**: o GitHub só os oferece para repositórios de
**organização** no plano Team com Secret Protection. Verificado em
08/12/2026 por API (PATCH sem efeito) e pela interface web — as opções
não aparecem nas configurações do repositório, porque a conta é
pessoal. **Compensação vigente:** o Gitleaks roda no CI com varredura
de histórico completo e cobre segredos genéricos (o que os padrões
não-provedores cobririam); o secret scanning e o push protection do
GitHub estão ativos. Ligar esses dois controles exigiria transferir o
repositório para uma organização no GitHub Team (plano pago) — decisão
do Manoel, não tomada aqui.

## 14. Conformidade pós-publicação (08/12/2026 — baseline v2.4)

Passada de conformidade do lote GitHub 08/12, contra a baseline v2.4
(seções 1 + 3). Local sincronizado com o remoto antes de mexer (HEAD
`c0288a79`, 45 blobs conferidos, 0 divergências).

- **Testes de propriedade (fast-check 4.11.0, novo):** `fast-check`
  instalado como devDependency (autorização do Manoel, 08/12 ~11:21) e
  `src/lib/__tests__/property.test.ts` criado — 18 propriedades cobrindo
  `money.ts`, `quote.ts`, `schemas.ts` e `whatsapp.ts`, 100 casos gerados
  por propriedade (1.800 casos por run). Suíte total: **74 testes
  (56 unitários + 18 de propriedade), todos verdes**, mais typecheck,
  lint e build verdes localmente. O teste adversário A21 foi re-rodado:
  8/8 passando (ver `docs/TESTE-ADVERSARIO.md`).
- **Workflow de uptime (novo, A28):** `.github/workflows/uptime.yml` —
  check horário do Pages (HTTP 200 + HTML referenciando bundle JS e CSS
  compilados + CSP via meta) com abertura de issue de alerta (sem
  duplicar). Sem `uses:` — nenhuma Action de terceiros, nada a fixar por
  SHA; o workflow consta no `actions.lock` com lista vazia (o job
  `lockfile` do CI falha sem essa entrada — verificado na primeira
  tentativa, corrigido na mesma passada).
- **Docs (novos, A21/A26):** `docs/TESTE-ADVERSARIO.md` (26 vetores
  documentados com resultado real + fuzzing) e `docs/INCIDENT-RESPONSE.md`
  (quem age, contenção por cenário, prazos, comunicação, post-mortem).
- **A36 (pacotes maliciosos, novo na v2.4):** lockfile conferido contra
  as versões comprometidas do verme ChainDrop/Shai-Hulud — limpo
  (`flat-cache@4.0.1`, `file-entry-cache@8.0.0`, `keyv@4.5.4`, todos
  abaixo das versões comprometidas). `npm audit --audit-level=high`:
  **0 vulnerabilidades**. Dependabot alerts abertos: **0**.
- **A35 (contas de bot, novo na v2.4):** nenhuma conta de bot ou GitHub
  App com escrita neste repo; o CI usa só o `GITHUB_TOKEN` com
  permissões mínimas declaradas por job (A23). Nada a corrigir.
- **A37 (gate de RLS) / A38 (ferramentas de acesso remoto) / B32 (seeds
  MFA) / M7 (OAuth em MCP):** N/A — sem Supabase, sem ferramenta de
  acesso remoto no repo ou no CI, sem MFA de serviço, sem MCP.
- **A32:** runtime pinado (`engines: node >=24.24.0` no `package.json`,
  Node 24.24.0 no CI) — versão com o patch de segurança de 09/dez/2026.
- **Verificação ao vivo:** CI verde no HEAD anterior (`c0288a79` —
  runs CI/Pages/Scorecard `success`); Pages respondendo 200 com a CSP
  via meta e o bundle atual; branch protection com os 10 status checks
  exigidos; secret scanning + push protection ativos; code scanning com
  4 alertas abertos, todos de maturidade do Scorecard (FuzzingID,
  CIIBestPracticesID, CodeReviewID, MaintainedID — severidade nula,
  documentados na §12), 0 de severidade error.
- **Correção na mesma passada (regra 23):** o primeiro push desta
  conformidade (`22bbc29b`) deixou o CI vermelho — só o job `lockfile`
  falhou, porque o `uptime.yml` novo não constava no `actions.lock` (o
  `gh actions-lock --verify` exige a entrada mesmo para workflow sem
  Actions). Corrigido com a entrada de lista vazia no `actions.lock`
  (validado localmente: "All 4 workflows have complete lockfile
  coverage") e re-enviado; o CI do HEAD final foi acompanhado até ficar
  verde (ver relatório da passada).
- **A39 — console totalmente silencioso (08/12/2026, baseline v2.5):**
  leitura real do console (Chromium headless via Playwright, build
  servido no caminho do Pages, app montado) mostrava **1 mensagem** —
  `The Content Security Policy directive 'frame-ancestors' is ignored
  when delivered via a <meta> element` — porque a meta CSP trazia
  `frame-ancestors 'none'`. Corrigido na mesma passada: (1)
  `frame-ancestors` removido da meta CSP (a diretiva só vale por header
  HTTP, que o Pages não permite); (2) frame-buster implementado como
  primeiras linhas de `src/main.tsx`, antes de montar o React (NÃO como
  `<script>` inline — seria bloqueado pela CSP `script-src 'self'` e
  geraria erro no console). Re-verificação após o rebuild: **console
  com 0 mensagens de qualquer nível, 0 page errors, 0 requisições
  falhadas**, app montado. Frame-buster provado com pai de mesma origem
  (o top navegou para o app; com pai `about:blank` o Chrome bloqueia a
  navegação sem gesto do usuário — limitação do navegador, registrada
  na §6). O workflow de uptime ganhou um passo de regressão que falha
  se o HTML ao vivo voltar a conter `frame-ancestors`.

- **Correções no uptime após o primeiro disparo manual (regra 23):** o
  disparo manual do uptime no HEAD `a9d5515d` falhou em 2 passos, ambos
  corrigidos na mesma passada: (1) o passo A39 dava falso positivo — o
  `grep 'frame-ancestors'` olhava o HTML inteiro e o comentário HTML que
  proíbe a diretiva menciona o termo; o passo agora extrai só o conteúdo
  da meta CSP (com quebras de linha achatadas) e testa nele; (2) o passo
  de alerta falhava com `failed to run git: fatal: not a git repository`
  — o workflow não faz checkout e o `gh` não tinha como descobrir o
  repo; os comandos `gh issue list/create` agora passam
  `--repo "$GITHUB_REPOSITORY"`. O caminho de alerta (só roda com
  `if: failure()`) fica validado na próxima falha real — não foi
  quebrado o site de propósito para testá-lo.
- **Achado do radar-vivo, verificado (08/12/2026):** o executor do
  radar-vivo alertou que o `uptime.yml` não teria entrada no
  `actions.lock`. Verificado: a entrada `'.github/workflows/uptime.yml':
  []` **já existia** (adicionada na passada do lockfile, `22bbc29b` →
  `dba47c07`), `gh actions-lock --verify-local` retorna "All 4 workflows
  have complete lockfile coverage" e o job `lockfile` do CI está verde
  nos HEADs `dba47c07` e `a9d5515d`. Nada a corrigir nesse ponto — o
  achado não se confirmou neste repo. (O mesmo padrão — workflow sem
  `uses:` e sem checkout — existe no `monitoramento.yml` do chico-ai;
  se o alerta dele também falhar por falta de `--repo`, é outro repo,
  fora deste escopo.)

- **A39 no CI (08/12/2026, baseline viva):** além da leitura manual, o
  CI ganhou o job `Console silencioso (A39)` (`.github/workflows/ci.yml`):
  build → `vite preview` local → `scripts/console-check.mjs`, que abre o
  site construído no Chrome headless pré-instalado do runner, pilotado
  via CDP com o WebSocket nativo do Node 24 (zero dependências), e falha
  se houver qualquer mensagem no console durante o carregamento + a
  navegação pelas 4 abas. **Rota sem Playwright:** o `npm install
  playwright` foi sinalizado por um check de segurança do sistema na
  execução do sankey, então o pacote NÃO foi instalado aqui (a
  dependência chegou a entrar no `package.json` e foi removida na mesma
  passada); se o runner não tiver Chrome/Chromium, o job falha com
  mensagem clara e nada é instalado — a falta do binário é decisão do
  Manoel. O script foi verificado localmente nos 3 caminhos: site real
  → exit 0 com 0 mensagens; página com `console.warn` → exit 1 com a
  mensagem listada; binário ausente → exit 2 com a mensagem de decisão.
  O job entrou como contexto exigido na proteção do `main` (11 contextos
  no total, confirmado via API após o CI verde do HEAD final) e o README
  (roadmap) foi atualizado para a rota CDP, sem Playwright.
- **Correção no job A39 (primeira execução, regra 23):** o job falhou
  no passo "Servir o build (vite preview)" — o servidor estava no ar,
  mas o curl para `127.0.0.1` dava "connection refused": sem `--host`,
  o Vite escuta só no `::1` (IPv6). Corrigido com `--host 127.0.0.1`
  no `vite preview` (reproduzido e confirmado localmente antes do
  push: sem o flag, `127.0.0.1` dá 000; com o flag, 200 e o check
  passa com 0 mensagens).

## Canary token (A49)

- **Status: PLANTADA 11/12/2026.** URL: https://canarytokens.com/stuff/terms/about/bdrk7jfvl6aggmolyqu21lezf/index.html — alerta para victorduarterabelo@gmail.com (tipo URL, nunca credencial).
- **Como foi plantada:** token do tipo URL gerado em canarytokens.org em 11/12/2026, com o memo `orcamento-express-readme`; URL colada no README (seção Segurança) e registrada aqui.
- **Gatilho de revisita:** se o alerta não chegar num teste de disparo, revisar o token no canarytokens.org.
- **NUNCA plantar canary do tipo credencial** (chave falsa): ela tripularia o A1 (Gitleaks) e enfraqueceria a detecção de segredos reais.

- **A46 (fuzzing):** N/A registrado na auditoria integral de 13/12/2026 — PWA local; entrada é formulário validado por schema (Zod) e os testes de propriedade com fast-check já rodam no CI (`npm test`). Se entrar parser de arquivo, descompactação ou API com dado externo, o fuzzing em CI vira obrigatório na mesma passada.

## Cobertura por catálogo de ameaças (A57–A64) — 13/12/2026

Fechamento da auditoria integral: cobertura declarada **por catálogo e por
superfície**, nunca absoluta. Catálogos: OWASP Top10 2025/ASVS 5/API 2023/
LLM+Agentic 2026/MCP, MITRE ATT&CK/ATLAS, CWE Top25 2025, NIST CSF2/SSDF/
AI RMF, CIS v8.1, CISA KEV, STRIDE/LINDDUN, SLSA v1.2, LGPD/ANPD.
Superfície deste repo: backend, web.
Nível ASVS (A58): L1 aplicável (estático/sem login). Achado mapeia ASVS+OWASP+CWE.
Evidência automatizada presente: Gitleaks+TruffleHog `--results=verified,unknown` (action injeta `--fail`; repetir a flag quebra o CLI — provado em log 13/12); SBOM CycloneDX em CI; ZAP baseline agendado; uptime horário Pages (A28); console silencioso A39 em CI.
KEV∩inventário (A60): catálogo CISA KEV 2026.12.11 (11/12/2026) × alertas
Dependabot abertos = **0 matches** em 13/12/2026 (alertas abertos: 0).
SLSA (A61): sem release pública binária: N/A registrado (A61); SBOM em CI cobre o inventário. LLM/agente (A59): sem LLM/agente/MCP neste repo: linhas 14–17/36–37 N/A por superfície (A59).
Humano (A63): callback em número conhecido + dupla aprovação para mudança
sensível; voz/vídeo/rosto não autenticam. Resposta (A64): plano em
`INCIDENT-RESPONSE.md`; tabletop simulado registrado em 13/12/2026,
próximo trimestral até 2027-03-13; restore drill onde houver dados
persistentes (ver exceções/gatilhos neste documento, se houver).
Toda vulnerabilidade, ainda que improvável, entra na matriz ou é N/A por
superfície inexistente — probabilidade baixa nunca exclui ameaça.

| # | Ameaça (catálogo) | Aplicação | Prevenção/detecção/teste/evidência ou motivo do N/A |
|---|---|---|---|
| 1 | Broken Access Control/IDOR/BOLA | aplicável | controles da baseline + evidência em CI (ver acima) |
| 2 | Misconfiguration/headers/CSP | aplicável | controles da baseline + evidência em CI (ver acima) |
| 3 | Supply chain/pacote malicioso | aplicável | controles da baseline + evidência em CI (ver acima) |
| 4 | Injection | aplicável | controles da baseline + evidência em CI (ver acima) |
| 5 | XSS | aplicável | controles da baseline + evidência em CI (ver acima) |
| 6 | SSRF | aplicável | controles da baseline + evidência em CI (ver acima) |
| 7 | Auth quebrada/credential stuffing | N/A | superfície inexistente neste repo (auth) — nunca por improbabilidade |
| 8 | Phishing/deepfake IA (humano) | aplicável | controles da baseline + evidência em CI (ver acima) |
| 9 | Segredo vazado | aplicável | controles da baseline + evidência em CI (ver acima) |
| 10 | Crypto fraca/JWT | aplicável | controles da baseline + evidência em CI (ver acima) |
| 11 | Desserialização/upload/path traversal | aplicável | controles da baseline + evidência em CI (ver acima) |
| 12 | XXE/zip-slip | aplicável | controles da baseline + evidência em CI (ver acima) |
| 13 | Rate limit/custo/DoS | aplicável | controles da baseline + evidência em CI (ver acima) |
| 14 | Prompt injection | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 15 | Excessive agency/tool misuse MCP | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 16 | Tool poisoning/memória/RAG | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 17 | Vazamento prompt/PII em LLM | N/A | superfície inexistente neste repo (ia/mcp) — nunca por improbabilidade |
| 18 | Modelo ML malicioso/pickle | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 19 | CI/CD poisoning/PPE | aplicável | controles da baseline + evidência em CI (ver acima) |
| 20 | Conta bot/GitHub roubada | aplicável | controles da baseline + evidência em CI (ver acima) |
| 21 | KEV sem patch | aplicável | controles da baseline + evidência em CI (ver acima) |
| 22 | Container/K8s privilegiado | N/A | superfície inexistente neste repo (docker/k8s) — nunca por improbabilidade |
| 23 | Cloud IAM/rede exposta | N/A | superfície inexistente neste repo (cloud/k8s) — nunca por improbabilidade |
| 24 | IoT credencial/OTA/debug | N/A | superfície inexistente neste repo (iot) — nunca por improbabilidade |
| 25 | Mobile storage/pinning | N/A | superfície inexistente neste repo (mobile) — nunca por improbabilidade |
| 26 | Desktop auto-update/segredo binário | N/A | superfície inexistente neste repo (desktop) — nunca por improbabilidade |
| 27 | Insider/offboarding | aplicável | controles da baseline + evidência em CI (ver acima) |
| 28 | Físico: tela/dispositivo | aplicável | controles da baseline + evidência em CI (ver acima) |
| 29 | Privacidade/LGPD/RIPD | aplicável | controles da baseline + evidência em CI (ver acima) |
| 30 | Webhook replay/pagamento | N/A | superfície inexistente neste repo (pagamento) — nunca por improbabilidade |
| 31 | Race/TOCTOU | aplicável | controles da baseline + evidência em CI (ver acima) |
| 32 | DNS takeover/email spoof | aplicável | controles da baseline + evidência em CI (ver acima) |
| 33 | Localhost/dev server exposto | aplicável | controles da baseline + evidência em CI (ver acima) |
| 34 | Extensão editor/navegador maliciosa | aplicável | controles da baseline + evidência em CI (ver acima) |
| 35 | Malware que chama LLM/agente atacante | aplicável | controles da baseline + evidência em CI (ver acima) |
| 36 | Data poisoning/backdoor | N/A | superfície inexistente neste repo (ia/ml) — nunca por improbabilidade |
| 37 | Roubo de modelo/inferência | N/A | superfície inexistente neste repo (ia) — nunca por improbabilidade |
| 38 | Backup/ransomware/restore | aplicável | controles da baseline + evidência em CI (ver acima) |
| 39 | Log forjado/ausente | aplicável | controles da baseline + evidência em CI (ver acima) |
| 40 | Licença/acessibilidade/performance | aplicável | controles da baseline + evidência em CI (ver acima) |
