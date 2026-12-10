# Plano — Atena Ads

## A ideia em uma frase
A agência conecta o Meta (depois Google e TikTok) de todos os clientes num lugar só, vê quem está bem e quem está queimando
dinheiro num painel bonito, e a Atena **sugere (e, se deixar, executa)** os cortes, manda o relatório pro cliente no WhatsApp e cria os criativos.

## Para quem
- **Agência** (dono, gestores de tráfego, atendimento) — paga por cliente/conta conectada.
- **Gestor de tráfego autônomo** — mesmo produto, plano menor.
- **Cliente final da agência** — portal só-leitura (fase 3).

## O que faz (por prioridade)
1. **Central (visão da agência)**: todos os clientes num quadro com farol (verde/amarelo/vermelho), gasto do mês × verba, resultado, custo por resultado × meta, tendência e alertas. Um clique abre o cliente.
2. **Painel do cliente**: gráfico de gasto × resultado por dia, funil (impressões → cliques → conversas/leads → vendas), campanhas → conjuntos → anúncios com miniatura do criativo, comparativo com o período anterior.
3. **Economia (regras automáticas)**: CPA acima da meta, gasto sem resultado, fadiga (frequência), CTR baixo, escalar quem performa, ritmo da verba. Sempre **sugestão primeiro** (dry-run) → botão "Aplicar" → depois "piloto automático" por cliente, com histórico de tudo que foi feito e botão de desfazer. Mostra "R$ economizados no mês".
4. **Alertas de anomalia**: gasto disparou, conta parou de gastar (cartão/reprovação), CPA dobrou, anúncio reprovado, saldo/limite de gasto acabando. Push + WhatsApp pro gestor.
5. **Relatório automático pro cliente**: semanal/mensal no WhatsApp (texto curto escrito pela Claude + imagem do resumo), pelo número da agência (Atendimento da Atena).
6. **Saúde do rastreamento**: pixel/CAPI recebendo eventos, eventos com parâmetro faltando (`/{pixel}/stats`, `/{pixel}/da_checks`).
7. **Criativos com IA**: Estúdio da Atena (Gemini imagem/vídeo, Claude textos) gerando variações a partir do anúncio campeão; ver qual criativo cansou e pedir outro.
8. **Mais plataformas**: Google Ads, TikTok Ads (fase 2–3).

## Fases
| Fase | Prazo | Entrega |
|---|---|---|
| 0. Desenho | até 16/12/2026 | docs (este), modelo de dados, mapa de telas, regras puras com testes, tela da Central rodando com dados simulados |
| 1. Leitura Meta | 2–3 semanas | conectar Meta (token de teste do Lincoln → depois Login para Empresas), ler contas/campanhas/insights de LB, Clínica Luz e Topetes; cache diário no Firestore; Central e painel com dado real; alertas |
| 2. Ação + relatório | +2 semanas | aplicar sugestões (pausar/orçamento) com dry-run e histórico; relatório no WhatsApp; pixel |
| 3. Agência completa | +3 semanas | equipe por cliente, portal do cliente, criativos com IA ligados ao anúncio, plano/cobrança por conta |
| 4. Google e TikTok | depois | conectores novos usando o mesmo modelo `Metricas` |

## Dificuldades (confirmadas na doc oficial em 09/12/2026 — detalhes em apis.md)
1. **Análise do App nova na Meta.** O app da Atena (1213302414595731) hoje é de WhatsApp. Precisa adicionar o caso de uso **"Create & manage ads with Marketing API"** (pede `ads_management`, `ads_read`, `business_management`, `pages_read_engagement`, `pages_show_list`) e mandar **App Review com vídeo** pedindo **Acesso Avançado** pra atender empresas que não são do portfólio da Atena. Portfólio já verificado (ajuda). Não misturar com a análise de WhatsApp que está em andamento.
2. **Limite de chamadas.** O nível inicial ("Limited", antigo Standard) é de desenvolvimento: ~300 pontos/h de gestão e ~600/h de insights por conta + bônus por anúncio ativo. O nível **Full** exige **500+ chamadas em 15 dias com menos de 15% de erro**. Por isso: cache no Firestore, leitura 1–4x por dia, relatórios assíncronos. Orçamento de conjunto só pode mudar **4x por hora** — o piloto automático respeita isso.
3. **"Conectar pelo ID do portfólio".** O pedido de acesso de agência por API (`POST /{business}/client_ad_accounts`) está **restrito: só apps que já usavam nos últimos 30 dias**. Então o caminho é:
   - **A (recomendado):** a agência clica "Conectar com a Meta" (Login do Facebook para Empresas, token de usuário do sistema que não expira) e escolhe as contas que ela já acessa no BM dela — cliente compartilhou com a agência, pronto.
   - **B:** o cliente final clica no link de conexão da agência e autoriza as contas dele direto.
   - O **ID do portfólio/conta** vira campo pra organizar e conferir (e pra o passo-a-passo de "compartilhe a conta com o BM da agência"), não um atalho mágico.
4. **Google Ads.** Mudou em 09/09/2026: o *developer token* foi descontinuado; o acesso agora é por **projeto do Google Cloud** com nível Explorer (leitura em produção, 2.880 operações/dia, aprovação quase automática) → Basic (verificação de marca) → Standard (auditoria ~10 dias úteis). O escopo `adwords` provavelmente exige verificação do app OAuth no Google (vídeo + domínio verificado). Agência precisa de MCC.
5. **TikTok.** Cadastro de desenvolvedor com e-mail do domínio (solutionatena@gmail.com não serve → criar contato@atenasolution.com.br), ~3 dias úteis + app 2–3 dias.
6. **Advantage+ legado.** Campanhas ASC/AAC antigas não podem mais ser editadas por API (v26) — só leitura.
7. **Meta da LB.** Os 3 clientes de teste estão no portfólio da LB. Ler pela Atena é leitura de dado da LB → **só com OK do Lincoln** e sem escrita até ele liberar (regra da conta restrita em 14/10/2026: nada de rajada).

## Decisões tomadas (podem mudar com o OK do Lincoln)
- Fica **dentro da Atena** como aba "Tráfego" (reaproveita login, equipe, WhatsApp, Estúdio, cobrança). Marca comercial pode ser "Atena Ads".
- Toda escrita em conta de anúncio: dry-run por padrão + confirmação + registro em `trafegoAcoes`.
- Leitura agendada (cron) e guardada; a tela lê do Firestore, nunca chama a Meta a cada clique.
