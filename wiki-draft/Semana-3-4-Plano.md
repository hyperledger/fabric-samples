# Semana 3-4 – Hyperledger e Arquitetura (T2)

**Janela oficial:** 16/11 – 29/11/2026 · **Resultado esperado de T2:** especificação da arquitetura, **modelo de dados da evidência** e **definição dos mecanismos de registo e verificação**.

> 📅 **Nota de calendário:** hoje é 01/12/2026 — a janela de T2 fechou em 29/11 e T3 começou em 30/11. O que está abaixo é o **que falta para fechar T2**, ordenado para **não atrasar T3**. Itens marcados *carry-over* podem avançar em paralelo com T3 se os orientadores concordarem.

## Onde estamos (T2)

| Atividade de T2 | Estado | O que existe | O que falta |
|---|---|---|---|
| Arquitetura geral e componentes | 🟡 | Visão geral v0.2 (diagrama de camadas, fluxo de 5 passos) — [[Arquitetura Proposta|Arquitetura-Proposta]] | Documento de especificação: componentes, interfaces, fronteiras de confiança, **topologia de channels**, implantação |
| Modelo de dados de evento e evidência | 🟡 | Campos observados no `bench.sh`; rascunho em [[Chaincode Evidence – API|Chaincode-Evidence-API]] | JSON Schema formal; regras de canonicalização; campos de assinatura/DID; decisão de agrupamento do lote |
| Mecanismos de registo, rastreabilidade e verificação | 🟡 | 5 funções de chaincode (inferidas) + MVP de Merkle | Especificação formal das funções, erros e ACL; protocolo de verificação por terceiros; testes de RF10 |
| Estratégias on-chain × off-chain | 🟡 | Baseline FULL × HASH (≈ 2,2 s) e MVP Merkle | Baseline corrigida (relógio) e justa (concorrência, `BatchTimeout`); critério de decisão por tipo de dado |
| Interação blockchain ↔ DPP | ⬜ | Princípio (hash ancorado + VCs) | Modelo de dados do DPP, índice produto→evidências, API do serviço DPP, decisão Hulea × AAS |

## Próximos passos (priorizados)

### P0 — Desbloqueiam T3 (fazer primeiro)
| # | Tarefa | Critério de pronto | Req. |
|---|---|---|---|
| 1 | **Versionar `evidence-cc/`** (chaincode + `merkle.js` + README com versões) | `git clone` + README reproduz a rede e o chaincode | RNF07 |
| 2 | **Rodar `merkle-validation/check-merkle.js`** sobre o `merkle.js` e corrigir os FAIL | 0 FAIL; WARN justificados — [[Merkle Tree – Validação|Merkle-Tree-Validacao]] | RF03, RNF06 |
| 3 | **Corrigir o relógio do `bench.sh`** e refazer FULL/HASH (n ≥ 500, ≥ 3 repetições) | 0 amostras ≤ 0; média ± IC95 | RNF01 |
| 4 | **Congelar o esquema do evento** (JSON Schema + canonicalização JCS) | Schema versionado; gerador (RF02) valida contra ele | RF02, RF03 |
| 5 | **Decidir D3 (DID/VC) e D8 (agrupamento do lote)** com os orientadores | Decisão registada em [[Decisões e Riscos|Decisoes-e-Riscos]] | RF03, RF07, RF08 |

### P1 — Núcleo de T2
| # | Tarefa | Critério de pronto | Req. |
|---|---|---|---|
| 6 | Especificação de arquitetura (documento único): componentes, fluxos, **fronteiras de confiança**, modelo de ameaças inicial | Documento revisto pelos orientadores | RNF05 |
| 7 | **Topologia de acesso seletivo (D9):** channels × PDC; quem vê o quê | Matriz org × dado × mecanismo | RF09, RF11 |
| 8 | Especificar a **API do chaincode** (funções, erros, ACL, eventos) + testes de imutabilidade | Testes: 2ª escrita com mesmo ID falha; entrada inválida rejeitada | RF10 |
| 9 | Esboçar o **serviço DPP** (modelo de dados, JSON-LD/AAS, endpoints) e o **índice produto → evidências** | Diagrama + exemplo de DPP com 1 evidência verificável | RF08, RNF09 |
| 10 | **Protocolo de verificação externa** (com consulta à chain; e com recibo assinado) | Diagrama de sequência + script de verificação | RF09 |

### P2 — Preparação de T3/T4 (carry-over)
| # | Tarefa | Critério de pronto | Req. |
|---|---|---|---|
| 11 | Baseline concorrente (Gateway/Caliper) e varredura de `BatchTimeout` (E1, E2) | Curva latência × concorrência | RNF01, RNF02 |
| 12 | Medir **storage real** (blocos + state DB) por estratégia e por tamanho de payload (E3) | bytes/evento no ledger e no state DB | RNF03 |
| 13 | Confirmar o estado dos **atos delegados do ESPR** e das normas **CEN/CENELEC** para DPP antes de fixar o modelo | Nota de verificação com data e fontes | RNF09 |
| 14 | Estudar **AAS (IDTA)** ↔ OPC UA ↔ DPP e **Catena-X/EDC** como referência | Resumo de 1 página + decisão D4 | RNF09 |
| 15 | Plano de acesso à **Festo CP Factory** (janela de uso, segurança OPC UA `SignAndEncrypt`) | Data de 1ª aquisição real ou decisão de seguir com simulação | RF01 |

## Entregáveis de fecho de T2
- [ ] Documento de **especificação da arquitetura** (v1.0)
- [ ] **Modelo de dados da evidência** (JSON Schema + regras de hash/assinatura)
- [ ] **Mecanismos de registo e verificação** (API do chaincode + protocolo de verificação) — [[Chaincode Evidence – API|Chaincode-Evidence-API]]
- [ ] Comparação **on-chain × off-chain × Merkle**: critérios e baseline válida — [[Benchmarks – Metodologia e Resultados|Benchmarks]]
- [ ] Decisões D3, D4, D8, D9 registadas — [[Decisões e Riscos|Decisoes-e-Riscos]]

## Transição para T3 (Semanas 5–8, 30/11 – 27/12)
Atividades oficiais de T3: configurar/implantar a blockchain permissionada; integrar eventos OPC UA (fluxo Node-RED existente) **ou** simulação; integrar a linha Festo; implementar o registo on-chain e off-chain; testes funcionais.
**Dependência crítica:** os itens P0 #1–#5. Sem o esquema do evento congelado e o chaincode versionado, o gerador de eventos (RF02) e o serviço de ancoragem não podem ser construídos com segurança.

## Perguntas para a próxima reunião de orientação
1. Escolha de identidade: **IOTA Identity** (já na arquitetura) × `did:web` × DID registry em chaincode — qual é o caminho mínimo para T3/T4?
2. IOTA como âncora e **agents** entram no escopo avaliado ou ficam como trabalho futuro?
3. Lote do Merkle: **por janela de tempo** ou **por ensaio/produto**?
4. Há data/janela confirmada de acesso à **linha Festo**?
