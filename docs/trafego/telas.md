# Mapa de telas — Atena Ads

Visual: `docs/design.md` da Atena. Cor de destaque da aba Tráfego: **azul-elétrico/ciano** (`--aba-trafego`). Números em JetBrains Mono, gráficos limpos (linha fina + área suave), farol em pontos, nada de tabela crua como tela principal.

```
/trafego                         CENTRAL — visão da agência
 ├─ faixa de KPIs: gasto do mês, resultados, custo por resultado médio, economia sugerida/aplicada, alertas abertos
 ├─ "Precisa de você agora": 3–5 cartões (pausar X, conta Y parou, verba Z sobrando) com botão de ação
 ├─ grade de clientes: cartão por cliente (logo/inicial, farol + nota, gasto × verba com barra de ritmo,
 │   resultado e CPA × meta, mini-gráfico de 14 dias, selos das plataformas)
 └─ filtro: meus clientes / todos, ordenar por "pior primeiro"

/trafego/clientes/[id]           PAINEL DO CLIENTE
 ├─ cabeçalho: nome, objetivo, metas, contas ligadas, período (hoje, 7d, 30d, mês, personalizado) × anterior
 ├─ gráfico gasto × resultados por dia; funil impressões → cliques → conversas/leads → vendas
 ├─ campanhas → conjuntos → anúncios (árvore com farol e métricas; miniatura do criativo)
 ├─ aba Sugestões (das regras) com "Aplicar" / "Ignorar" (dry-run mostra o antes → depois)
 ├─ aba Criativos: ranking por CTR/CPA, fadiga, "gerar variação no Estúdio"
 └─ aba Rastreamento: pixel/CAPI, eventos e problemas

/trafego/economia                REGRAS E ECONOMIA
 ├─ regras (liga/desliga, limites, janela, ação) por agência e exceções por cliente
 ├─ piloto automático por cliente (desligado por padrão)
 └─ histórico de ações (antes → depois, quem, desfazer) e R$ economizados

/trafego/alertas                 ALERTAS (lista + configurar quem recebe: push, WhatsApp)
/trafego/relatorios              RELATÓRIOS (modelo, frequência, prévia, enviados)
/trafego/conexoes                CONEXÕES — "Conectar com a Meta", contas encontradas → associar a cliente; Google/TikTok "em breve"
/trafego/clientes                CLIENTES — cadastrar cliente, metas, verba, responsáveis, WhatsApp do relatório
/r/[token]                       PORTAL DO CLIENTE (fase 3) — só leitura, a cara da agência
```

## Primeiro corte (semana 1)
`/trafego` com dados simulados (`SIMULAR=1`): KPIs, "Precisa de você agora" (vem de `avaliarRegras` + `anomaliasDoDia`), grade de clientes com farol (`saudeDoCliente`) e mini-gráfico.
