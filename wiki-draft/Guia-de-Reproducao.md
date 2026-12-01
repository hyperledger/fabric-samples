# Guia de Reprodução

Objetivo: permitir que outra pessoa refaça os experimentos (RNF07). **Pendências marcadas com ⚠️** — o código do chaincode `evidence` e do `merkle.js` ainda não está no repositório.

## Pré-requisitos
- Docker + Docker Compose, Go, Node.js ≥ 18, `jq`, `bc`, Python 3.
- Binários e imagens do Fabric **2.5.16** / CA **1.5.21** (`cd test-network && ./network.sh prereq`; use `-i` e `-cai` para fixar versões).
- Linux/macOS/WSL2. ⚠️ Em Windows, clonar dentro do WSL e conferir os bits de execução (ver R9 em [[Decisões e Riscos|Decisoes-e-Riscos]]).

## 1. Subir a rede
```bash
cd test-network
./network.sh down
./network.sh up createChannel -c mychannel -ca -s couchdb   # CouchDB se for usar consulta por produto
```
Topologia resultante: orderer + `peer0.org1` + `peer0.org2`, canal `mychannel` — [[Semana 1-2 – Rede e Primeiros Testes|Semana-1-2-Rede-e-Testes]].

## 2. Implantar o chaincode `evidence`
```bash
./network.sh deployCC -ccn evidence -ccp <caminho/para/evidence-cc> -ccl <go|javascript>
```
⚠️ **Definir `<caminho>` e a linguagem** depois de versionar `evidence-cc/`. Registrar a versão (`-ccv`) e a *sequence* (`-ccs`).

## 3. Variáveis do peer CLI (Org1)
```bash
export PATH=${PWD}/../bin:$PATH
export FABRIC_CFG_PATH=${PWD}/../config/
export $(./setOrgEnv.sh Org1 | xargs)
```
`setOrgEnv.sh` exporta `CORE_PEER_TLS_ENABLED`, `CORE_PEER_LOCALMSPID`, `CORE_PEER_ADDRESS`, `CORE_PEER_MSPCONFIGPATH`, `CORE_PEER_TLS_ROOTCERT_FILE` e os CAs de TLS.

## 4. Benchmarks
```bash
./bench.sh full 100                        # 100 escritas com payload completo
./bench.sh hash 100                        # 100 escritas só com hash
BATCH_SIZE=100 ./bench.sh merkle 1000      # 1000 eventos ancorados em 10 transações
./bench.sh verify 100                      # requer VERIFY_ID e VERIFY_HASH de uma evidência existente
./bench.sh verify-merkle 1000 merkle-batches/<lote>.json <raiz-consultada>
```
Para `verify`, usar um registo criado antes:
```bash
VERIFY_ID=ev-<epoch>-1 VERIFY_HASH=<sha256 do payload> ./bench.sh verify 100
```
Saídas: `results_<modo>_<epoch>.csv` (`i,latency_ms`) e um resumo (média, p95, throughput). Lotes e provas do Merkle ficam em `test-network/merkle-batches/` (ignorado pelo Git).

> ⚠️ Antes de reportar números: corrigir o relógio do `bench.sh` e conferir que não há latências ≤ 0 — [[Benchmarks – Metodologia e Resultados|Benchmarks]].

## 5. Análise e validação
```bash
python3 -I bench-analysis/analyze.py                                    # estatísticas dos CSVs (descarta ≤ 0)
node merkle-validation/check-merkle.js <caminho>/merkle.js              # valida o Merkle do projeto
node merkle-validation/check-merkle.js merkle-validation/reference/merkle.js
python3 -I merkle-validation/crosscheck.py                              # referência JS × Python
```

## 6. Configuração relevante da rede (anotar a cada rodada)
| Parâmetro | Valor atual | Onde |
|---|---|---|
| `BatchTimeout` | 2 s | `test-network/configtx/configtx.yaml` |
| `MaxMessageCount` | 10 | idem |
| Consenso | Raft (1 orderer) | `network.sh` |
| State DB | `goleveldb` (padrão) / `couchdb` com `-s` | `network.config` |
| Política de endosso | Org1 **e** Org2 (padrão do `deployCC`) | `-ccep` |
| Fabric / CA | 2.5.16 / 1.5.21 | `network.config` |

## 7. Derrubar
```bash
./network.sh down
```

## Checklist de reprodutibilidade (RNF07)
- [ ] `evidence-cc/` versionado, com README e versões
- [ ] `bench.sh` com relógio corrigido
- [ ] Config de rede registada em cada rodada (tabela §6)
- [ ] CSVs com nome padronizado (`results/<data>_<modo>_<config>.csv`)
- [ ] Script de análise rodando sobre os CSVs
- [ ] Máquina descrita (CPU, RAM, SO, Docker)
