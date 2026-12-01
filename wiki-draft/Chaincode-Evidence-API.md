# Chaincode `evidence` – API e Modelo de Dados

> ⚠️ O código do chaincode `evidence` **não está versionado** neste repositório. A tabela "Existente" foi **inferida das chamadas do `test-network/bench.sh`**. A seção "Proposta (T2)" é um rascunho para decisão — não reflete código existente.

## Existente (inferido do `bench.sh`)

| Função | Tipo | Argumentos | Uso no benchmark | Requisito |
|---|---|---|---|---|
| `registerEvidenceFull` | invoke | `id`, `productDid`, `payloadJSON` | modo `full` | RF04 |
| `registerEvidenceHash` | invoke | `id`, `productDid`, `sha256Hex`, `metadataJSON` | modo `hash` | RF05 |
| `verifyEvidence` | query | `id`, `hashHex` → `valid`? | modo `verify` | RF06 |
| `registerBatchRoot` | invoke | `batchId`, `rootHex`, `count`, `windowJSON {start,end}` | modo `merkle` | RF05 (variante em lote) |
| `getBatchRoot` | query | `batchId` | medição de bytes no modo `merkle` | RF07 |

Canal `mychannel`, chaincode `evidence`, invocações endossadas por **Org1 e Org2** (`peer0:7051` e `peer0:9051`).

### Lacunas frente aos requisitos
| Função em falta | Requisito |
|---|---|
| `getEvidence(id)` — devolve registo + `txId`, timestamp da transação, MSP emissor | RF07 |
| `getEvidenceHistory(id)` (`GetHistoryForKey`) | RF07 |
| `queryByProduct(productDid)` — requer CouchDB (`-s couchdb`) ou chave composta | RF07, RF08 |
| `linkEvidenceToDPP(productDid, evidenceId \| batchId)` | RF08 |
| Verificação para org externa **somente leitura** (ACL por MSP/atributo) | RF09 |
| Variante com **private data collection** | RF11 |
| Teste automatizado: segunda escrita com o mesmo ID **falha** | RF10 |

## Proposta (T2) — modelo de dados da evidência

### Evento de produção (off-chain)
```json
{
  "schemaVersion": "1.0",
  "id": "ev-<epoch>-<n>",
  "type": "station.operation",
  "product": { "did": "did:example:p12", "serial": "SN-000123" },
  "station": { "id": "S3", "did": "did:example:station-s3" },
  "payload": { "value": 4821, "unit": "mm" },
  "opcua": { "nodeId": "ns=2;s=...", "sourceTimestamp": "2026-12-01T10:00:00.123Z", "statusCode": "Good" },
  "seq": 1234,
  "prevHash": "<hex|null>",
  "signature": { "alg": "EdDSA", "kid": "did:example:station-s3#key-1", "value": "<base64url>" }
}
```
- **`id`** único e estável (chave de imutabilidade lógica — RF10).
- **`product.did`** liga ao DPP (RF08). **`station.did`** identifica o dispositivo que assina.
- **`seq` + `prevHash`** por dispositivo: detecta omissão/reordenação de eventos (completude).
- **Hash do evento** = SHA-256 do **JSON canónico (RFC 8785)**; a assinatura cobre o evento **sem** o campo `signature`.
- Esquema formal a escrever como **JSON Schema** (usado por RF02 para gerar eventos válidos).

### Estado on-chain (proposta)
| Chave | Valor | Escrita por |
|---|---|---|
| `EV~<id>` | `{id, productDid, hash, algo:"sha256", meta, mspId, txId, txTimestamp}` | `registerEvidenceHash` |
| `EVFULL~<id>` | `{id, productDid, payload, mspId, txId, txTimestamp}` | `registerEvidenceFull` |
| `BATCH~<batchId>` | `{batchId, root, count, window, scheme:"rfc6962-sha256", mspId, txId, txTimestamp}` | `registerBatchRoot` |
| `PROD~<productDid>~<batchId>` | `{batchId}` (índice) | `registerBatchRoot` (se D8 optar por índice on-chain) |

`mspId`, `txId` e `txTimestamp` vêm do **stub** (`GetCreator`, `GetTxID`, `GetTxTimestamp`) — nunca do cliente.

### Erros esperados (para os testes)
| Situação | Resultado |
|---|---|
| `id`/`batchId` já existe | erro `already exists` (RF10) |
| `hash`/`root` não é 64 hex minúsculos | erro de validação |
| `count` ≤ 0 ou janela inválida | erro de validação |
| `verifyEvidence` com hash diferente do registado | `valid = false` (não é erro) |
| `verifyEvidence` com `id` inexistente | `not found` |
| invocador sem permissão | erro de ACL |

## Interação com o DPP (a detalhar em T2/T4)
O serviço DPP guarda, por produto, **referências** (`evidenceId` ou `(batchId, índice, caminho)`) e **não** o dado cru. O consumidor externo obtém evento + prova do armazenamento off-chain e consulta a âncora na Fabric — fluxo em [[Merkle Tree – Validação|Merkle-Tree-Validacao]] §4. O esquema do DPP deve ser compatível com o modelo de Hulea et al. (RNF09) e avaliar o mapeamento para **AAS** (decisão D4 em [[Decisões e Riscos|Decisoes-e-Riscos]]).
