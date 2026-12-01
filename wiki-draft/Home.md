# UPB – DPP Blockchain

**Design and Evaluation of a Permissioned Blockchain for Verifiable Manufacturing Evidence**
Estágio de Iniciação Científica 2026/27 – S1 · Universidade Politécnica de Bragança (UPB)
Estudante: Matheus G. Madureira · Orientadores: Lucas Sakurada, Paulo Leitão · 02/11/2026 → 07/02/2027

> Abordagem baseada em blockchain permissionada (Hyperledger Fabric) para **registar e verificar evidências digitais de eventos de produção**, integrada a **Digital Product Passports (DPP)**, com foco em **Manufacturing-as-a-Service (MaaS)**. Inclui protótipo de software e avaliação experimental de desempenho.

## Estado atual (atualizado em 01/12/2026)

| Tarefa | Semanas | Janela | Estado |
|---|---|---|---|
| **T1** Revisão da literatura e requisitos | 1–2 | 02/11 – 15/11 | ✅ Concluída (estado da arte, requisitos RF/RNF, métricas) |
| **T2** Arquitetura da blockchain | 3–4 | 16/11 – 29/11 | 🟡 Em fechamento — ver [[Semana 3-4 – Plano e Próximos Passos|Semana-3-4-Plano]] |
| **T3** Protótipo | 5–8 | 30/11 – 27/12 | ⬜ Iniciando |
| **T4** Integração com DPP e avaliação | 9–12 | 28/12 – 24/01 | ⬜ |
| **T5** Análise e documentação final | 13–14 | 25/01 – 07/02 | ⬜ |

### O que já existe
- Rede Hyperledger Fabric local (Org1 + Org2 + orderer, canal `mychannel`) a partir do `test-network` — ver [[Semana 1-2 – Rede e Primeiros Testes|Semana-1-2-Rede-e-Testes]].
- Duas estratégias de registo comparadas em benchmark: **FULL** (payload on-chain) e **HASH** (só o hash on-chain) — ver [[Benchmarks – Metodologia e Resultados|Benchmarks]].
- **MVP de Merkle tree** para ancorar lotes de eventos numa única transação — ver [[Merkle Tree – Validação|Merkle-Tree-Validacao]].
- Requisitos funcionais e não funcionais rastreáveis — ver [[Requisitos|Requisitos]].

### Principais conclusões até agora
1. **Funciona**: a Fabric registra, impede sobrescrita e permite verificar integridade.
2. **Latência de escrita ≈ 2,2 s** (mediana 2,18 s) tanto para FULL quanto para HASH — **dominada pelo `BatchTimeout: 2s` do orderer**, não pelo tamanho do dado.
3. **Verificação ≈ 48 ms** (consulta sem ordering, incluindo o overhead do CLI).
4. O gargalo é de configuração/serialização, não de payload → motiva **ancoragem em lote (Merkle)** e **escrita concorrente**.

### Pontos de atenção
- O código do `merkle.js` e do chaincode `evidence` **não está versionado** neste repositório (o `bench.sh` os referencia em `../../evidence-cc/`). Ver [[Merkle Tree – Validação|Merkle-Tree-Validacao]].
- ~5,5 % das amostras do benchmark têm latência **negativa** (bug de relógio no `bench.sh`) — as médias antigas estão subestimadas. Ver [[Benchmarks – Metodologia e Resultados|Benchmarks]].

## Índice
- [[Visão Geral e Escopo|Visao-Geral-e-Escopo]]
- [[Arquitetura Proposta|Arquitetura-Proposta]]
- [[Requisitos|Requisitos]]
- [[Semana 1-2 – Rede e Primeiros Testes|Semana-1-2-Rede-e-Testes]]
- [[Benchmarks – Metodologia e Resultados|Benchmarks]]
- [[Merkle Tree – Validação|Merkle-Tree-Validacao]]
- [[Chaincode Evidence – API|Chaincode-Evidence-API]]
- [[Semana 3-4 – Plano e Próximos Passos|Semana-3-4-Plano]]
- [[Decisões e Riscos|Decisoes-e-Riscos]]
- [[Guia de Reprodução|Guia-de-Reproducao]]
- [[Referências|Referencias]]
