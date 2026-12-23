# Runbook de operação: Orçamento Express

Procedimento derivado do README, dos workflows em `.github/workflows/`
e de `docs/SLO.md` e `docs/ROLLBACK.md` deste repositório. Nada aqui
foi inventado: sem endpoint, contato ou etapa que o repositório não
tenha. O canário de segurança do repositório nunca é acessado nem
citado por endereço neste roteiro.

## Escopo

Orçamento profissional em PDF em minutos no celular, para quem vive
do ofício: catálogo de serviços, orçamento com itens, desconto e
validade, pré-visualização igual ao documento, PDF pela impressão do
navegador e texto pronto para WhatsApp pelo link oficial. PWA
instalável e offline, com dados só no aparelho em IndexedDB.

## Subida local

```bash
npm install
npm run dev
npm test
npm run build
```

O `npm run dev` abre em http://localhost:5173, como mostra o README.

## Publicação

Push na branch principal dispara `ci.yml`, `canary-trava.yml`,
`fuzz.yml`, `mutacao.yml`, `pre-commit.yml`, `scorecard.yml`,
`secret-scan.yml`, `socket.yml`, `uptime.yml` e `zap.yml`. O workflow
`pages.yml` publica o app em
https://manoelvictord.github.io/orcamento-express/ e `release.yml`
cuida das releases.

## Saúde e verificação

O `docs/SLO.md` pede demonstração e serviço disponíveis e íntegros,
com orçamento de erro mensal de 1% das verificações de uptime.
Confira `uptime.yml`, o app abrindo com console limpo, o total do
exemplo do README conferindo ao centavo e o uso offline depois de
instalado.

## Incidente

- Total divergente: reproduza com o exemplo verificado do README e
  corrija o cálculo, nunca o texto do documento isolado.
- Dado sumido: os dados vivem no IndexedDB do aparelho; oriente
  conferir o mesmo navegador e aparelho antes de declarar perda.
- Registre o observado, o commit em produção e o horário antes de
  corrigir. Correção entra pelo fluxo normal, com CI verde, nunca por
  edição direta no artefato publicado.
- Vulnerabilidade ou segredo exposto nunca vai para issue pública:
  siga o canal privado de `SECURITY.md`.
- Roteiro geral em `docs/INCIDENT-RESPONSE.md`.

## Rollback

- Identifique a última release ou tag boa em GitHub Releases.
- Restaure o artefato dela com redeploy do commit da tag no Pages,
  sem tocar os dados do aparelho do usuário.
- Verifique depois: app abrindo, console limpo e suíte verde no
  commit restaurado.
- Registre causa e correção no `CHANGELOG.md` antes de nova release.
- Exercite este roteiro a cada release maior, como pede
  `docs/ROLLBACK.md`.

## Contatos e papéis

- Mantenedor: conta `ManoelVictorD` no GitHub, dona do repositório.
- Dúvida de uso e bug: templates de issue do repositório, sem dado
  pessoal nem segredo, conforme `SUPPORT.md`.
- Segurança: somente o relato privado descrito em `SECURITY.md`.
- Não há plantão, telefone nem e-mail de suporte publicados neste
  repositório; não prometa prazo fora de `SUPPORT.md` e `docs/SLO.md`.
