# O que falta do Lincoln: WhatsApp da Atena (atualizado 09/12/2026)

> **09/12: configuração COMPLETA** (Meta verificada, app, cadastro incorporado, webhook, todas as chaves na Vercel, cron a cada 5 min dando 200). Falta: (1) teste de ponta a ponta com um número real; (2) gravar os 2 vídeos e mandar a Análise do App (`docs/meta-analise.md`); (3) advogado revisar privacidade/termos.


O código já está pronto. O cliente paga, clica em "Conectar", o número conecta, a Atena cria os 4 modelos de lembrete e a IA responde.
Falta só o que precisa do seu login, documento ou cartão. Faça na ordem abaixo e me avise ao terminar cada um.

> Importante: tudo isso é da **ATENA**, nunca do portfólio da LB Marketplace. Hoje o seu Facebook só tem o portfólio da LB, então o da Atena precisa ser criado.

1. ~~Criar o portfólio empresarial da Atena~~: **FEITO em 08/12/2026**. Nome "Atena Solution" (a Meta recusou "ATENA SOLUTION" em caixa alta), ID 1779612523145800, admin Lincoln Henrique, e-mail solutionatena@gmail.com.

2. ~~Verificar a empresa~~: **APROVADA em 08/12/2026** (e-mail da Meta; painel mostra "Verificada"). Texto antigo abaixo só pra referência.
   **(antigo) Verificar a empresa** (5 min; a Meta leva de 1 a 5 dias). O Claude deixou o formulário aberto no Chrome (aba Meta Business Suite) com país Brasil, Empresa individual, Tem registro, razão social LINCOLN HENRIQUE FREITAS DE SOUZA e nome comercial Atena Solution.
   - Digite o **CNPJ 58.943.847/0001-90** no primeiro campo (documento do governo: quem digita é você) e clique em **Avançar**.
   - Confira: endereço Rua Brasilio Del Porto 202, Laranjeiras, Caieiras/SP, 07739-225; telefone +55 11 97451-6613; site **https://www.atenasolution.com.br** (o rodapé já mostra a razão social e o CNPJ, publicado em 08/12); e-mail solutionatena@gmail.com.
   - Na confirmação, escolha e-mail ou SMS e digite o código. Se pedir documento, suba o cartão CNPJ.
   - Se a aba fechou: https://business.facebook.com/settings → portfólio **Atena Solution** → Central de Segurança → Iniciar verificação.

3. ~~Criar o app~~: **FEITO em 08/12/2026**. App "Atena Solution", ID **1213302414595731**, no portfólio Atena. O Claude já deixou prontos:
   - Configurações básicas: domínio, privacidade, termos, exclusão de dados, categoria e e-mail.
   - Login do Facebook para Empresas: domínio do SDK e redirecionamento.
   - **App marcado como Provedor de Tecnologia** (não tem volta, é o certo pra SaaS).
   - **Integração como Provedor de Tecnologia independente** iniciada no caso de uso WhatsApp.
   - **Configuração do login criada**: "Atena WhatsApp Cadastro", **ID 1498830989029972** (token do usuário do sistema, nunca expira, permissões whatsapp_business_management + whatsapp_business_messaging).
   - (antigo) Falta o **Cadastro Incorporado** (a configuração com WhatsApp). A tela da Meta ainda não mostra o produto WhatsApp: ele aparece depois de abrir o caso de uso "Conectar-se com clientes pelo WhatsApp" (Painel → Personalizar o caso de uso) e, talvez, só com a empresa verificada. O Claude faz isso na próxima rodada e te passa o **ID da configuração**.
   - O ícone do app ainda não subiu: está em `/private/tmp/claude-501/s/204502018372/scratchpad/atena-icone-1024.png` (Configurações → Básico → Ícone).

4. ~~Colar as chaves na Vercel~~: **FEITO em 09/12** (faltam só ANTHROPIC/GEMINI/VAPID se ainda não colou). Webhook salvo e campos assinados pelo Claude.
   **(antigo) Colar as chaves na Vercel** (10 min). Cole direto na Vercel, nunca no chat.
   - Abra https://vercel.com/atena-solution/atena-solution/settings/environment-variables e clique em **Add Environment Variable** para cada linha da tabela.
   - Já estão lá: Firebase, cripto, cron e Perfect Pay.

   | Nome | De onde vem |
   |---|---|
   | `META_APP_ID` | `1213302414595731` (não é segredo) |
   | `META_ES_CONFIG_ID` | `1498830989029972` (não é segredo) |
   | `WHATSAPP_APP_SECRET` | painel do app → Configurações → Básico → Chave secreta do app → **Mostrar** (pede a sua senha) |
   | `WHATSAPP_TOKEN_VERIFICACAO` | rode o comando 1 abaixo e cole |
   | `ANTHROPIC_API_KEY` | console.anthropic.com da LB (decisão 09/12): workspace **Atena** → Create Key (chave só da Atena) |
   | `GEMINI_API_KEY` | https://aistudio.google.com/apikey, com o Google da Atena → Create API key |
   | `VAPID_PUBLICA` | rode o comando 2 e cole (a Vercel não aceitou NEXT_PUBLIC_) |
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
