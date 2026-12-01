# Decisões e Riscos

## Registo de decisões

| ID | Decisão | Estado | Escolha / proposta | Alternativas | Consequência |
|---|---|---|---|---|---|
| D1 | Plataforma de blockchain | ✅ Decidida | **Hyperledger Fabric** (identidades por org com MSP/CA, channels, PDC, Raft sem gás) | Ledgers públicos | Sem DID nativo → exige D3 |
| D2 | Estratégia de registo | ✅ Decidida (comparar) | Comparar **FULL × HASH × MERKLE** como núcleo experimental | — | Define o plano de avaliação (E1–E7) |
| D3 | Método de DID/VC e assinatura | ⬜ **Aberta** | Arquitetura atual: **IOTA Identity** (DID + VC) | `did:web`; DID registry em chaincode; Hyperledger Identus/Aries | Impacta RF03, RF09 e o esforço de T3. Caminho mínimo sugerido: `did:web` ou IOTA Identity só para assinar; ancoragem na IOTA fica como extensão |
| D4 | Modelo de dados do DPP | ⬜ **Aberta** | Compatível com **Hulea et al.** (Product, Material…) — RNF09 | **AAS (IDTA)**, esquemas ESPR/CEN-CENELEC | Confirmar status dos atos delegados do ESPR antes de fixar |
| D5 | Agents de AI | ⬜ Aberta | **Fora do escopo avaliado**; só leitura/análise/rascunho, humano aprova | Incluir "Verificador" como prova de conceito | Evita risco de escopo (R2) |
| D6 | Serialização para hash | 🟡 Proposta | **JSON canónico (RFC 8785)** antes do SHA-256 | JSON.stringify cru | RF03 reproduzível entre produtores |
| D7 | Esquema da Merkle tree | 🟡 Proposta | **RFC 6962** (prefixos 0x00/0x01, sem duplicar folha) | Esquema simples | Ver [[Merkle Tree – Validação|Merkle-Tree-Validacao]] |
| D8 | Agrupamento do lote e consulta por produto | ⬜ **Aberta** | Proposta: lote **por ensaio/produto** + janela máxima | Só janela de tempo + índice off-chain/on-chain | RF07, RF08 |
| D9 | Acesso seletivo a parceiros | ⬜ **Aberta** | Proposta: **canal por relação** + **PDC** para dado sensível | Canal único + ACL no chaincode | RF09, RF11; custo operacional |
| D10 | State DB | 🟡 A confirmar | **CouchDB** se houver consulta por produto | LevelDB (padrão, mais rápido) | Confirmar o usado nos benchmarks |

## Riscos

| ID | Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|---|
| R1 | **Atraso de calendário**: T2 passou do prazo e T3 já começou | Alta | Médio | Priorizar P0 em [[Semana 3-4 – Plano e Próximos Passos|Semana-3-4-Plano]]; entregar T2 em paralelo com T3 |
| R2 | **Expansão de escopo** (IOTA como âncora, agents, AAS, Catena-X) além do plano T1–T5 | Média | Alto | Marcar como extensão; só entram após T3/T4 cumpridos |
| R3 | **Benchmarks inválidos** (relógio com negativos; baseline injusta) | Alta (já ocorreu) | Alto | Corrigir `bench.sh`; baseline concorrente; repetições e IC — [[Benchmarks – Metodologia e Resultados|Benchmarks]] |
| R4 | **Código fora do repositório** (`evidence-cc/`) → resultados não reprodutíveis | Alta (já ocorreu) | Alto | Versionar e documentar versões — RNF07 |
| R5 | **Acesso à linha Festo** indisponível ou OPC UA sem segurança (`SecurityMode None`) | Média | Médio | Simulação com o mesmo esquema (RF02); isolar rede OT; testar `SignAndEncrypt` |
| R6 | **Generalização limitada** (2 orgs, máquina única) | Certa | Baixo | Declarar como premissa; descrever claramente a configuração |
| R7 | **Dado falso na origem** (a blockchain não valida a entrada) | Média | Alto | Assinatura do dispositivo (DID/VC); modelo de ameaças (dado falsificado, chave de device comprometida, agent malicioso) |
| R8 | **Regulação do DPP mudando** (atos delegados ESPR, normas CEN/CENELEC) | Média | Médio | Verificar antes de fixar o modelo; manter camada de mapeamento |
| R9 | **Mudanças de modo/permissão em massa no Git** (152 ficheiros `755 → 644`, incl. `network.sh`) | Já ocorreu | Médio | Ver nota abaixo |

### Nota sobre R9 (higiene do repositório)
O commit `ba37499` alterou o **modo de ficheiro** de 152 ficheiros de `100755` para `100644` — incluindo `test-network/network.sh`, `test-network/scripts/*.sh`, `ci/scripts/*.sh` e vários `gradlew` — além de uma mudança de espaço em branco em `token-erc-20/chaincode-go/token_erc_20.go`. Isso é típico de commit feito em Windows/NTFS. **Efeito:** num clone em Linux/macOS, `./network.sh` deixa de ser executável. Correção sugerida:

```bash
git config core.fileMode true
git diff --summary 5789681 HEAD | grep "mode change 100755 => 100644" | awk '{print $NF}' | xargs git update-index --chmod=+x
git commit -m "restore executable bits"
```

## Questões em aberto (para os orientadores)
1. D3: qual método de DID/VC é o caminho mínimo aceitável?
2. D5: agents e IOTA como âncora entram na avaliação ou ficam como trabalho futuro?
3. D8: lote por janela ou por ensaio/produto?
4. Existe janela de acesso à linha Festo e permissão para testar OPC UA com `SignAndEncrypt`?
