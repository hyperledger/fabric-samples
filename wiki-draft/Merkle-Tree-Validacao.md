# Merkle Tree – Validação

Commit avaliado: `ba37499` — *add: Merkle tree implemented MVP* (18/11/2026).

## 1. Veredito

| Pergunta | Resposta |
|---|---|
| A **abordagem** (ancorar a raiz de um lote, provas off-chain) serve ao contexto MaaS + DPP? | **Sim**, com 4 ressalvas de design (§3). |
| O **código** do MVP foi validado? | **Não foi possível — o código não está no repositório.** O `bench.sh` chama `../../evidence-cc/merkle.js` e usa o chaincode `evidence` (`registerBatchRoot`, `getBatchRoot`), ambos **fora do repo** (`git ls-files` só mostra `bench.sh`, CSVs e `.gitignore` com `/merkle-batches/`). |
| O que foi feito então? | (a) revisão da *interface* e do uso no `bench.sh`; (b) critérios de correção para o contexto (§2); (c) **harness de testes caixa-preta** pronto para rodar contra o seu `merkle.js` (§5); (d) implementação de referência verificada em duas linguagens. |
| Próximo passo | **Versionar `evidence-cc/` (chaincode + `merkle.js`)** e rodar `node merkle-validation/check-merkle.js <caminho>/merkle.js`. |

## 2. Critérios de correção (checklist para o código)

| # | Critério | Por quê | Como o harness verifica |
|---|---|---|---|
| C1 | **Serialização canónica** do evento antes do hash (ex.: JCS, RFC 8785) | RF03 exige hash reproduzível. O `bench.sh` produz JSON via `jq`; Node-RED ou outro cliente pode serializar com chaves em outra ordem → hash diferente para o *mesmo* evento | Reordena chaves e compara raízes (**WARN** se mudar) |
| C2 | **Separação de domínio** folha/nó: `folha = H(0x00‖dado)`, `nó = H(0x01‖L‖R)` (RFC 6962) | Sem prefixos, um nó interno pode ser apresentado como folha (*second preimage*) | Heurística: compara a raiz de 1 evento com candidatos conhecidos (**WARN** se sem prefixo) |
| C3 | **Nó ímpar sem duplicar a folha** (RFC 6962: dividir em `k` = maior potência de 2 < n) | Com duplicação, `[a,b,c]` e `[a,b,c,c]` têm a **mesma raiz** (família CVE-2012-2459): um lote "prova" o mesmo que outro | `[a,b,c]` vs `[a,b,c,c]`, n = 3, 5, 7 (**FAIL** se iguais) |
| C4 | Raiz muda com **qualquer** alteração de id, produto ou valor em qualquer posição | RNF06 — adulteração detectável | Altera 1 campo em 5 posições × 3 campos (**FAIL**) |
| C5 | Adicionar/remover evento muda a raiz | Completude do lote | n, n+1, n−1 (**FAIL**) |
| C6 | Rejeitar **ids duplicados** no lote | Evita lotes ambíguos e provas duplicadas | Coberto por C3 |
| C7 | Determinismo | Reprodutibilidade (RNF07) | Duas execuções, mesma raiz (**FAIL**) |
| C8 | Verificação **recalcula a folha a partir do evento** e **compara com a raiz on-chain** (não com a raiz do bundle) | Senão o verificador confia no próprio ficheiro off-chain, que é justamente o que se quer desconfiar | `benchmark` com raiz errada deve resultar diferente (**WARN** se a saída for igual) |
| C9 | Validar `index < tree_size` e tamanho do caminho exato | Evita provas malformadas | Revisão de código |
| C10 | Hashes comparados em tempo constante / formato hex minúsculo de 64 chars | Higiene; evita falsos negativos por *case* | Raiz com `^[a-f0-9]{64}$` (**FAIL**) |

## 3. Adequação ao contexto e lacunas de design

### 3.1 O que o Merkle resolve
- **Throughput de ancoragem**: N eventos numa transação (amortiza o `BatchTimeout`) — ver [[Benchmarks – Metodologia e Resultados|Benchmarks]].
- **Custo on-chain constante** por lote (32 B de raiz + contagem + janela), independente do tamanho dos eventos.
- **Verificação por terceiros**: um auditor recebe `(evento, caminho, batchId)` e a raiz, e refaz o cálculo em O(log n) — **sem aceder a dados de outros eventos**.

### 3.2 Lacunas (ressalvas)
1. **Consulta por produto (RF07/RF08).** Com só a raiz na chain, *"liste as evidências do produto X"* não é respondível on-chain. No `bench.sh`, cada lote mistura 20 produtos (`i%20`). Opções **[ABERTO – D8]**: (a) lotes **por produto/ensaio** (como a visão geral propõe: "agrupa por ensaio ou janela"); (b) índice off-chain `produto → (batchId, índice)`; (c) chaincode grava chave composta `produto~batchId` no registo do lote. O DPP precisa de (b) ou (c) para listar suas evidências.
2. **Completude e omissão.** A árvore prova que um evento *está* no lote, **não** que nenhum evento foi omitido antes de montar o lote (quem ancora escolhe o conteúdo). Mitigações: **número de sequência por dispositivo** e/ou **cadeia de hashes** (`prev_hash`) dentro do evento; `count` on-chain conferido contra o bundle.
3. **Origem do dado.** A Merkle prova integridade pós-ancoragem, não autoria nem correção na entrada. A **assinatura do dispositivo (DID/VC)** deve estar **dentro** da folha, para que a prova inclua a autoria (RF03 "assinar na origem"). Premissa já registada em [[Visão Geral e Escopo|Visao-Geral-e-Escopo]].
4. **Atraso até ancorar.** O primeiro evento do lote só é ancorado quando o lote fecha. Definir **política de fechamento** (tamanho *ou* tempo, o que ocorrer primeiro) e reportá-la como latência *do evento*, não só da transação.

### 3.3 Requisitos para o chaincode `registerBatchRoot`
- **Imutabilidade (RF10):** falhar se `batchId` já existe (`GetState` antes de `PutState`) — com teste automatizado.
- **Validação de entrada:** `root` = 64 hex, `count` > 0, janela com `start ≤ end`.
- **Timestamp e emissor confiáveis:** usar `stub.GetTxTimestamp()` e a identidade da invocação (MSP/cert) — **não** a janela informada pelo cliente — para "timestamp e org emissora" (RF07). Nunca `time.Now()` no chaincode (quebra o determinismo do endosso).
- **ACL:** só orgs/roles autorizados escrevem; leitores externos só leem (RF09).
- **Eventos de chaincode** (`SetEvent`) ao registar, para o serviço DPP ouvir ancoragens.

## 4. Protocolo de verificação por terceiros (proposta)

```mermaid
sequenceDiagram
    participant DPP as DPP do produto
    participant V as Verificador externo
    participant FAB as Fabric (read-only)
    DPP->>V: evento + caminho de Merkle + batchId (+ recibo de ancoragem assinado)
    V->>V: canonicaliza evento → folha = H(0x00‖evento)
    V->>V: refaz o caminho até a raiz
    V->>FAB: getBatchRoot(batchId)
    FAB-->>V: root, count, janela, org emissora, txId/bloco
    V->>V: compara raiz recalculada com a on-chain (+ confere count/index)
    V-->>DPP: válido / inválido
```

Para a variante **sem acesso à rede** (ideia "verificador externo sem nó Fabric"), o DPP inclui um **recibo de ancoragem** (`batchId, root, txId, blockNumber, channel`) assinado pela org emissora (VC). O verificador confia na assinatura em vez de consultar a chain — com o trade-off de confiança explícito.

## 5. Harness de validação (`merkle-validation/`)

```
merkle-validation/
├── check-merkle.js        # testes caixa-preta; funciona com QUALQUER merkle.js com a CLI do bench.sh
├── crosscheck.py          # verifica a referência em Python (raiz, caminhos, vetores RFC 6962)
└── reference/merkle.js    # implementação de referência (RFC 6962 + JSON canónico)
```

Interface assumida (a mesma do `bench.sh`):

```
node merkle.js build <batchId> <events.json> <bundle.json> <start> <end>   # stdout: JSON com "root"
node merkle.js benchmark <bundle.json> <root> <N>                          # stdout: JSON com "average_us"
```

```bash
# validar o seu MVP
node merkle-validation/check-merkle.js ../evidence-cc/merkle.js
# autoteste do harness
node merkle-validation/check-merkle.js merkle-validation/reference/merkle.js
python3 -I merkle-validation/crosscheck.py
```

**Resultados da verificação do próprio harness (executados nesta sessão):**

| Alvo | FAIL | WARN | Leitura |
|---|---|---|---|
| `reference/merkle.js` | 0 | 0 | Passa em todos os critérios |
| Implementação ingênua *(duplica folha ímpar, sem prefixo, `JSON.stringify` cru)* | **3** | 3 | Reprova C3 (n = 3, 5, 7), alerta C1, C2 e C8 → o harness **discrimina** |
| `crosscheck.py` (n = 1, 2, 3, 5, 8, 13, 100, 257) | — | — | Raízes e caminhos de auditoria **idênticos** JS × Python; vetores RFC 6962 (árvore vazia e folha vazia) OK |

> O esquema ingênuo é o que um MVP costuma ter; é possível que o `merkle.js` do projeto já esteja correto. **Só o harness, rodado sobre o código real, responde.**

## 6. Plano de ação
1. Commitar `evidence-cc/` (chaincode + `merkle.js` + README) — resolve também RNF07.
2. Rodar o harness; corrigir qualquer **FAIL**; decidir sobre os **WARN** (C1/C2 recomendados).
3. Adicionar teste de imutabilidade e de entrada inválida para `registerBatchRoot` (RF10).
4. Decidir o agrupamento do lote (D8) e o índice por produto (RF07/RF08).
5. Medir storage real (RNF03) e a baseline concorrente antes de comparar — [[Benchmarks – Metodologia e Resultados|Benchmarks]].
