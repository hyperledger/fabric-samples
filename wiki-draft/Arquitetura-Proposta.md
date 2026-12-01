# Arquitetura Proposta

> **Versão v0.2 (visão geral)** — rascunho de T2. Itens marcados **[ABERTO]** dependem de decisão registada em [[Decisões e Riscos|Decisoes-e-Riscos]].

## Resumo
Arquitetura de DPP para manufatura robótica baseada em **Hyperledger Fabric** (blockchain permissionada) com **IOTA Identity** (DID + Verifiable Credentials) como mecanismo de **assinatura digital e governança do ciclo de vida do produto**, com **controle de acesso seletivo a parceiros via channels**.

**Princípio central:** os dados completos ficam **off-chain**; a ledger guarda **hashes, identidades e permissões**. A blockchain prova integridade e ordem *depois* do registo — não a correção na origem.

## Camadas

```mermaid
flowchart TB
    subgraph EDGE["Chão de fábrica e Edge"]
        L["Linha Festo CP Factory<br/>5 estações · OPC UA :4840<br/>RFID e sensores"] -->|OPC UA| G["Gateway edge (Node-RED)<br/>valida · normaliza · assina com DID<br/>buffer local"]
    end
    subgraph PLAT["Plataforma do fabricante (off-chain)"]
        D[("Dados do ensaio<br/>séries temporais e ficheiros")]
        A["Serviço de ancoragem<br/>hash / Merkle root por lote"]
        P["Serviço DPP<br/>JSON-LD · AAS?"]
    end
    subgraph TRUST["Camada de confiança"]
        F["Hyperledger Fabric<br/>rede permissionada · 2–3 orgs<br/>chaincode · channels · private data"]
        I["IOTA Identity<br/>DID + VC (e Notarization — opcional)"]
    end
    subgraph CONS["Consumo e verificação"]
        O["Organizações B/C e auditor"]
        V["Verificador externo<br/>valida hash e DID sem nó Fabric"]
        AG["Agents de AI (futuro)<br/>só leitura/análise/rascunho"]
    end
    G -->|MQTT/TLS| D
    D --> A
    A -->|hash / raiz| F
    A -.->|âncora opcional| I
    D --> P
    P -->|API do DPP, acesso por papel| O
    F -.->|consulta| O
    F -.-> V
    I -.-> V
    P <--> AG
```

| Camada | Componentes | Responsabilidade |
|---|---|---|
| **Edge** | Linha CP Factory, gateway Node-RED, buffer local | Adquirir eventos OPC UA, validar, **assinar com a chave do dispositivo (DID do device)**, tolerar quedas de rede |
| **Ingestão / off-chain** | Broker MQTT, TimescaleDB, object storage, **serviço de ancoragem** | Guardar dados completos; agrupar leituras por ensaio/janela; calcular hash ou **raiz de Merkle** |
| **Hyperledger Fabric** | Chaincode (regras e ACL), ledger, Fabric CA + MSP, orderers | Registar âncoras, impedir sobrescrita, identificar a org emissora, separar visibilidade (channels / PDC) |
| **Identidade e DPP** | Serviço DPP, Verifiable Credentials, DID registry, resolver/QR | Montar o passaporte a partir dos dados off-chain; **integridade vem do hash ancorado, autoria vem das VCs** |
| **Agents de AI** *(futuro)* | Conformidade, Verificador, Analítico, Humano | Cada agent com DID e permissões mínimas; ação crítica exige aprovação humana |

## Fluxo de ponta a ponta
1. A máquina expõe dados por **OPC UA seguro**. O Node-RED valida, **assina com a chave do dispositivo** e guarda num buffer local antes de enviar.
2. O broker MQTT entrega os dados completos à **TimescaleDB** e ao object storage. O **serviço de ancoragem** agrupa as leituras por ensaio ou janela de tempo e calcula o hash (ou a raiz da Merkle tree).
3. O **chaincode grava na Fabric só** o hash/raiz, o ID do ensaio/lote, o ID do device e as permissões. **Os dados completos nunca vão para a chain.**
4. O **serviço DPP** monta o passaporte a partir dos dados off-chain. Integridade = hash ancorado; autoria = Verifiable Credentials.
5. *(Futuro)* Os agents leem dados off-chain e hashes on-chain, e escrevem na chain com identidade própria.

## Estratégias de registo comparadas (núcleo experimental)

| Estratégia | Na chain | Fora da chain | Prova de integridade |
|---|---|---|---|
| **FULL** (`registerEvidenceFull`) | payload completo | — | leitura direta do state |
| **HASH** (`registerEvidenceHash`) | SHA-256 do evento + metadados mínimos | evento completo | recalcular hash e comparar |
| **MERKLE** (`registerBatchRoot`) | **uma raiz por lote** (+ contagem e janela) | eventos + provas de inclusão | recalcular o caminho até a raiz (O(log n)) |

Detalhes e riscos de cada uma em [[Merkle Tree – Validação|Merkle-Tree-Validacao]] e [[Chaincode Evidence – API|Chaincode-Evidence-API]].

## Controle de acesso seletivo
O requisito é permitir que **parceiros específicos** vejam **apenas** o que lhes diz respeito (RF09, RF11). Há dois mecanismos na Fabric, com trade-offs distintos **[ABERTO – D9]**:

| Mecanismo | Quando usar | Custo |
|---|---|---|
| **Channels** (ledger separada por grupo de orgs) | parceria estável entre poucas orgs; isolamento forte | um ledger/canal por grupo; mais peers e configuração |
| **Private data collections** | mesmo canal, dado sensível só para um subconjunto; **hash fica visível no canal** | menor overhead; o hash público pode vazar existência/metadados |

Proposta de partida para T2: **um canal por relação fabricante↔parceiro** (ex.: `mfg-partnerB`) para evidências de produção; **PDC** para dados comerciais sensíveis dentro do canal. Validar com os orientadores.

## Identidade e assinatura
- A **assinatura** vem das chaves ligadas aos DIDs (dispositivo, organização, laboratório). O **DPP não é a assinatura**; é o produto de dados que agrega tudo.
- As **VCs** dizem *quem atesta o quê* (ex.: "este laboratório certifica este ensaio").
- A Fabric **não tem método DID nativo**. Caminhos **[ABERTO – D3]**:
  1. **IOTA Identity** (DID + VC) — escolha atual da arquitetura;
  2. `did:web` para orgs e dispositivos — simples e pragmático;
  3. DID registry próprio em chaincode — contribuição de pesquisa mais original;
  4. Hyperledger Identus/Aries.

## Premissas e escopo (da visão geral v0.2)
1. Dados completos ficam off-chain; ledgers guardam hashes, identidades e permissões.
2. A linha tem 5 estações OPC UA **hoje sem segurança** (`SecurityMode None`): isolar a rede OT e testar `SignAndEncrypt` nos PLCs.
3. O DPP cobre o ensaio e a máquina: um DID por estação e um registo por ensaio (produto dPRO).
4. Pergunta de pesquisa complementar: **Fabric isolada vs IOTA isolada vs híbrida**, comparando latência, custo, privacidade e confiança.
5. Agents (futuro): só leitura, análise e rascunho; sem acesso à máquina; humano aprova; LLM local por defeito.

> ⚠️ O plano de trabalho oficial (T1–T5) cobre **Fabric + evidências + DPP + comparação on/off-chain**. IOTA como âncora, agents e dataspaces (Catena-X/EDC) são **extensões**: manter fora do caminho crítico até T3/T4 estarem entregues. Ver [[Decisões e Riscos|Decisoes-e-Riscos]] (R2).

## Referências de apoio
- IOTA – showcase ORobO (DPP): https://www.iota.org/learn/showcases/orobo
- IOTA – showcase objectID (identidade à prova de adulteração para produtos físicos): https://www.iota.org/learn/showcases/objectID
- Ideias de aprofundamento: AAS (IDTA), Catena-X / Eclipse Dataspace Connector, delegação de agents por VC, modelo de ameaças (dado falsificado na origem, chave de device comprometida, agent malicioso), verificação por terceiros sem nó da rede.
