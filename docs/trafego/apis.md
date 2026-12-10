# APIs — status e o que falta

Doc oficial conferida em **09/12/2026**. Tudo que ainda não foi chamado ao vivo está marcado **CONFIRMAR AO VIVO**.

| API | Pra quê | Status | O que falta |
|---|---|---|---|
| **Meta Marketing API — Insights** | gasto, alcance, cliques, conversões por dia/campanha/anúncio | código escrito (`lib/integracoes/meta-ads.ts`), simulado | caso de uso no app + token de teste do Lincoln → 1ª leitura (com OK) |
| Meta — contas e estrutura | `/me/adaccounts`, campanhas/conjuntos/anúncios, criativos | código escrito, simulado | idem |
| Meta — escrita (pausar, orçamento) | aplicar sugestões | só desenho | Acesso Avançado de `ads_management`, OK do Lincoln por conta |
| Meta — Business Manager | listar portfólios, contas de cliente (`/{business}/client_ad_accounts`) | só leitura no desenho | `business_management` |
| Meta — Pixel/CAPI | `/{pixel}/stats`, `/{pixel}/da_checks` | só desenho | permissão exigida não está escrita na doc → testar |
| Meta — Login para Empresas | conectar a agência/cliente sem colar token | já usado no WhatsApp (config própria) | nova configuração com permissões de anúncio |
| Google Ads API (REST v26) | métricas Google | não começado | projeto Google Cloud com nível Explorer, OAuth `adwords`, MCC da agência |
| TikTok Marketing API v1.3 | métricas TikTok | não começado | cadastro de desenvolvedor (e-mail do domínio), app aprovado |
| WhatsApp (já na Atena) | relatório pro cliente, alertas | pronto no Atendimento | modelo de mensagem "relatório" aprovado |
| Claude / Gemini (já na Atena) | texto do relatório, análise, criativos | pronto | — |

## Meta Marketing API (detalhes)
- **Versão:** v27.0 (04/11/2026). A Atena usa `META_ADS_GRAPH_VERSAO` (padrão v27.0). https://developers.facebook.com/docs/graph-api/changelog
- **Caso de uso:** "Create & manage ads with Marketing API" → obrigatórios: Ads Management Standard Access (hoje "Marketing API Access Tier"), `ads_management`, `ads_read`, `business_management`, `pages_read_engagement`, `pages_show_list`, `public_profile`. https://developers.facebook.com/documentation/development/create-an-app/marketing-api-use-cases.md
  - Se o painel não deixar somar ao app de WhatsApp (doc não diz), criar um 2º app "Atena Ads" no mesmo portfólio verificado.
- **Permissões:** `ads_read` = Insights; `ads_management` = ler e mexer; `business_management` = BM. `read_insights` NÃO é de anúncio. https://developers.facebook.com/docs/permissions
- **Atender empresas que não são da Atena:** Acesso Avançado por App Review (screencast mostrando os dados de anúncio no app + exemplos de uso) e verificação da empresa (já feita). https://developers.facebook.com/docs/marketing-api/overview/authorization
- **Nível de acesso (tier):** Limited (padrão, dev) → **Full** com ≥ 500 chamadas em 15 dias e < 15% de erro nas últimas 500 (pede pelo "+Upgrade").
- **Limites por conta/hora (BUC):** gestão = (300 Limited | 100.000 Full) + 40 × anúncios ativos; insights = (600 | 190.000) + 400 × anúncios ativos. Leitura vale 1, escrita 3. **Orçamento de conjunto: 4 mudanças/h.** 1 edição por objeto a cada 30 s. https://developers.facebook.com/docs/marketing-api/overview/rate-limiting
  - Cabeçalhos pra ler e frear: `X-Business-Use-Case`, `X-Ad-Account-Usage`, `X-FB-Ads-Insights-Throttle`. Erros de limite: 17, 613, 80000/80003/80004/80014, 4.
- **Insights:** `GET /{act|campaign|adset|ad}/insights` com `fields`, `level`, `date_preset`/`time_range`, `time_increment=1`. Assíncrono: `POST …/insights` → `report_run_id` → consultar até `async_status = "Job Completed"` → `GET /{report_run_id}/insights`. https://developers.facebook.com/docs/marketing-api/insights · https://developers.facebook.com/docs/marketing-api/insights/best-practices
  - Atribuição espelha o Gerenciador desde 10/06/2025 (`use_unified_attribution_setting` ignorado).
  - Lista exata de campos: página de referência deu 404 no dia → **CONFIRMAR AO VIVO** (`spend, impressions, reach, clicks, inline_link_clicks, actions, action_values`).
- **Agência por ID:** `POST /{business_id}/client_ad_accounts` (`adaccount_id`, `permitted_tasks`) existe, mas a referência atual diz que só apps que chamaram nos últimos 30 dias continuam com acesso → **não contar com isso**. https://developers.facebook.com/docs/marketing-api/businessmanager/business-to-business
- **Login para Empresas com token de usuário do sistema:** não expira, preso ao portfólio do cliente, o cliente escolhe as contas. Suporta `ads_management`, `ads_read`. https://developers.facebook.com/docs/facebook-login/facebook-login-for-business
- **Advantage+ (ASC/AAC) legado:** sem criação/edição por API desde v25/v26 — só leitura.

## Google Ads API
- **Developer token descontinuado em 09/09/2026**; acesso preso ao projeto do Google Cloud (pedido em Cloud Console → Google Ads API → "Upgrade access level"). https://developers.google.com/google-ads/api/docs/api-policy/developer-token
- Níveis: Test (só contas de teste) → **Explorer** (produção, 2.880 operações/dia, leitura ok, revisão quase automática) → Basic (verificação de marca, 15.000/dia) → Standard (auditoria ~10 dias úteis). https://developers.google.com/google-ads/api/docs/api-policy/access-levels
- REST oficial (fetch puro), versão v26.3; cabeçalho `login-customer-id` = MCC da agência. https://developers.google.com/google-ads/api/rest/auth
- OAuth `https://www.googleapis.com/auth/adwords`: classificação (sensível/restrito) **não confirmada** — ver no Console ao adicionar o escopo; sem verificação, tela de "app não verificado" e 100 usuários.

## TikTok Marketing API v1.3
- Desenvolvedor com e-mail de domínio da empresa (~3 dias úteis) → app (2–3 dias). https://business-api.tiktok.com/portal/docs/create-a-developer-app/v1.3
- Autorização: link → `auth_code` (1 h, uso único) → `POST /oauth2/access_token/` → token de longa duração (não expira, revogável) + `advertiser_ids`. Business Center também autoriza.
- Relatório: `/report/integrated/get/` (síncrono) ou `/report/task/create/` (assíncrono). Limite inicial 10 QPS / 600 QPM.
- Páginas do TikTok carregam por JS: fatos vieram dos trechos oficiais → **CONFIRMAR AO VIVO**.

## Confirmado ao vivo — Meta (10/12/2026, só leitura, token ads_read do Graph API Explorer)
- Caso de uso "Criar e gerenciar anúncios com a API de Marketing" adicionado ao app 1213302414595731. Nível de acesso: **Limitado** (precisa de 500 chamadas em 15 dias com < 15% de erro pra pedir o Completo).
- `GET /me/adaccounts`: `id`, `account_id`, `name`, `account_status`, `currency`, `timezone_name` funcionam com ads_read. **`business` dá erro #100 (exige business_management)**: tirado da leitura padrão (`CAMPOS_CONTA`).
- `GET /{act}/insights` com `fields=spend,impressions,reach,clicks,inline_link_clicks,actions,action_values`, `level=account|campaign`, `date_preset=last_7d`, `time_increment=1`: números chegam como **string**; `actions`/`action_values` em lista `{action_type, value}`. Soma por dia = total da conta.
- `action_type` vistos numa conta de leads: `lead`, `offsite_conversion.fb_pixel_lead`, `onsite_web_lead`, `initiate_checkout`/`omni_initiated_checkout` (com valor em `action_values`), `onsite_conversion.messaging_conversation_started_7d`, `link_click`, `landing_page_view`, `video_view`, `post_engagement`. Mesmo evento vem repetido com nomes diferentes (`lead` = `fb_pixel_lead` = `onsite_web_lead`), por isso `TIPOS_ACAO` pega só o primeiro que existir.
- Uso de limite nos cabeçalhos: ~0,01% por chamada.

## Confirmado ao vivo — estrutura (10/12/2026, só leitura)
- `GET /{act}/ads?fields=id,effective_status,adset_id,campaign_id`: `effective_status` ∈ ACTIVE, PAUSED, ADSET_PAUSED, CAMPAIGN_PAUSED (outros = "outro").
- `GET /{act}/adsets?fields=id,effective_status,daily_budget,lifetime_budget`: orçamento em **centavos, como texto** ("1000" = R$ 10); "0" = orçamento na campanha (CBO).
- `GET /{act}/insights?level=ad&date_preset=last_3d`: últimos 3 dias **sem hoje**. `time_range` até hoje inclui hoje.
- Insights com `time_increment=1` **não trazem dia sem gasto** → `diasCompletos()` preenche com zero.
- Leitura de uma conta na Central = 5 chamadas (dias, anúncios, conjuntos, insights de anúncio 3d, de conjunto 7d), em sequência; guardada 15 min.

## Login do Facebook para Empresas (código pronto, falta a configuração na Meta)
- Front: `FB.login({ config_id: META_ADS_CONFIG_ID, response_type: 'code', override_default_response_type: true })` → servidor `trocarCodigo()` → `quemConectou()` (`/me`) → `listarContas()`.
- Variáveis (Vercel): `META_APP_ID` (já existe), `META_APP_SECRET` (ou usa `WHATSAPP_APP_SECRET`, mesmo app), `META_ADS_CONFIG_ID` (**nova**), `ATENA_CHAVE_CRIPTO` (já existe; cifra o token).
- Token cifrado em `segredos/trafego_{empresaId}_{conexaoId}`; a conexão em `empresas/{id}/trafegoConexoes` não guarda token.
- CONFIRMAR AO VIVO na 1ª conexão: formato do code e se `/me/adaccounts` com token de usuário do sistema traz as contas escolhidas.
