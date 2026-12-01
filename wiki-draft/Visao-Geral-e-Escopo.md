# Visão Geral e Escopo

## Proposta
Este trabalho propõe o desenvolvimento de uma abordagem baseada em blockchain para registar e verificar evidências digitais associadas a eventos de produção. As evidências, geradas durante o processo produtivo, são registadas numa blockchain permissionada, permitindo verificar a sua **integridade**, **existência** e **histórico de registo**. A solução é integrada com **Digital Product Passports (DPP)**, permitindo que a informação de produção seja posteriormente **auditada e verificada por entidades externas**. O trabalho inclui um protótipo (nível de software) e a avaliação do desempenho.

**Foco da pesquisa:** Manufacturing-as-a-Service (MaaS) e DPP.

## Pergunta de pesquisa e lacuna
Estudos existentes de DPP com blockchain (Hulea et al., Abreu et al., Illán García et al., de Diego & Gutiérrez-Aguero) demonstram passaportes, gestão de identidade e desempenho de plataforma. Dentro da busca realizada, **nenhum avalia como evidências de produção de uma linha industrial podem ser registadas numa blockchain permissionada e verificadas por entidades externas via DPP, comparando registo on-chain e off-chain em latência, throughput, custo de armazenamento e tempo de verificação.** É essa a lacuna do trabalho. (Referências em [[Referências|Referencias]].)

## Objetivos (plano de trabalho oficial)
1. Desenvolver e avaliar uma abordagem com blockchain permissionada (Hyperledger Fabric) para registar, rastrear e verificar evidências digitais de eventos de produção.
2. Prover mecanismos de verificação de integridade, existência do registo e histórico.
3. Integrar com DPP, associando evidências verificáveis aos produtos e permitindo acesso/auditoria por entidades externas autorizadas.
4. Projetar e implementar um protótipo que adquira eventos de uma linha **Festo CP Factory** (OPC UA) ou de simulação.
5. Avaliar experimentalmente: latência de transação, throughput, custo de armazenamento e tempo de verificação, **comparando on-chain e off-chain**.
6. Avaliar benefícios e limitações de blockchains permissionadas para rastreabilidade e confiança, em particular em MaaS.

## Cronograma (14 semanas)

| Tarefa | Descrição | Semanas | Datas | Resultado esperado |
|---|---|---|---|---|
| T1 | Revisão da literatura e requisitos | 1–2 | 02/11 – 15/11 | Revisão do estado da arte, especificação de requisitos, métricas |
| T2 | Arquitetura da blockchain | 3–4 | 16/11 – 29/11 | Especificação da arquitetura, modelo de dados da evidência, mecanismos de registo/verificação |
| T3 | Desenvolvimento do protótipo | 5–8 | 30/11 – 27/12 | Protótipo funcional: registar, gerir e verificar evidências |
| T4 | Integração com DPP e avaliação experimental | 9–12 | 28/12 – 24/01 | Demonstrador DPP, resultados experimentais, comparação de desempenho |
| T5 | Análise de resultados e documentação final | 13–14 | 25/01 – 07/02 | Documento técnico final e apresentação |

## Restrições e premissas
- Os resultados valem para a **configuração testada (2 organizações, máquina única)**, como nos artigos da literatura.
- A blockchain **não garante a correção do dado na entrada**, só a integridade depois dele — a qualidade da evidência tem de ser tratada na origem (assinatura do dispositivo, VCs).
- A linha Festo CP Factory pode não estar disponível a tempo: **simulação com o mesmo esquema de eventos** é o plano B (RF02).

## Contexto MaaS (Manufacturing as a Service)
No fluxo MaaS, um cliente pede serviços de manufatura, recebe propostas de várias empresas, aceita uma e o compromisso é registado; durante a produção, a **evidência de manufatura** é registada na blockchain e usada para gerar o **DPP**.

```mermaid
sequenceDiagram
    participant C as Cliente
    participant A as Empresa A (oferece X)
    participant B as Empresa B (oferece X)
    participant D as Empresa C (oferece Y)
    participant BC as Blockchain
    C->>A: 1. request (serviço X e Y)
    C->>B: 1. request
    C->>D: 1. request
    A-->>C: 2. propose
    B-->>C: 2. propose
    D-->>C: 2. propose
    C->>C: 3. analisa propostas
    C->>A: 4. aceita proposta
    C->>BC: 5. compromisso registado
    A->>BC: 6. evidência de manufatura
    D->>BC: 6. evidência de manufatura
    BC-->>C: geração do DPP
```

> Fonte: figura do documento *general-vision* (fluxo MaaS com AAS por empresa). O Asset Administration Shell (AAS) de cada empresa é candidato a modelo de dados do DPP — ver [[Decisões e Riscos|Decisoes-e-Riscos]] (D4).
