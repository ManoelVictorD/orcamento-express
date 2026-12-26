# Produto — Orçamento Express

Orçamento profissional em PDF para prestadores de serviço — catálogo, desconto, validade, WhatsApp, histórico, offline, em pt-BR. PWA.

## Persona
Quem sente a dor que este projeto resolve, no contexto de uso real
descrito no README. Sem persona inventada além do uso documentado.

## Métrica de sucesso
A tarefa principal conclui sem erro e sem vazamento: suíte verde,
console limpo, demonstração abrindo e fluxo principal executável de
ponta a ponta por um usuário novo seguindo o "Como usar".

## Critérios de aceite
- Fluxo principal funciona como documentado, com estados de erro claros.
- Nenhum dado sai do dispositivo/serviço sem necessidade declarada
  (ver PRIVACY.md quando aplicável).
- Acessível por teclado, com foco visível e movimento reduzido.
- Regressão coberta por teste automatizado no CI.

## ESP-01 Produto: práticas vigentes (passada de 26/12/2026)

Registro de produto sem número inventado: hipótese aparece como hipótese, sem amostra, usuário ou métrica afirmada. Medição é local quando existir, sem telemetria de terceiros afirmada.

### Feature toggles com ciclo de vida

Fonte: Hodgson e Fowler, Feature Toggles. Todo toggle admitido tem tipo, dono, prazo ou condição de remoção e teste nos dois estados; experimento só liga com hipótese e métrica de guarda registradas antes.

| Toggle | Tipo | Dono | Remoção | Teste nos dois estados |
|---|---|---|---|---|
| envio por WhatsApp com telefone ou seletor de contatos | liberação | mantenedor | remover um caminho se o link oficial mudar com alternativa provada | com telefone abre a conversa e sem telefone abre o seletor |
| PWA instalável e offline-first | ops | mantenedor | sem remoção, é o uso na obra revisado a cada mudança de cache | sem internet o orçamento monta, salva e imprime |

### Árvore de oportunidade e solução (OST)

North Star (definição registrada, sem telemetria afirmada): orçamentos profissionais gerados e enviados em PDF ou WhatsApp a partir do catálogo do prestador, offline e sem conta. Definição registrada sem telemetria coletada hoje; medição local, sem inventar dado.

Oportunidades a partir da dor real:
- orçamento à mão no WhatsApp é lento e sujeito a erro de conta
- texto sem padrão passa imagem de amador
- número reutilizado confunde cliente e prestador
- obra sem internet trava ferramenta que exige conta e nuvem

Soluções comparadas:

| Solução | Decisão | Motivo |
|---|---|---|
| catálogo, orçamento com total ao vivo, PDF e WhatsApp offline | adotada | documento profissional em minutos, no celular |
| planilha de orçamento no computador | descartada | não acompanha o prestador na obra |
| sistema com conta e mensalidade | descartada | barreira para quem vive do ofício |

Hipótese e teste de suposição com limiar antes de construir: catálogo pronto e total ao vivo fazem o prestador enviar orçamento profissional sem somar na cabeça. Teste: montar orçamento de exemplo com desconto; limiar hipotético de conferir o total sem calculadora externa. Sem amostra coletada.

### Kano (hipótese, sem amostra)

Classificação hipotética com 2 itens por classe nas classes obrigatória, desempenho, atrativa, indiferente e reversa, sem questionário aplicado e sem coeficiente inventado. Regra de decisão: obrigatória incompleta reprova lançamento; indiferente e reversa só permanecem ou são recusadas com a justificativa registrada.

| Funcionalidade | Classe Kano | Justificativa |
|---|---|---|
| total ao vivo antes de salvar, com desconto aplicado | obrigatória | erro de conta é a dor central |
| número sequencial por ano nunca reutilizado | obrigatória | reutilizar número confunde as partes |
| catálogo de serviços com preço e unidade | desempenho | quanto mais pronto o catálogo, mais rápido orçar |
| prévia idêntica ao PDF e ao texto do WhatsApp | desempenho | o que vê é o que o cliente recebe |
| histórico com busca e status | atrativa | reabrir orçamento antigo sem caçar conversa |
| perfil do prestador pré-preenchido | atrativa | assinatura e contato sem redigitar |
| tema visual do documento além do timbre | indiferente | não decide o fechamento; justificativa registrada |
| estatística decorativa de orçamentos | indiferente | ajuda pouco; mantida só com custo baixo |
| enviar sem o prestador tocar e conferir | reversa | tiraria o controle do envio; recusado |
| exigir conta e nuvem para orçar | reversa | trava na obra sem internet; recusado |

### CD3: custo de atraso dividido pela duração

Custo de atraso por semana em ordem de grandeza declarada como estimativa de produto, unidade relativa de 1 a 10, sem dado financeiro medido. Duração até resultado utilizável em semanas. Fila ordenada da maior para a menor razão; dependência obrigatória e item de data fixa não são substituídos pela razão.

| Item candidato | Custo de atraso por semana (estimativa) | Duração até utilizável (semanas) | CD3 |
|---|---:|---:|---:|
| guia de primeiro orçamento com o exemplo conferido à mão | 8 | 1 | 8,00 |
| duplicar orçamento com novo número e validade | 7 | 1 | 7,00 |
| lembrete local de validade vencendo | 6 | 2 | 3,00 |
| catálogo importável de lista simples do prestador | 5 | 2 | 2,50 |
| resumo de aprovados e recusados no histórico | 4 | 2 | 2,00 |

### Pré-mortem

Premissa: daqui a um ano o produto fracassou de forma espetacular e pública. Causas plausíveis específicas, cada uma convertida em mitigação, sinal de alerta precoce ou decisão registrada, com dono:

- Causa: total com desconto diverge do combinado. Resposta: mitigação: exemplo conferido à mão como dado de teste; dono: mantenedor.
- Causa: número é reutilizado após exclusão. Resposta: sinal precoce: teste de sequência com exclusão; decisão: sequência nunca volta; dono: mantenedor.
- Causa: dados do aparelho se perdem com o celular. Resposta: mitigação: limite dito do armazenamento local e documento enviado como cópia; dono: mantenedor.
- Causa: PDF sai diferente da prévia. Resposta: mitigação: prévia é o próprio documento impresso, conferido em teste visual; dono: mantenedor.
- Causa: WhatsApp abre com texto cortado ou errado. Resposta: sinal precoce: texto conferível antes de tocar; decisão: nada envia sem o toque; dono: mantenedor.

### Mapeamento de suposições

Cada crença classificada em desejabilidade, viabilidade ou factibilidade e posicionada por importância e evidência observável. O quadrante importante e sem evidência é testado primeiro; opinião sem observação conta como ausência de evidência.

| Suposição | Tipo | Importância | Evidência | Teste do quadrante importante sem evidência | Decisão registrada |
|---|---|---|---|---|---|
| prestador prefere orçar no celular a montar texto no WhatsApp | desejabilidade | alta | baixa | montar orçamento de exemplo no celular | perseverar se concluir sem voltar ao texto solto |
| catálogo de exemplo ajuda a começar sem travar | desejabilidade | alta | baixa | primeiro orçamento partindo dos exemplos sintéticos | perseverar; trocar exemplo se confundir preço real |
| PDF pela impressão do navegador basta como documento | viabilidade | média | média | gerar o PDF do exemplo e conferir o A4 | perseverar; ajustar impressão se cortar |
| offline-first sustenta o uso na obra | viabilidade | alta | média | orçar sem internet após instalar | perseverar; corrigir cache se falhar |
| validade declarada reduz orçamento esquecido | desejabilidade | média | baixa | observar o uso da validade no exemplo | perseverar; lembrar localmente se esquecer |
| manutenção do PWA cabe sem servidor | factibilidade | média | média | publicar correção e medir o ciclo | perseverar se o ciclo for curto |

### Mapa de impacto

Objetivo mensurável no centro, atores que podem ajudar ou bloquear, impacto como mudança de comportamento observável, entregável ligado a impacto nomeado e suposição testável, sem entrega órfã. Fonte: Gojko Adzic, Impact Mapping. Replanejamento registrado quando o impacto for atingido ou a entrega não mover o comportamento.

Objetivo: orçamentos profissionais gerados e enviados em PDF ou WhatsApp a partir do catálogo do prestador, offline e sem conta.

| Ator | Impacto (comportamento observável) | Entregável | Suposição testável |
|---|---|---|---|
| prestador de serviço | envia orçamento profissional sem somar na cabeça | catálogo com total ao vivo | o total confere sem calculadora |
| cliente do prestador | recebe documento com número, validade e assinatura | prévia idêntica ao enviado | documento claro gera confiança |
| prestador na obra | orça sem internet e sem conta | PWA offline-first | o aparelho basta para orçar |
| mantenedor | corrige conta sempre com exemplo conferido | exemplo verificado à mão em teste | o exemplo trava a regressão |
