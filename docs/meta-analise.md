# Análise do app na Meta: vídeos, textos e configuração

Doc oficial conferida em 08/12/2026:
- [Get started for Tech Providers](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/get-started-for-tech-providers)
- [App Review](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/app-review)
- [Onboarding de clientes como Tech Provider](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-customers-as-a-tech-provider)

## Regras da análise
- Pedir só 2 permissões, as duas com **Acesso avançado**: `whatsapp_business_messaging` e `whatsapp_business_management`. Pedir permissão desnecessária costuma reprovar.
- Antes da análise: **verificação da empresa** pronta. O app também precisa de ícone, categoria e URL da política de privacidade.
- Cada permissão leva **1 vídeo de gravação de tela** e uma descrição escrita. Print não serve. Não misture as 2 permissões no mesmo vídeo.
- A Meta responde em cerca de 24 h.
- Depois da análise, falta a **Verificação de acesso** (painel do app → Início rápido → Onboarding → "Complete access verification"). Com as 3 coisas prontas, o limite sobe de 10 para 200 empresas novas a cada 7 dias.

## Configuração do app (Configurações → Básico)
| Campo | Valor |
|---|---|
| Domínios do app | `atenasolution.com.br` |
| URL da Política de Privacidade | https://www.atenasolution.com.br/privacidade |
| URL dos Termos de Serviço | https://www.atenasolution.com.br/termos |
| Instruções para exclusão de dados (URL) | https://www.atenasolution.com.br/exclusao-de-dados |
| Categoria | Negócios e páginas (ou "Business and Pages") |
| Ícone | coruja da Atena em 1024×1024 (o mesmo desenho do ícone do site, em `app/`) |

**Login do Facebook para Empresas → Configurações:** coloque `https://www.atenasolution.com.br/` em "Domínios permitidos" e em "URIs de redirecionamento do OAuth válidos". Deixe "Modo estrito" ligado.

**WhatsApp → Configuração → Webhook:**
- URL de callback: `https://www.atenasolution.com.br/api/whatsapp/webhook`
- Token de verificação: o valor de `atena-whatsapp-token-verificacao`, que está no Chaves do Mac
- Campos que precisam ser assinados: `messages`, `account_update`, `history`, `smb_app_state_sync`, `smb_message_echoes`, `message_template_status_update`

## Vídeo 1: `whatsapp_business_messaging`
Duração de 1 a 2 min. Grave a tela do computador e, ao lado, o celular de teste (ou o WhatsApp Web dele).
1. Abra www.atenasolution.com.br e entre com a conta de teste.
2. Vá em **Atendimento → WhatsApp** e mostre o número conectado ("Conectado").
3. Pelo celular de teste, mande "Oi, tem horário amanhã?" para o número da empresa.
4. Volte na Atena. A conversa aparece no **Atendimento** e a IA responde sozinha.
5. Mostre a resposta chegando no celular de teste.
6. Clique em **Assumir**, digite uma mensagem como equipe e envie. Mostre que ela chega no celular.

**Texto da justificativa (colar em inglês):**
> ATENA SOLUTION is a SaaS for small Brazilian businesses (clinics, barbershops, salons). Each business connects its own WhatsApp number through Embedded Signup. We use whatsapp_business_messaging to receive the messages their customers send (webhook) and to reply on the business's behalf: an AI assistant answers questions and books appointments, and the business's staff can take over and reply from our inbox. We also send appointment reminders using the business's approved templates. We only message people who contacted the business first or who have an appointment with it.

## Vídeo 2: `whatsapp_business_management`
Duração de 1 a 2 min.
1. Na Atena, clique em **Atendimento → WhatsApp → Conectar meu WhatsApp Business**.
2. Mostre a janela da Meta (Cadastro Incorporado): entrar, escolher o portfólio, a conta do WhatsApp e o número, depois Concluir.
3. De volta na Atena, mostre o painel verde "Conectado" com os passos (acesso, mensagens chegando, modelos de mensagem).
4. Desça até **Modelos de mensagem** e mostre os 4 modelos criados ("Em análise na Meta" ou "Aprovado").
5. Abra o **Gerenciador do WhatsApp** (business.facebook.com/wa/manage/message-templates) e mostre os mesmos 4 modelos lá: `atena_lembrete_horario`, `atena_horario_perdido`, `atena_pedido_avaliacao` e `atena_retomar_conversa`.

**Texto da justificativa (colar em inglês):**
> We use whatsapp_business_management to onboard each business's WhatsApp Business Account after Embedded Signup: we read the WABA and phone number details, subscribe our app to the WABA webhooks, register new numbers, sync contacts and history for WhatsApp Business app (coexistence) numbers, and create and check the status of 4 utility message templates (appointment reminder, missed appointment, review request, conversation follow-up) in the business's own WABA. The business sees the template status inside our app.

## Ordem
1. Verificação da empresa aprovada.
2. App criado, com as URLs acima e o webhook configurado.
3. Número de teste do Lincoln conectado pelo botão (funciona antes da análise, porque ele é admin do app).
4. Gravar os 2 vídeos, enviar a análise e, depois dela, a verificação de acesso.
