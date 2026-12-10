# Atena Ads — gestão de tráfego pago para agências e gestores

Módulo novo da Atena (aba **Tráfego**), começado em 09/12/2026. Mesma base: login, multi-empresa, equipe, WhatsApp, IA, Estúdio.
A **empresa** da Atena aqui é a **agência** (ex.: Potencial Mídia) ou o gestor autônomo. Dentro dela ficam os **clientes de tráfego**.

| Arquivo | O que tem |
|---|---|
| [plano.md](plano.md) | o que o produto faz, fases, prazo (desenhado em 1 semana), dificuldades |
| [modelo-de-dados.md](modelo-de-dados.md) | agência → clientes → conexões/portfólios → contas → campanhas, coleções do Firestore |
| [telas.md](telas.md) | mapa de telas e o que cada uma mostra |
| [apis.md](apis.md) | cada API (Meta, Google, TikTok…), status e o que falta, com a doc oficial conferida |
| [nome-e-dominio.md](nome-e-dominio.md) | sugestões de nome e domínios livres (registro.br) |

Código: regras puras em `lib/trafego/*` (testes em `tests/trafego/*`), integração em `lib/integracoes/meta-ads.ts`, tela em `app/(app)/trafego`.
