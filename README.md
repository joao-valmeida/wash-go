# Wash & Go — Automated Laundry System (SDD Case Study)

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-404D59?style=for-the-badge)
![Prisma](https://img.shields.io/badge/Prisma-3982CE?style=for-the-badge&logo=Prisma&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-07405E?style=for-the-badge&logo=sqlite&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)

> **Practical project demonstrating the end-to-end application of the SDD (*Specification-Driven Development* or *Schema-Driven Development*) methodology, where formal contracts and specifications strictly dictate implementation, validation, and testing suites.**

---

## About the Project

**Wash & Go** is a robust RESTful API developed to manage the operational lifecycle of a self-service laundromat. The system controls washing/drying machines, simultaneous reservations, simulated payments, administrative access control (RBAC), and real-time state change notifications.

---

## Architecture & Specification (SDD)

Instead of focusing solely on the source code, the project's architecture is structured around the specification artifacts. Each file below represents a layer of the methodology:

| Artifact | Purpose in SDD Methodology |
| :--- | :--- |
| [`constitution.md`](./docs/constitution.md) | **Guidelines and Principles:** Immutable architecture rules, coding standards, commit conventions, and testing patterns. |
| [`plan.md`](./docs/plan.md) | **Architectural Planning:** Implementation strategy, system macro-flows, and technical solution design. |
| [`spec.md`](./docs/spec.md) | **Formal Contract:** Strict specification of entities, Zod schemas, routes, HTTP response codes, and state machines. |
| [`tasks.md`](./docs/tasks.md) | **Execution Matrix:** Progress traceability divided into Phases (100% implemented and validated). |

---

## Tech Stack & Standards

* **Language & Runtime:** TypeScript / Node.js
* **API & Routes:** Express.js
* **Database & ORM:** SQLite with Prisma ORM
* **Contract Validation:** Zod (Strict validation on API entry, including **UUID RFC 4122**)
* **Automated Tests:** Vitest (Complete integration suite)
* **Security:** JSON Web Tokens (JWT) + RBAC Middleware (`ADMIN` / `USER`)
* **Realtime:** Server-Sent Events (SSE) for `machine_status_changed` event stream

---

## Machines State Machine

The machine status transition strictly follows the rules defined in `spec.md`:

~~~text
[ AVAILABLE ] ──(Create Reservation)──> [ RESERVED ] ──(Payment OK)──> [ IN_USO ]
      ^                                  │                                │
      │                                  │ (Expiration/Failure)           │ (Cycle Completed)
      └──────────────────────────────────┴────────────────────────────────┘
~~~

---

## Testing Suite & Compliance

The application has automated integration test coverage validating full end-to-end contract compliance (**12/12 tests passed**):

*  **HTTP 201 Created:** Creation of reservations on available machines
*  **HTTP 400 Bad Request:** Blocked by contract validation and incorrect UUID format
*  **HTTP 402 Payment Required:** Payment failure simulation (`POST /orders/:id/pay`)
*  **HTTP 403 Forbidden:** Protection of administrative endpoints via RBAC (`GET /admin/overview`)
*  **HTTP 409 Conflict:** Concurrency control preventing simultaneous reservations on the same machine
* **Transitions & Expiration:** Full validation of laundromat state cycles

---

## How to Run in Local Environment (Native Windows / No Docker)

### 1. Prerequisites
* **Node.js** (v20+ recommended)
* **NPM**

### 2. Installation and Configuration
~~~powershell
# Clone the repository and access the folder
git clone https://github.com/joao-valmeida/wash-go.git
cd wash-go

# Install dependencies
npm install

# Generate the Prisma client and execute SQLite database migrations
npx prisma generate
npx prisma migrate dev
~~~

### 3. Running the Application
~~~powershell
# Starts the backend server and frontend simultaneously
npm run dev:all
~~~

### 4. Running the Test Suite (Vitest)
~~~powershell
# Complete execution of integration tests
npm test

# Or directly in Vitest without file parallelism
npx vitest run --no-file-parallelism
~~~

---

## Directory Structure

~~~text
wash-go/
├── docs/                    # SDD methodology artifacts
│   ├── constitution.md      # Fundamental SDD guidelines
│   ├── plan.md              # Architectural strategy
│   ├── spec.md              # Strict application contract
│   └── tasks.md             # Delivery tracking
├── prisma/
│   ├── schema.prisma        # Relational data modeling
│   ├── seed.ts              # Database population script
│   └── dev.db               # Local SQLite database
├── src/                     # API Backend
│   ├── controllers/         # REST control implementation
│   ├── middleware/          # JWT authentication and Zod validation
│   ├── routes/              # Endpoints and SSE definition
│   ├── services/            # Business rules and state transitions
│   └── tests/               # Integration testing suite (Vitest)
├── web/                     # Frontend (React + Vite)
│   ├── src/                 # Components and views
│   ├── index.html           # Vite root file
│   └── vite.config.ts       # Frontend proxy and configs
└── package.json
~~~