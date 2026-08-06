# Plano de Arquitetura e Implementação — Wash & Go

Este documento descreve a arquitetura técnica, a modelagem do banco de dados (Prisma ORM — SQLite), contratos dos endpoints REST, estrutura de pastas e a estratégia para validação das transições de estado da máquina, em estrita conformidade com `constitution.md` e `spec.md`.

---

## 1. Modelagem do Banco de Dados (Prisma — SQLite)

Arquivo sugerido: `prisma/schema.prisma`

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = "file:./dev.db"
}

enum MachineType {
  WASHER
  DRYER
}

enum MachineStatus {
  DISPONIVEL
  RESERVADA
  EM_USO
  CONCLUIDA
  MANUTENCAO
}

enum OrderStatus {
  PENDENTE
  CONFIRMADA
  ATIVA
  CONCLUIDA
  CANCELADA
  EXPIRADA
  FALHA
}

model Machine {
  id                     String        @id @default(uuid())
  type                   MachineType
  label                  String
  model                  String?
  location               String?
  status                 MachineStatus @default(DISPONIVEL)
  currentOrderId         String?        @db.Text
  currentOrder           Order?         @relation(fields: [currentOrderId], references: [id])
  lastSeenAt             DateTime?      
  notes                  String?
  version                Int            @default(1)
  createdAt              DateTime       @default(now())
  updatedAt              DateTime       @updatedAt

  @@index([status])
}

model Order {
  id             String     @id @default(uuid())
  userId         String
  machineId      String
  machine        Machine    @relation(fields: [machineId], references: [id])
  cycleName      String
  cycleDuration  Int        // seconds
  price          Float
  status         OrderStatus @default(PENDENTE)
  reservedUntil  DateTime?
  startedAt      DateTime?
  endedAt        DateTime?
  createdAt      DateTime   @default(now())
  updatedAt      DateTime   @updatedAt
}
```

Notas de modelagem:
- `version` em `Machine` é usado para optimistic locking quando aplicável.
- `currentOrderId` aponta para a reserva ativa/recente; é `null` quando não existe.
- `Order` contém campos do ciclo (nome, duração, preço) para simplificar histórico.

---

## 2. Contratos dos Endpoints REST

Padrões gerais:
- API em TypeScript usando Fastify/Express com validação de payload via Zod / AJV.
- Autenticação: JWT Bearer para rotas `admin/*` e operações restritas.
- Todos os timestamps em ISO8601.

1) Autenticação

- POST /auth/login
  - Request: { "email": string, "password": string }
  - Response 200: { "token": "<jwt>" }
  - Errors: 400, 401

2) Máquinas

- GET /machines
  - Query params: status?, type?, location?
  - Response 200: [ Machine ]

- POST /machines (admin)
  - Request: { "type": "WASHER"|"DRYER", "label": string, "model"?: string, "location"?: string }
  - Response 201: Machine
  - Errors: 400 (validation), 401, 403

- GET /machines/:id
  - Response 200: Machine (inclui `currentOrderId`)
  - Errors: 404

- PATCH /machines/:id (admin)
  - Request: partial fields, ex.: { "status": "MANUTENCAO", "notes": "..." }
  - Response 200: Machine
  - Errors: 400, 401, 403, 409 (invalid transition e.g. MANUTENCAO while EM_USO)

- DELETE /machines/:id (admin)
  - Response 204
  - Errors: 409 (has future reservations), 401, 403

- POST /machines/:id/commands
  - Request: { "action": "start"|"stop"|"simulate_complete"|"reset", "orderId"?: string, "force"?: boolean }
  - Response 200: { ok: boolean, message?: string }
  - Errors: 400, 409 (invalid state), 504 (controller timeout)

3) Orders (Reservas)

- GET /orders?userId=
  - Response 200: [ Order ]

- POST /orders
  - Request: { "userId": string, "machineId": string, "cycleName": string, "cycleDuration": number, "price": number }
  - Response 201: Order (status PENDENTE)
  - Errors: 400, 409 (machine not DISPONIVEL), 401

- GET /orders/:id
  - Response 200: Order
  - Errors: 404

- DELETE /orders/:id (cancel)
  - Response 200: Order (status CANCELADA)
  - Errors: 409 (if ATIVA)

- POST /orders/:id/pay
  - Request: { "method": "card"|"wallet"|"boleto", "simulateOutcome"?: "paid"|"failed" }
  - Response 200: { transactionId: string, status: "paid"|"failed" }
  - Errors: 402 (payment failed), 400

4) Admin

- GET /admin/overview (admin)
  - Response 200: { totalMachines, inUse, reserved, maintenance, avgUseSeconds }

- GET /admin/machines/:id/history (admin)
  - Response 200: [ { timestamp, actor, action, details } ]

- POST /admin/machines/:id/maintenance (admin)
  - Request: { "reason": string, "notes"?: string }
  - Response 200: Machine (status MANUTENCAO)
  - Errors: 409 if EM_USO

5) Events — Real-time

- WebSocket endpoint: /ws
  - Subscribe channels: machines, orders
  - Event payload example: { "event": "machine_status_changed", "machineId": "...", "old": "DISPONIVEL", "new": "RESERVADA", "timestamp": "..." }

---

## 3. Estrutura de Pastas (Node.js + TypeScript)

Sugestão de tree (`src`):

```
src/
├─ server.ts               # bootstrap do Fastify/Express, middlewares, websocket
├─ routes/
│  ├─ auth.routes.ts
│  ├─ machines.routes.ts
│  ├─ orders.routes.ts
│  └─ admin.routes.ts
├─ controllers/
│  ├─ auth.controller.ts
│  ├─ machines.controller.ts
│  ├─ orders.controller.ts
│  └─ admin.controller.ts
├─ services/
│  ├─ machine.service.ts   # lógica de transições e validações
│  ├─ order.service.ts     # criação de reservas, pagamentos simulados
│  └─ notification.service.ts
├─ prisma/
│  └─ client.ts            # export do PrismaClient
├─ repositories/
│  ├─ machine.repo.ts      # consultas específicas/atomic updates
│  └─ order.repo.ts
├─ utils/
│  ├─ errors.ts
│  ├─ validators.ts        # zod schemes
│  └─ events.ts            # websocket/pubsub helper
├─ tests/
│  └─ integration/
└─ config/
   └─ index.ts
```

Observações:
- Cada rota orquestra validação + controller → chama service que aplica regras de negócio.
- `services` não devem conhecer detalhes HTTP; retornam domain results.

---

## 4. Estratégia Técnica para Validar Transições de Status da Máquina

Requisitos principais a atender:
- Implementar regras de transição listadas em `spec.md` e `constitution.md`.
- Garantir atomicidade na operação de reserva (DISPONIVEL → RESERVADA).
- Prevenir race conditions em alta concorrência.

Proposta técnica (camada `machine.service.ts`):

1) Centralizar todas as transições em uma função: `changeMachineStatus(machineId: string, target: MachineStatus, ctx: {actorId, reason?, orderId?})`

2) Tabela de transições permitidas (map):

```ts
const allowed: Record<MachineStatus, MachineStatus[]> = {
  DISPONIVEL: ["RESERVADA", "MANUTENCAO"],
  RESERVADA: ["EM_USO", "DISPONIVEL", "MANUTENCAO"],
  EM_USO: ["CONCLUIDA"],
  CONCLUIDA: ["DISPONIVEL"],
  MANUTENCAO: ["DISPONIVEL"]
}
```

3) Transactional & atomic updates:
- Para `reserve` (DISPONIVEL → RESERVADA): utilizar uma query atômica no repositório:

```ts
// pseudocódigo usando prisma
const result = await prisma.$executeRaw`
  UPDATE Machine SET status = 'RESERVADA', currentOrderId = ${orderId}, version = version + 1
  WHERE id = ${machineId} AND status = 'DISPONIVEL'
`;
if (result === 0) throw new ConflictError('Machine not available');
```

- Alternativa com `prisma.$transaction`: ler + condicional update dentro da mesma transação.

4) Otimistic locking:
- `Machine.version` incrementado a cada mudança; validar `WHERE version = X` nas updates quando for viável.

5) Controle de tempo e timeouts:
- `START_TIMEOUT` configurável para aguardar resposta do controlador. Se exceder, reverter estado e marcar `Order.status = FALHA`.

6) Registro de eventos e notificações:
- Em cada transição bem-sucedida, criar registro em `MachineEvent` (ou logging persistente) contendo `oldStatus`, `newStatus`, `actorId`, `reason`, `timestamp`.
- Publicar evento em WebSocket/SSE para subscritores.

7) Padrões de fallback e compensação:
- Se admin tenta setar `MANUTENCAO` quando `EM_USO`, rejeitar com `409`.
- Se admin força manutenção com `force=true` (opção administrativa especial), registrar interrupção: `Order` atual marcado `FALHA`, criar ticket de manutenção e notificar usuário.

8) Exemplo de fluxo para criar reserva (alta concorrência):
- Step 1: API `/orders` valida input e cria `Order` row com `status=PENDENTE`.
- Step 2: Service tenta reservá-la atômicamente: UPDATE Machine WHERE status='DISPONIVEL' SET status='RESERVADA', currentOrderId=orderId.
- Step 3: Se result=1 → Order.status = CONFIRMADA (ou aguardando pagamento), reservedUntil set; caso contrário → Order.status = FALHA e retorno 409.

9) Testes recomendados para garantir robustez:
- Teste unitário de `changeMachineStatus` cobrindo todas transições válidas e inválidas.
- Teste de concorrência: spawn N requisições paralelas para reservar a mesma máquina e verificar que apenas uma succeed.
- Teste de timeout/rollback do `start` command.

---

## 5. Operações Auxiliares e Observações de Implementação

- Configurar ESLint + Prettier e scripts `npm run build`, `npm run dev`, `npm run test`.
- Criar `prisma/seed.ts` para popular cycles (ex: Rápido, Normal, Pesado) e máquinas de exemplo.
- Habilitar métricas Prometheus e logs estruturados para monitoramento.

---

## 6. Próximos Passos (implementação)

- Gerar `prisma/schema.prisma` com conteúdo acima e executar `npx prisma migrate dev --name init`.
- Scaffold dos módulos `routes`, `controllers`, `services` e testes de integração para os endpoints críticos (`POST /orders`, `POST /orders/:id/pay`, `POST /machines/:id/commands`).
- Implementar `machine.service.changeMachineStatus` com transações e testes de concorrência.


FIM
