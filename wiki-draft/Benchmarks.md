# Benchmarks – Metodologia e Resultados

Dados brutos: `test-network/results_<modo>_<epoch>.csv` · Script: `test-network/bench.sh` · Análise: `bench-analysis/analyze.py`.

## Ambiente
- Fabric 2.5.16 / CA 1.5.21 (defaults do `network.config`), `test-network` com **Org1 + Org2 + 1 orderer (Raft)**, canal `mychannel`, máquina única.
- Cada transação é endossada por **Org1 e Org2**, enviada ao orderer e aguardada com `--waitForEvent` (latência = invoke até commit).
- Cliente = **CLI `peer`** (um processo por chamada), execução **sequencial**.
- Payload de teste ≈ 100 B: `{"station":"S1..S8","product":"did:example:pN","value":<int>,"opc_ts":"<ISO8601>"}`.

## Resultados (amostras válidas, em ms)

| Modo | Ficheiro | n total | inválidas | média | mediana | p95 | p99 | máx |
|---|---|---|---|---|---|---|---|---|
| FULL | `results_full_1794793540` | 100 | 5 | 2 146,5 | 2 161 | 2 201 | 2 226 | 2 226 |
| FULL | `results_full_1794796349` | 500 | 27 | **2 203,0** | **2 176** | 2 249 | 3 271 | 5 504 |
| HASH | `results_hash_1794793744` | 100 | 7 | 2 176,9 | 2 177 | 2 225 | 2 244 | 2 244 |
| HASH | `results_hash_1794797380` | 500 | 28 | **2 183,2** | **2 176,5** | 2 228 | 3 231 | 5 550 |
| VERIFY (query) | `results_verify_1794796079` | 100 | 0 | **48,2** | **44** | 71 | 84 | 84 |

> Execuções menores/anteriores (`results_full_1794792474`, `results_hash_1794792325`, `results_hash_1794793155`) foram testes de funcionamento; não entram nas conclusões.

Reproduzir a tabela: `python3 -I bench-analysis/analyze.py`.

## ⚠️ Problema de validade nº 1 — latências negativas (≈ 5,5 %)
27 de 500 (FULL) e 28 de 500 (HASH) amostras têm **latência negativa** (de −85 a −168 ms). Isso só é possível se o relógio recuou entre `T0` e `T1`.

- A função `now_ms()` do script lê `/proc/uptime` (`${up/./}0`): **resolução de 10 ms** e, em VMs/WSL2, **não garantidamente monotónico**.
- Efeito: as médias "brutas" ficam **subestimadas** (média incluindo negativos: ≈ 2 048 ms FULL / 2 038 ms HASH, contra 2 203 / 2 183 ms válidas) e os máximos/mínimos espúrios (≥ 5,5 s e 151 ms) provavelmente são o mesmo efeito do relógio.
- O valor "média = 2191,87 / mediana = 2173 / n = 645" da primeira versão desta documentação **não é reproduzível** a partir dos CSVs versionados (FULL+HASH válidos = 473 + 472 = 945 de 1 000). Use as tabelas acima.

**Correção:** trocar a fonte de tempo por `date +%s%3N` (ou `$EPOCHREALTIME` no bash ≥ 5), e fazer o script **abortar/avisar** se `T1 ≤ T0`.

## O que explica ≈ 2,2 s? O `BatchTimeout`
`test-network/configtx/configtx.yaml` (perfil do orderer):

```yaml
BatchTimeout: 2s
BatchSize:
  MaxMessageCount: 10
```

O orderer só corta um bloco quando (a) junta 10 mensagens, (b) atinge o tamanho preferido ou (c) passam **2 s** desde a primeira mensagem pendente. Como o `bench.sh` envia **uma transação de cada vez**, o limite (a) nunca é atingido: **cada transação espera o timer de 2 s**.

| Parcela | Estimativa |
|---|---|
| Timer do orderer (`BatchTimeout`) | **≈ 2 000 ms** |
| Endosso (2 peers) + ordering + validação + commit + evento | ≈ 130–180 ms (2 177 − 2 000 − overhead do CLI) |
| Overhead do CLI `peer` | ≤ ≈ 45 ms (a *query* sem ordering, que também usa o CLI, mediana 44 ms) |

**Consequências**
1. **FULL ≈ HASH** — payload de ~100 B não faz diferença; a diferença **só aparecerá** com payloads maiores (ver plano abaixo). O dado de que "o tempo não depende do tamanho do dado" é verdadeiro **nesta faixa de tamanho**.
2. O número de ≈ 2,2 s é, em grande parte, **um parâmetro do orderer**, não uma propriedade da Fabric. Reportar como "latência da Fabric" sem essa ressalva é enganoso; reportar sempre com a configuração (`BatchTimeout`, `MaxMessageCount`).
3. O comentário no `bench.sh` ("overhead do CLI ~centenas de ms") **superestima**: a query leva ~44 ms no total.
4. **Throughput sequencial = 1 / latência ≈ 0,46 tx/s** — não é o throughput da rede (RNF02). Com envio concorrente, até 10 tx compartilham um bloco/2 s.

## Cuidado ao comparar Merkle × por-evento
A ancoragem em lote **amortiza** os 2 s sobre N eventos (lote de 100 → ≈ 45 eventos/s sequenciais contra ≈ 0,45), mas:

- **Não reduz** a latência de *cada transação* (continua ≈ 2,2 s).
- **Aumenta** a latência *do evento* até estar ancorado: tempo de encher o lote + ≈ 2,2 s.
- A baseline "justa" é **por-evento com concorrência e `BatchTimeout` ajustado** (ex.: 200 ms), não o CLI sequencial com timer de 2 s. Sem isso, o ganho do Merkle fica superestimado.

## Problemas de validade adicionais no `bench.sh`
| # | Observação | Ação |
|---|---|---|
| 2 | Modo `merkle`: o tempo total e o "throughput eventos/s" **incluem a geração dos eventos** (2 × `jq` por evento) e o build do Merkle, misturando custo do gerador com custo da estratégia | Pré-gerar eventos (RF02) e cronometrar só *build + invoke* |
| 3 | "Armazenamento on-chain" do modo `merkle` = tamanho do JSON devolvido por `getBatchRoot` (**só o valor do state**) | Medir o ledger real: tamanho dos ficheiros de bloco do peer / `peer channel fetch` + tamanho do state DB (RNF03). O envelope de cada tx (endossos + certificados X.509) costuma dominar o payload |
| 4 | "Armazenamento off-chain" do Merkle inclui **todas as provas pré-computadas** no bundle (≈ n·log₂n·64 B em hex) | Guardar eventos + hashes das folhas e **calcular as provas sob demanda** |
| 5 | O modo `hash` não grava o dado em nenhum armazenamento off-chain | Incluir o custo/tempo do armazenamento off-chain (RF05) |
| 6 | `verify-merkle` mede um loop em processo, **sem** consultar a raiz on-chain | Reportar *consulta da raiz (~48 ms)* + *verificação local do caminho (µs)* separadamente |
| 7 | CSV do `verify-merkle` tem uma única linha (média) | Gravar distribuição (p50/p95) |
| 8 | Sem aquecimento (warm-up), repetições independentes ou intervalo de confiança | ≥ 30 repetições por cenário; descartar as primeiras tx; reportar média ± IC95 e p95/p99 |

## Plano de experimentos (RNF01–RNF04, RNF08) — para T3/T4

| Experimento | Variável | Valores | Mede |
|---|---|---|---|
| E1 `BatchTimeout` | tempo do orderer | 2 s, 500 ms, 200 ms, 50 ms | latência de escrita |
| E2 Concorrência | clientes paralelos (Gateway/Caliper) | 1, 5, 10, 20, 50 | throughput sustentado, latência p95 |
| E3 Tamanho do payload | bytes do evento | 0,1 / 1 / 10 / 100 KB | latência, bytes no ledger e no state DB (FULL vs HASH vs MERKLE) |
| E4 Tamanho do lote (Merkle) | eventos por lote | 10, 100, 1 000 | eventos/s, latência até ancoragem, bytes por evento |
| E5 Verificação | n de eventos no lote | 10 … 100 000 | tempo da prova e tamanho do caminho (O(log n)) |
| E6 Volume | registos acumulados | 10³ … 10⁶ | latência de query e crescimento do ledger/state DB |
| E7 Fault/adulteração | alterar 1 campo do dado off-chain | — | taxa de detecção (deve ser 100 %) |

Ferramentas: `fabric-gateway` (Node/Go) para carga concorrente; Hyperledger Caliper como alternativa. Documentar versões e configuração em cada rodada (RNF07).
