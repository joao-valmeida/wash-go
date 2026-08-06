# Wash & Go — Sistema de Lavanderia Automatizada (SDD Case Study)

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-404D59?style=for-the-badge)
![Prisma](https://img.shields.io/badge/Prisma-3982CE?style=for-the-badge&logo=Prisma&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-07405E?style=for-the-badge&logo=sqlite&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)

> **Projeto prático demonstrando a aplicação ponta a ponta da metodologia SDD (*Specification-Driven Development* ou *Schema-Driven Development*), onde contratos e especificações formais ditam rigorosamente a implementação, validação e suíte de testes.**

---

## Sobre o Projeto

O **Wash & Go** é uma API RESTful robusta desenvolvida para gerenciar o ciclo de vida operacional de uma lavanderia de autoatendimento. O sistema controla máquinas de lavar/secar, reservas simultâneas, pagamentos simulados, controle de acesso administrativo (RBAC) e notificações de alteração de estado em tempo real.

---

## Arquitetura & Especificação (SDD)

Em vez de focar apenas no código-fonte, a arquitetura do projeto é estruturada ao redor dos artefatos de especificação. Cada arquivo abaixo representa uma camada da metodologia:

| Artefato | Propósito na Metodologia SDD |
| :--- | :--- |
| [`constitution.md`](./constitution.md) | **Diretrizes e Princípios:** Regras imutáveis de arquitetura, padrões de código, convenções de commits e padrões de testes. |
| [`plan.md`](./plan.md) | **Planejamento Arquitetural:** Estratégia de implementação, macrofluxos do sistema e desenho técnico da solução. |
| [`spec.md`](./spec.md) | **Contrato Formal:** Especificação estrita das entidades, schemas Zod, rotas, códigos HTTP de resposta e máquinas de estado. |
| [`tasks.md`](./tasks.md) | **Matriz de Execução:** Rastreabilidade de progresso dividida em Fases (100% implementada e validada). |

---

## Tech Stack & Padrões

* **Linguagem & Runtime:** TypeScript / Node.js
* **API & Rotas:** Express.js
* **Banco de Dados & ORM:** SQLite com Prisma ORM
* **Validação de Contratos:** Zod (Validação estrita na entrada da API, incluindo **UUID RFC 4122**)
* **Testes Automatizados:** Vitest (Suíte de integração completa)
* **Segurança:** JSON Web Tokens (JWT) + RBAC Middleware (`ADMIN` / `USER`)
* **Realtime:** Server-Sent Events (SSE) para stream de eventos `machine_status_changed`

---

## Máquina de Estados das Máquinas

A transição de status das máquinas obedece rigorosamente às regras definidas no `spec.md`:

~~~text
[ DISPONIVEL ] ──(Criar Reserva)──> [ RESERVADA ] ──(Pagamento OK)──> [ EM_USO ]
      ^                                  │                                │
      │                                  │ (Expiração/Falha)              │ (Ciclo Concluído)
      └──────────────────────────────────┴────────────────────────────────┘
~~~

---

## Suíte de Testes & Conformidade

A aplicação possui cobertura de testes automatizados de integração validando o cumprimento do contrato de ponta a ponta (**12/12 testes aprovados**):

*  **HTTP 201 Created:** Criação de reservas em máquinas disponíveis
*  **HTTP 400 Bad Request:** Bloqueio por validação de contrato e formato UUID incorreto
*  **HTTP 402 Payment Required:** Simulação de falha no pagamento (`POST /orders/:id/pay`)
*  **HTTP 403 Forbidden:** Proteção de endpoints administrativos por RBAC (`GET /admin/overview`)
*  **HTTP 409 Conflict:** Controle de concorrência impedindo reservas simultâneas na mesma máquina
* **Transições & Expiração:** Validação completa dos ciclos de estado da lavanderia

---

## Como Executar no Ambiente Local (Windows Nativo / Sem Docker)

### 1. Pré-requisitos
* **Node.js** (v20+ recomendado)
* **NPM**

### 2. Instalação e Configuração
~~~powershell
# Clone o repositório e acesse a pasta
git clone https://github.com/joao-valmeida/wash-go.git
cd wash-go

# Instale as dependências
npm install

# Gere o client do Prisma e execute as migrações do banco SQLite
npx prisma generate
npx prisma migrate dev
~~~

### 3. Executando a Aplicação
~~~powershell
# Modo de desenvolvimento com hot-reload
npm run dev
~~~

### 4. Executando a Suíte de Testes (Vitest)
~~~powershell
# Execução completa dos testes de integração
npm test

# Ou diretamente no Vitest sem paralelismo de arquivos
npx vitest run --no-file-parallelism
~~~

---

## Estrutura de Diretórios

~~~text
wash-go/
├── prisma/
│   ├── schema.prisma        # Modelagem de dados relacional
│   └── dev.db               # Banco de dados SQLite local
├── src/
│   ├── controllers/         # Implementação de controle REST
│   ├── middleware/          # Autenticação JWT e validação Zod
│   ├── routes/              # Definição de endpoints e SSE
│   ├── services/            # Regras de negócio e transições de estado
│   └── tests/               # Suíte de testes de integração (Vitest)
├── constitution.md          # Diretrizes fundamentais SDD
├── plan.md                  # Estratégia arquitetural
├── spec.md                  # Contrato estrito da aplicação
├── tasks.md                 # Controle de entregas (100% concluído)
└── package.json
~~~