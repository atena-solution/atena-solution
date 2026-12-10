# Modelo de dados — Atena Ads

Tipos em `lib/trafego/tipos.ts`. Tudo preso a `empresas/{empresaId}` (a agência), igual ao resto da Atena.

```
empresas/{agenciaId}                         ← a agência (empresa da Atena), plano com a aba 'trafego'
  membros/{uid}                              ← equipe (dono, gestor…); gestor de tráfego vê só os clientes em que é responsável
  trafegoClientes/{clienteId}                ← Clínica Luz, Topetes…: objetivo, metaCpa, metaRoas, verbaMensal, responsaveis[], whatsappRelatorio
  trafegoConexoes/{conexaoId}                ← um login na Meta/Google/TikTok: plataforma, quem conectou, portfólio(s), escopos, situação
                                                (o TOKEN fica cifrado fora da empresa: segredos/trafego_{empresaId}_{conexaoId})
  trafegoContas/{plataforma}_{idExterno}     ← conta de anúncio: clienteId, act_…, nome, moeda, fuso, portfolioId, situação, conexaoId
  trafegoEstrutura/{contaId}_{nivel}_{id}    ← campanhas, conjuntos, anúncios (nome, status, orçamento, objetivo, criativo/miniatura) — atualizado 1x/dia
  trafegoDias/{contaId}_{AAAA-MM-DD}         ← métricas do dia por conta + por campanha (Metricas normalizadas) — base de gráfico e anomalia
  trafegoRegras/{regraId}                    ← regras da agência (padrão em REGRAS_PADRAO) + exceções por cliente
  trafegoSugestoes/{id}                      ← o que as regras acharam (aberta / aplicada / ignorada), com economia estimada
  trafegoAcoes/{id}                          ← log de TUDO que a Atena escreveu na plataforma (quem, quando, antes → depois, resposta da API)
  trafegoAlertas/{id}                        ← anomalias e avisos (pixel parado, conta sem pagamento…)
  trafegoRelatorios/{id}                     ← relatórios enviados (período, texto, imagem, para quem)
```

Hierarquia lógica: **Agência → Cliente → Conexão/Portfólio → Conta de anúncio → Campanha → Conjunto → Anúncio → Criativo**.
- Um cliente pode ter contas em várias plataformas e mais de uma conta na mesma.
- Uma conexão (um login na Meta da agência) pode enxergar contas de vários clientes; a agência só **associa** cada conta a um cliente.
- `Metricas` é igual pra todas as plataformas — Google e TikTok entram com um conversor novo (como `metricasDaMeta`).

## Permissões
| Papel | Vê | Faz |
|---|---|---|
| dono | todos os clientes | tudo, inclusive ligar piloto automático e conexões |
| gestor | clientes em que está em `responsaveis` (ou todos, se o dono deixar) | aplicar sugestões, editar regras do cliente, relatório |
| atendente/vendedor | nada da aba Tráfego (por enquanto) | — |
| cliente final (fase 3) | só o próprio cliente, só leitura | — (login separado por link) |

## Índices previstos
- `trafegoDias`: (`contaId`, `dia` desc).
- `trafegoSugestoes`: (`clienteId`, `situacao`, `criadoEm` desc).
- `trafegoAlertas`: (`resolvido`, `criadoEm` desc).
