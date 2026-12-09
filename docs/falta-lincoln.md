# O que falta do Lincoln: WhatsApp da Atena (08/12/2026)

O código já está pronto. O cliente paga, clica em "Conectar", o número conecta, a Atena cria os 4 modelos de lembrete e a IA responde.
Falta só o que precisa do seu login, documento ou cartão. Faça na ordem abaixo e me avise ao terminar cada um.

> Importante: tudo isso é da **ATENA**, nunca do portfólio da LB Marketplace. Hoje o seu Facebook só tem o portfólio da LB, então o da Atena precisa ser criado.

1. ~~Criar o portfólio empresarial da Atena~~: **FEITO em 08/12/2026**. Nome "Atena Solution" (a Meta recusou "ATENA SOLUTION" em caixa alta), ID 1779612523145800, admin Lincoln Henrique, e-mail atenasolution@gmail.com.

2. **Verificar a empresa** (10 min pra pedir, a Meta leva de 1 a 5 dias). O botão só aparece depois que o app existe. Use o **CNPJ da LB Marketplace** (decidido em 08/12).
   - Abra https://business.facebook.com/settings, escolha **ATENA SOLUTION** no topo e vá em **Central de segurança → Iniciar verificação**.
   - Tenha em mãos o CNPJ, um documento da empresa (cartão CNPJ ou conta no nome dela) e o site www.atenasolution.com.br. O site precisa mostrar a razão social e o CNPJ da LB no rodapé (eu coloco).

3. **Criar o app** (está quase pronto: o Claude preencheu tudo no Chrome em 08/12, e a Meta parou pedindo a sua senha do Facebook)
   - Na aba do Chrome, digite a sua senha do Facebook e clique em **Enviar**. Se a aba fechou: https://developers.facebook.com/apps/creation, nome **Atena Solution**, e-mail atenasolution@gmail.com, caso de uso WhatsApp, portfólio Atena Solution.
   - No caso de uso, escolha **Conectar-se com clientes pelo WhatsApp**. No portfólio, escolha **ATENA SOLUTION** e clique em **Criar app**.
   - Me avise. As URLs, o webhook e o Cadastro Incorporado eu deixo prontos pelo navegador, devagar, uma coisa por vez (passo a passo em `docs/meta-analise.md`). No fim, eu te passo o **ID da configuração**.

4. **Colar as chaves na Vercel** (10 min). Cole direto na Vercel, nunca no chat.
   - Abra https://vercel.com/atena-solution/atena-solution/settings/environment-variables e clique em **Add Environment Variable** para cada linha da tabela.
   - Já estão lá: Firebase, cripto, cron e Perfect Pay.

   | Nome | De onde vem |
   |---|---|
   | `META_APP_ID` | ID do app, no topo do painel do app |
   | `META_ES_CONFIG_ID` | eu te passo depois do passo 3 |
   | `WHATSAPP_APP_SECRET` | painel do app → Configurações → Básico → Chave secreta do app → **Mostrar** (pede a sua senha) |
   | `WHATSAPP_TOKEN_VERIFICACAO` | rode o comando 1 abaixo e cole |
   | `ANTHROPIC_API_KEY` | https://console.anthropic.com, numa conta **da Atena**: Settings → API Keys → Create Key |
   | `GEMINI_API_KEY` | https://aistudio.google.com/apikey, com o Google da Atena → Create API key |
   | `NEXT_PUBLIC_VAPID_PUBLICA` | rode o comando 2 e cole |
   | `VAPID_PRIVADA` | rode o comando 3 e cole |
   | `VAPID_ASSUNTO` | `mailto:solutionatena@gmail.com` |

   - Depois, vá em **Deployments**, clique nos 3 pontinhos do último deploy e em **Redeploy**.

   Cada comando copia a chave, que está guardada no Chaves do Mac, sem mostrar nada na tela:
   ```bash
   security find-generic-password -s atena-whatsapp-token-verificacao -w | tr -d '\n' | pbcopy
   ```
   ```bash
   security find-generic-password -s atena-vapid-publica -w | tr -d '\n' | pbcopy
   ```
   ```bash
   security find-generic-password -s atena-vapid-privada -w | tr -d '\n' | pbcopy
   ```

5. **Cron a cada 5 minutos** (5 min, grátis). A Vercel Hobby só roda o cron 1 vez por dia, e os lembretes precisam rodar a cada 5 minutos.
   - Crie uma conta em https://console.cron-job.org/signup e clique em **Create cronjob**.
   - **URL:** `https://www.atenasolution.com.br/api/whatsapp/cron`
   - **Execution schedule:** Every 5 minutes.
   - Abra a aba **Advanced**, vá em **Headers → Add**, ponha a chave `Authorization` e cole o valor que o comando abaixo copia. Depois clique em **Create**.
   ```bash
   printf 'Bearer %s' "$(security find-generic-password -s atena-cron-secret -w)" | pbcopy
   ```

6. **Número de teste** (assim que os passos 3 e 4 estiverem prontos)
   - Entre em www.atenasolution.com.br com a sua conta, vá em **Atendimento → WhatsApp** e clique em **Conectar meu WhatsApp Business** (ou em **Conectar número novo**, se for um chip só pra isso).
   - **Cadastre o cartão** quando a Meta pedir, ou depois em https://business.facebook.com/wa/manage/home/ → **Adicionar forma de pagamento**. Sem cartão, a Meta não deixa mandar nem receber mensagem.
   - Me avise. Eu testo ao vivo: mensagem chegando, IA respondendo, modelos aprovados e lembrete.

7. **Gravar os 2 vídeos e mandar pra análise** (30 min, depois do passo 6)
   - O roteiro e o texto em inglês de cada permissão estão em `docs/meta-analise.md`. Eu te guio na hora.
   - Depois que aprovar, falta clicar em **Complete access verification** (painel do app → Início rápido). Até lá, o limite é de 10 clientes novos por semana.

8. **Advogado**
   - Revisar www.atenasolution.com.br/termos, /privacidade e /exclusao-de-dados e preencher razão social, CNPJ e endereço.
   - Confirmar que o e-mail **contato@atenasolution.com.br** existe e recebe mensagem. A Meta e o cliente usam esse endereço pra pedir exclusão de dados. Se não existir, me fala que eu troco pelo solutionatena@gmail.com.

Observação: a Perfect Pay da Atena ainda usa a conta e as chaves da LB, como você decidiu em 04/11. Se quiser separar, é uma conta nova na Perfect Pay.
