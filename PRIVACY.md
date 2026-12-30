# Privacidade — Orçamento Express

- **Telemetria de terceiros: nenhuma.** Sem analytics, pixel ou fonte
  externa rastreável na demonstração.
- **Dado local fica local.** O que a interface guarda no navegador
  (localStorage/IndexedDB, quando usa) serve só ao funcionamento no
  próprio dispositivo, com expiração e caminho de apagar/exportar na
  própria interface quando há dado do usuário.
- **Minimização:** só o campo necessário à tarefa; nada de CPF, senha
  ou dado sensível em log, URL ou armazenamento em claro.
- **Base legal e finalidade:** execução da tarefa pedida pelo usuário;
  nenhum compartilhamento com terceiros além do serviço que o próprio
  usuário configurar explicitamente.
- **Direitos:** apagar os dados locais do navegador encerra o
  tratamento local; dúvidas pelo canal do SECURITY.md.

## Sigilo depois do término do tratamento (A196, ESP-13)

Dado pessoal em jogo neste produto: nome e contato do cliente final, itens e valores do orçamento guardados no aparelho de quem orça. Quem pode tocar nesse
dado: quem orça e quem mantém o produto, que não recebe os orçamentos. A obrigação de sigilo do artigo 47 da LGPD vale
durante o tratamento e continua depois dele, para controlador,
operador e qualquer pessoa interveniente, inclusive quem só ajudou
numa manutenção pontual.

Quando o tratamento termina (o orçamento é apagado do histórico local ou a relação com o cliente final termina), o acesso de quem saiu da
função ou do contrato é encerrado no mesmo ato, sem período de
graça. PDF enviado ao cliente final é cópia fora do aparelho: quem orça registra para quem mandou e, encerrada a finalidade, pede o descarte ou guarda só a via exigida por obrigação fiscal nomeada. Cópia que precise continuar guardada por obrigação
legal ou exercício de direito fica só para essa finalidade, sob as
mesmas medidas de segurança, com prazo e responsável nomeados, e
nunca volta a alimentar uso novo. Quem descobre cópia esquecida
trata como incidente pelo canal do SECURITY.md, apaga ou recolhe
com registro e confirma o recolhimento antes de encerrar o caso.
