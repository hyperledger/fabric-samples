# Semana 1-2 – Rede e Primeiros Testes (T1)

**Tipo:** Design Review · **Período:** 02/11 – 15/11/2026 · **Entregáveis de T1:** revisão do estado da arte, requisitos, métricas de avaliação.

## Objetivo prático
Criar uma **mini-blockchain Hyperledger Fabric** no computador, com duas "empresas" fictícias (Org1 e Org2), e comparar **duas formas de registar um evento de produção**:

- **FULL** — guarda o evento inteiro na blockchain.
- **HASH** — guarda só uma "impressão digital" (hash SHA-256) do evento. Se alguém alterar qualquer coisa, o hash muda, evidenciando a fraude.

## Topologia (test-network)

```mermaid
flowchart TB
    subgraph ORD["Orderer Organization"]
        CAO["ca_orderer"]
        O["orderer.example.com"]
    end
    subgraph ORG1["Peer Organization (Org1)"]
        CA1["ca_org1"]
        P1["peer0.org1.example.com"]
    end
    subgraph ORG2["Peer Organization (Org2)"]
        CA2["ca_org2"]
        P2["peer0.org2.example.com"]
    end
    CH(("mychannel"))
    O --- CH
    P1 --- CH
    P2 --- CH
```

| Conceito | Papel |
|---|---|
| **Org1 / Org2** | Organizações participantes da blockchain |
| **Peer** | Mantém uma cópia do ledger e executa chaincodes |
| **Orderer** | Organiza e distribui os blocos de transações |
| **Channel (`mychannel`)** | Ambiente privado de comunicação e partilha de ledger entre participantes |
| **State DB** | Banco de estado usado pelos peers (`goleveldb` por defeito; `couchdb` com `-s couchdb`, necessário para consultas ricas) |

Referência de apoio: *Add a peer to an organization in test-network (Fabric v2.2)* — https://kctheservant.medium.com/add-a-peer-to-an-organization-in-test-network-hyperledger-fabric-v2-2-4a08cb901c98

## Comandos do `network.sh` (resumo)

| Modo | Função |
|---|---|
| `prereq` | Instala binários e imagens Docker do Fabric |
| `up` | Sobe orderer e peers, sem canal |
| `up createChannel` | Sobe a rede com um canal |
| `createChannel` | Cria e junta a um canal já com a rede ativa |
| `deployCC` | Implanta um chaincode no canal (por defeito `asset-transfer-basic`) |
| `cc` | Funções de chaincode (`network.sh cc -h`) |
| `down` | Derruba a rede |

Flags relevantes: `-ca` (usar CAs em vez de cryptogen), `-cfssl`, `-bft` (consenso BFT, não disponível na v2.x), `-c <canal>`, `-s <leveldb|couchdb>`, `-r <retries>`, `-d <delay>`, `-verbose`; no `deployCC`: `-ccn`, `-ccl <go|java|javascript|typescript>`, `-ccv`, `-ccs`, `-ccp`, `-ccep`, `-cccg`, `-cci`. Versões por defeito: Fabric **2.5.16**, Fabric CA **1.5.21**. Os defaults ficam em `network.config`.

Exemplos:
```bash
./network.sh up createChannel -ca -c mychannel -s couchdb
./network.sh deployCC -ccn basic -ccp ../asset-transfer-basic/chaincode-javascript/ -ccl javascript
./network.sh deployCC -ccn mychaincode -ccp ./user/mychaincode -ccv 1 -ccl javascript
```

## Experimentos realizados
`test-network/bench.sh` executa N escritas/consultas sequenciais pelo CLI `peer` e grava a latência de cada uma em CSV:

```bash
./bench.sh full 100      # N escritas com payload completo
./bench.sh hash 100      # N escritas só com hash
./bench.sh verify 100    # N verificações (query, sem ordering)
```

Resultados completos, corrigidos e interpretados em [[Benchmarks – Metodologia e Resultados|Benchmarks]].

| Teste | n | Média (válidas) | Mediana | p95 |
|---|---|---|---|---|
| FULL ×100 | 100 (5 inválidas) | 2 147 ms | 2 161 ms | 2 201 ms |
| HASH ×100 | 100 (7 inválidas) | 2 177 ms | 2 177 ms | 2 225 ms |
| FULL ×500 | 500 (27 inválidas) | 2 203 ms | 2 176 ms | 2 249 ms |
| HASH ×500 | 500 (28 inválidas) | 2 183 ms | 2 177 ms | 2 228 ms |
| VERIFY ×100 | 100 | 48 ms | 44 ms | 71 ms |

"Inválidas" = latência negativa por defeito de relógio no script (ver [[Benchmarks – Metodologia e Resultados|Benchmarks]]).

## Conclusões da Semana 1-2
**É possível usar blockchain para registar, de forma confiável, o que aconteceu na fábrica, e ligar isso ao passaporte digital do produto (DPP).**

1. **Funciona?** Sim — registra, impede sobrescrita e verifica.
2. **Quanto tempo demora?** Primeira medida real: ≈ 2,2 s por registo (mediana 2,18 s). Passa a ser dado do trabalho.
3. **Gargalo?** O tempo **não depende do tamanho do dado**; depende da configuração da rede Fabric (**`BatchTimeout: 2s`**, `MaxMessageCount: 10` em `configtx.yaml`). A ancoragem em lote com Merkle tree é a forma de contornar — mas é preciso também testar a baseline com concorrência e `BatchTimeout` reduzido (ver [[Benchmarks – Metodologia e Resultados|Benchmarks]]).

## Ideia: Merkle tree para ancorar lotes
Em vez de registar um evento a cada ~2 s, registar **vários eventos numa única transação**:

1. Calcular o hash de cada evento.
2. Juntar os hashes em pares e calcular o hash de cada par, repetindo até sobrar um só: a **raiz** (impressão digital do lote inteiro).
3. Registar **só a raiz** na blockchain, numa única transação de ~2 s.

Os eventos ficam off-chain (banco ou ficheiro). Para provar que o evento nº 437 é legítimo, mostra-se o evento + poucos hashes auxiliares (a **prova de Merkle**: ~10 hashes para 1 000 eventos); o verificador refaz as contas até a raiz e compara com a on-chain. *Dá mais trabalho, mas é mais eficiente.* → implementação e validação em [[Merkle Tree – Validação|Merkle-Tree-Validacao]].

## Estado do T1
| Atividade de T1 | Estado |
|---|---|
| Revisão de abordagens blockchain para rastreabilidade industrial | ✅ (17 referências — [[Referências|Referencias]]) |
| Análise da arquitetura Hyperledger Fabric | ✅ + rede funcional |
| Requisitos funcionais e não funcionais | ✅ [[Requisitos|Requisitos]] |
| Critérios de avaliação e métricas | ✅ RNF01–RNF04, RNF08 |
