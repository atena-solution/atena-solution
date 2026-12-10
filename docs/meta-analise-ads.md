# Análise do App — anúncios (ads_read + business_management), junto com o WhatsApp

Decisão do Lincoln (10/12/2026): mandar no mesmo envio que o WhatsApp.

## Antes de gravar
1. Meta → app 1213302414595731 → Login do Facebook para Empresas → Configurações → **Criar configuração**: nome "Atena Ads", tipo **Token de acesso do usuário do sistema** (nunca expira), ativos **Contas de anúncios**, permissões `ads_read` + `business_management`. Copiar o ID.
2. Vercel da Atena → `META_ADS_CONFIG_ID` = esse ID → Redeploy.
3. Testar: Atena → Tráfego → Conexões → **Conectar com a Meta** → escolher portfólio e contas → as contas aparecem com o nome do portfólio.
4. "Ligações de teste de API": a própria conexão do passo 3 faz chamadas com as 2 permissões (`/me/adaccounts` com `business{id,name}`, `/{act}/insights`).

## Vídeo 3: `ads_read` (1–2 min)
1. Entrar na Atena → **Tráfego → Conexões** → Conectar com a Meta → janela da Meta: portfólio, contas de anúncio, Concluir.
2. As contas aparecem. Ligar uma conta a um cliente (Tráfego → Clientes).
3. Abrir a **Central de tráfego**: gasto por dia, resultados, custo por resultado, alertas e sugestões vindos da conta.

> ATENA SOLUTION is a SaaS used by small Brazilian businesses and the marketing agencies that serve them. We use ads_read only to read ad performance from the ad accounts the business chooses to share through Facebook Login for Business: daily spend, impressions, reach, clicks, results (leads, messages, purchases) and cost per result at account, campaign, ad set and ad level. We show this in our traffic dashboard, compare it with the goals the business set, and alert the business when something goes wrong (spend spike, account stopped spending, cost per result doubled, rejected ad). We do not change ads and we do not share the data with third parties.

## Vídeo 4: `business_management` (1 min)
1. Tráfego → Conexões → Conectar com a Meta → mostrar a escolha do **portfólio** na janela da Meta.
2. Na lista "Contas de anúncio", mostrar o **nome do portfólio** ao lado de cada conta (agência com vários clientes).

> Agencies using ATENA SOLUTION manage ad accounts that belong to different business portfolios. We use business_management only to read which business portfolio owns each ad account the user shared with us (business id and name), so the agency can see its ad accounts grouped by client portfolio and link each account to the right client in our app. We do not create, edit or remove anything in the user's Business Manager.
