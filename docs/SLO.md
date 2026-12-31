# SLO e recuperação — Orçamento Express

- **Objetivo:** demonstração/serviço disponível e íntegro; orçamento
  de erro mensal de 1% das verificações de uptime (quando há uptime).
- **Detecção:** workflow de uptime/console do CI; falha abre alerta e
  só fecha com recuperação verificada, nunca por silêncio.
- **Recuperação:** rollback pela release anterior (docs/ROLLBACK.md);
  dado local do usuário não é tocado pela recuperação.
- **Revisão:** SLO e orçamento revistos a cada rotação de especialistas.

## Alerta de queima em múltiplas janelas (A196, ESP-10)

Serviço medido: o gerador de orçamento publicado no GitHub Pages. Sonda: verificação horária de uptime da página publicada. Orçamento de erro da
janela de 30 dias: 1% das verificações. Taxa de queima é a razão entre a
taxa de erro observada na janela e a taxa admitida pelo orçamento;
queima 1 consome o orçamento exatamente no ritmo da janela.

| Severidade | Janela longa | Janela curta | Limiar nas duas | Ação |
| --- | --- | --- | --- | --- |
| Chamado imediato | 1 h | 5 min | queima acima de 14,4 | tratar como incidente em curso e abrir o procedimento de resposta |
| Chamado imediato | 6 h | 30 min | queima acima de 6 | incidente, com congelamento de mudança nova até estabilizar |
| Tarefa priorizada | 24 h | 2 h | queima acima de 3 | correção na frente da fila, sem chamado fora de hora |
| Tarefa de revisão | 72 h | 6 h | queima acima de 1 | revisar causa e orçamento antes de gastar o restante |

A janela curta é um doze avos da longa e precisa confirmar a longa:
alerta só dispara com as duas acima do limiar, para uma falha já
recuperada não acordar ninguém e uma falha nova não esperar a
janela longa fechar. Orçamento fora do ar em horário comercial custa cliente de quem vive do ofício, então a janela curta confirmando falha repetida sobe a severidade sem esperar o mês fechar. A cada disparo registram-se precisão
(alerta verdadeiro ou falso), cobertura (incidente detectado ou
perdido), tempo até detectar e tempo até rearmar depois da
recuperação; limiar sem essas quatro medidas revisadas na rotação
de especialistas é considerado não calibrado. Fonte do método:
Google SRE Workbook, capítulo 5, Alerting on SLOs.

## Quando chamar uma pessoa (ESP-20, 2026-12-31)

Chamado somente com a pagina publicada fora do ar ou gerando PDF
com total errado, havendo acao imediata ao alcance (republicar,
reverter, corrigir a conta) e profissional dependendo da ferramenta
para fechar servico. Erro isolado de sonda abre tarefa priorizada:
acordar alguem sem acao possivel so gasta a atencao que o defeito
de total, esse sim capaz de custar um trabalho, vai precisar.
