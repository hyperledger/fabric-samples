# Requisitos

Legenda de estado: ✅ atendido e evidenciado · 🟡 parcial / sem evidência completa · ⬜ não iniciado.
A coluna **Evidência** diz *onde* está a prova (ou o que falta). Estado em **01/12/2026**.

## Funcionais

| ID | Requisito | Tarefa | Verificação | Estado | Evidência / lacuna |
|---|---|---|---|---|---|
| RF01 | Adquirir eventos de produção da Festo CP Factory via OPC UA (Node-RED) | T3 | Evento da linha chega ao backend | ⬜ | Fluxo Node-RED existente ainda não integrado ao backend; depende de acesso à linha |
| RF02 | Gerar eventos simulados com o mesmo esquema, como alternativa à linha real | T3 | Script gera N eventos válidos | 🟡 | `bench.sh` gera `{station, product, value, opc_ts}` inline; falta script autónomo + esquema formal (JSON Schema) |
| RF03 | Calcular hash SHA-256 do evento e, opcionalmente, assiná-lo na origem | T2/T3 | Hash reproduzível | 🟡 | `sha256sum` sobre string crua; **sem canonicalização** (ver [[Merkle Tree – Validação|Merkle-Tree-Validacao]]); assinatura opcional não iniciada |
| RF04 | Registar evidência on-chain (payload completo) | T3 | `registerEvidenceFull` OK | ✅ | 90+100+500 execuções em `test-network/results_full_*.csv` |
| RF05 | Registar evidência off-chain (hash on-chain, dado em banco/ficheiro) | T3 | `registerEvidenceHash` OK | 🟡 | Hash on-chain ✅ (`results_hash_*.csv`); **armazenamento off-chain do dado ainda não implementado** (só o bundle do Merkle) |
| RF06 | Verificar integridade: hash recalculado = registado | T3 | `verifyEvidence` retorna `valid` | ✅ | `results_verify_*.csv` (100 consultas, mediana 44 ms) |
| RF07 | Consultar histórico e existência do registo, com timestamp e org emissora | T3 | Consulta por ID e por produto | 🟡 | Consulta por ID ✅; **por produto** e histórico (`GetHistoryForKey`) não evidenciados; confirmar se o state DB é CouchDB (`-s couchdb`) |
| RF08 | Associar evidências ao DPP do produto (DID ou ID do produto) | T4 | DPP lista suas evidências | ⬜ | Campo `product` (DID) já existe no payload; falta índice e serviço DPP |
| RF09 | Permitir verificação por entidade externa autorizada (leitura e auditoria) | T4 | Org externa verifica sem escrever | ⬜ | Depende de D9 (channels/PDC) e de ACL no chaincode |
| RF10 | Impedir sobrescrita de evidência existente (imutabilidade lógica) | T3 | Segunda escrita com mesmo ID falha | 🟡 | Relatado como OK em [[Semana 1-2 – Rede e Primeiros Testes|Semana-1-2-Rede-e-Testes]]; **falta teste automatizado versionado** (e para `registerBatchRoot`) |
| RF11 | *(Opcional)* Estratégia com private data collection | T2/T4 | Só orgs autorizadas leem o dado | ⬜ | Ver D9 |

## Não funcionais

| ID | Requisito | Métrica | Estado | Resultado / lacuna |
|---|---|---|---|---|
| RNF01 | Latência de escrita | ms médio | ✅ baseline | FULL 2 203 ms · HASH 2 183 ms (média, amostras válidas, n=500 cada) — **dominada por `BatchTimeout: 2s`** |
| RNF02 | Throughput | tx/s sustentado | 🟡 | Medido só em execução **sequencial** (≈0,46 tx/s = 1/latência); não é throughput sustentado. Falta carga concorrente (Gateway/Caliper) |
| RNF03 | Custo de armazenamento | bytes/evento no ledger e no state DB | 🟡 | `bench.sh merkle` mede só o *valor* do state; falta tamanho real de bloco/ledger (envelopes com endorsements e certificados) |
| RNF04 | Tempo de verificação | ms por verificação | ✅ baseline | Consulta on-chain: média 48 ms, p95 71 ms (inclui CLI). Verificação Merkle local: a medir com o MVP |
| RNF05 | Segurança de acesso | Permissionada, identidades por org (MSP), TLS | 🟡 | Herdado do `test-network` (MSP + TLS). Sem identidades de aplicação/ACL no chaincode |
| RNF06 | Integridade e rastreabilidade | Adulteração detectável pelo hash | 🟡 | Princípio demonstrado; falta teste de adulteração ponta a ponta documentado |
| RNF07 | Reprodutibilidade | Scripts, versões e configuração documentados | 🟡 | `bench.sh` + CSVs versionados; **faltam chaincode e Merkle no repo**; ver [[Guia de Reprodução|Guia-de-Reproducao]] |
| RNF08 | Escalabilidade | Carga paralela crescente e volume de registos | ⬜ | Plano em [[Semana 3-4 – Plano e Próximos Passos|Semana-3-4-Plano]] |
| RNF09 | Interoperabilidade | Esquema do DPP compatível com Hulea et al. (Product, Material etc.) | ⬜ | Decisão D4 (Hulea × AAS) |

## Restrições e premissas
- Os resultados valem para a configuração testada (2 orgs, máquina única).
- A blockchain não garante a correção do dado na entrada, só a integridade depois dele.
- Não foi verificado o estado atual dos **atos delegados do ESPR** nem das normas CEN/CENELEC para DPP; **confirmar antes de fixar o modelo de dados**.

## Matriz de rastreabilidade (requisito → tarefa → artefacto)

| Tarefa | Requisitos | Artefacto de saída |
|---|---|---|
| T2 | RF03, RF11, (RNF05, RNF09) | Especificação da arquitetura, modelo de dados, mecanismos de registo/verificação |
| T3 | RF01, RF02, RF04–RF07, RF10 | Protótipo: chaincode + serviço de ancoragem + testes funcionais |
| T4 | RF08, RF09, RF11, RNF01–RNF04, RNF08 | Demonstrador DPP + avaliação comparativa |
| T5 | todos | Documento técnico final |
