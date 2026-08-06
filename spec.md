# Spec: Wash & Go — Especificação Funcional da API

> Observação: Esta especificação segue estritamente as diretrizes da `constitution.md` (uso de TypeScript, arquitetura modular e restrições de transição de estado).

## 1. Visão Geral do Sistema

Wash & Go é uma API REST para gestão de uma lavanderia self-service com três responsabilidades principais:

- Gestão de Máquinas (lavadoras e secadoras): CRUD e monitoramento em tempo real de status.
- Fluxo do Usuário: listagem de máquinas, criação de reserva de ciclo (com expiração), pagamento simulado e liberação/início do ciclo.
- Painel Operacional / Admin: visão geral da loja, métricas e alteração manual de status para manutenção (respeitando restrição de não alterar para manutenção quando máquina está `EM_USO`, conforme `constitution.md`).

Público-alvo: usuários finais (clientes), operadores/admins e integração com controladoras de máquinas (simuladas para MVP).

Stack recomendado (conforme `constitution.md`): Node.js + TypeScript, Fastify/Express, SQLite + Prisma, testes com Vitest/Jest.

---

## 2. Diagrama de Máquina de Estados (Mermaid)

```mermaid
stateDiagram-v2
    [*] --> DISPONIVEL
    DISPONIVEL --> RESERVADA: reserve / pagamento confirmado
    RESERVADA --> EM_USO: start
    EM_USO --> CONCLUIDA: complete
    CONCLUIDA --> DISPONIVEL: release / auto-reset
    DISPONIVEL --> MANUTENCAO: set_maintenance (admin)
    RESERVADA --> MANUTENCAO: set_maintenance (admin)  
    MANUTENCAO --> DISPONIVEL: unset_maintenance (admin)

    note right of RESERVADA
      Reservas expiram se não pagas dentro do prazo configurado
    end note

    note left of MANUTENCAO
      Conforme constitution.md: transição para MANUTENCAO
      não é permitida quando máquina está EM_USO.
    end note
```

---

## 3. Requisitos Funcionais Detalhados

### 3.1 Gestão de Máquinas (CRUD e Monitoramento em Tempo Real)

Escopo:
- Endpoints CRUD para `Machine`.
- Exposição do estado atual (`DISPONIVEL`, `RESERVADA`, `EM_USO`, `CONCLUIDA`, `MANUTENCAO`).
- Publicação de eventos em tempo real via WebSocket/SSE: `machine_status_changed`, `telemetry_update`.

Requisitos:
- RF-GM-01: `POST /machines` — criar máquina (admin).
  - Validações: `type` ∈ {`WASHER`,`DRYER`}, `label` não vazio.
  - Resultado: `201` com objeto `Machine` iniciado em `DISPONIVEL`.
- RF-GM-02: `GET /machines` — listar máquinas com filtros `status`, `type`, `location`.
  - Resultado: `200` com array de `Machine`.
- RF-GM-03: `GET /machines/{id}` — obter detalhes e resumo de reserva atual.
- RF-GM-04: `PATCH /machines/{id}` — atualizar fields (admin).
  - Atualizar `status` para `MANUTENCAO` é permitido **somente** se `status != EM_USO` (conforme `constitution.md`). Caso contrário, retornar `409` com motivo.
- RF-GM-05: `DELETE /machines/{id}` — remover máquina se não tiver reservas futuras (402/409 caso contrário).
- RF-GM-06: Monitoramento em tempo real: publicar mudanças de `status` e telemetria com latência alvo < 2s em LAN.
- RF-GM-07: Histórico de eventos por máquina (event log): persistir transições com `actor`, `timestamp` e `reason`.

Regras de Negócio / Implementação:
- Reservas e mudanças de status sensíveis devem ser feitas em transação DB (SQLite + Prisma) com compare-and-swap: `UPDATE machines SET status='RESERVADA', current_reservation_id=? WHERE id=? AND status='DISPONIVEL'`.
- Telemetria desconectada por X minutos → `last_seen_at` stale; sistema envia alerta via canal admin.

### 3.2 Fluxo do Usuário (Listagem, Reserva e Pagamento Simulado)

Escopo:
- Usuário consulta máquinas disponíveis, cria reserva de um ciclo (predefinido com duração e preço), realiza pagamento simulado e, após confirmação, a máquina pode ser iniciada.

Requisitos:
- RF-U-01: `GET /machines?status=DISPONIVEL` — listar disponíveis.
- RF-U-02: `POST /reservations` — criar reserva.
  - Input: `machine_id`, `cycle_id`, `user_id` (ou token de convidado).
  - Comportamento: verificar atomicamente que `Machine.status == DISPONIVEL` antes de criar. Se não disponível, retornar `409 Conflict`.
  - Reserva criada com `status = PENDENTE` e `reserved_until = now + RESERVATION_TIMEOUT` (configurável, ex. 10 minutos).
- RF-U-03: `POST /reservations/{id}/pay` — pagamento simulado.
  - Input: `method` (card|wallet|boleto) e `simulate_outcome` (opcional: paid|failed).
  - Se `paid`: `Reservation.status = CONFIRMADA`, `Machine.status = RESERVADA`.
  - Se `failed`: `Reservation.status = FALHA`.
- RF-U-04: `POST /machines/{id}/commands` action `start` — iniciar ciclo.
  - Só permitido se `Reservation.status == CONFIRMADA` e `Machine.status == RESERVADA`.
  - Ao aceitar: `Machine.status = EM_USO`, `Reservation.status = ATIVA`, `Reservation.started_at = now`.
  - Se controlador não responder dentro de `START_TIMEOUT`, `Reservation.status = FALHA` e política de reembolso pode ser aplicada (simulada).
- RF-U-05: Expiração de reserva: tarefa agendada que transforma `PENDENTE`/`CONFIRMADA` (não iniciada) em `EXPIRADA` se `now > reserved_until`.
  - Ao expirar, `Reservation.status = EXPIRADA` e `Machine.status` volta a `DISPONIVEL`.
- RF-U-06: Cancelamento: usuário pode cancelar `PENDENTE` ou `CONFIRMADA` via `DELETE /reservations/{id}` desde que `Reservation.started_at` seja `null`.
  - Política de reembolso simulada: configuração `refund_policy` (full/partial/none).
- RF-U-07: Notificações in-app/email/push em eventos chave: `reservation_confirmed`, `reservation_expiring_5min`, `reservation_started`, `reservation_completed`.

Regras de Validação e Fluxos Atômicos:
- Ao criar reserva, a verificação e o lock devem ser atômicos para evitar double-booking.
- `start` só executa se a reserva foi `CONFIRMADA` e pertence à máquina solicitada.
- Se `Machine.status` divergir entre check e `start`, operação retorna `409`.

### 3.3 Painel Operacional / Admin (Bloqueio para Manutenção)

Escopo:
- Visualizar resumo da loja e realizar ações operacionais: marcar manutenção, ver histórico, exportar relatórios.

Requisitos:
- RF-ADM-01: `GET /admin/overview` — total máquinas, em uso, reservadas, manutenção, tempo médio de uso.
- RF-ADM-02: `PATCH /machines/{id}` (admin) para alterar `status`.
  - **Importante:** alteração para `MANUTENCAO` é permitida **somente** se `Machine.status != EM_USO` (regra do `constitution.md`). Se houver reserva futura (`CONFIRMADA`), aplicar política: notificar e cancelar ou permitir manutenção agendada (configurável).
- RF-ADM-03: `GET /admin/machines/{id}/history` — listar eventos e tickets.
- RF-ADM-04: `POST /admin/machines/{id}/maintenance` — abrir ticket de manutenção com `reason` e `notes`.

Workflow administrativo:
- Admin solicita manutenção → sistema verifica estado atual:
  - Se `DISPONIVEL` ou `RESERVADA` sem `ATIVA`, pode transitar para `MANUTENCAO` após cancelar reservas futuras (seguindo política e notificando usuários).
  - Se `EM_USO` → bloqueio negado e retorno `409` (o admin deve aguardar ou criar ticket para intervenção manual ao término do ciclo).

---

## 4. Regras de Validação e Códigos de Erro HTTP Esperados

Validações gerais:
- Tipos e formatos: UUID para IDs, ISO8601 para timestamps, inteiros positivos para durações.
- Campos obrigatórios devem ser validados e retornar `400 Bad Request` quando ausentes ou inválidos.

Códigos de erro e situações:
- 200 OK — operações GET com sucesso e POSTs idempotentes retornando resultado.
- 201 Created — recurso criado (ex.: `POST /machines`, `POST /reservations`).
- 204 No Content — deleções bem-sucedidas sem payload.
- 400 Bad Request — payload inválido, campos obrigatórios faltando, formatos inválidos.
- 401 Unauthorized — sem token JWT válido para endpoints protegidos.
- 403 Forbidden — usuário autenticado mas sem permissão (ex.: um `USER` tentando acessar `admin/*`).
- 404 Not Found — recurso inexistente (máquina ou reserva não encontrados).
- 409 Conflict — conflito de estado, ex.: tentativa de reservar máquina que não está `DISPONIVEL`, tentativa de `start` quando `Machine.status != RESERVADA`, tentativa de setar `MANUTENCAO` quando `EM_USO`.
- 402 Payment Required — falha de pagamento simulada (quando `simulate_outcome=failed`).
- 422 Unprocessable Entity — dados semanticamente inválidos (ex.: preço negativo, duração zero).
- 500 Internal Server Error — erro não tratado no servidor.
- 504 Gateway Timeout — controlador de máquina externo não responde dentro de `START_TIMEOUT`.

Validations específicas e exemplos de retorno:
- Exemplo: tentar reservar máquina ocupada
  - Código: 409
  - Body: `{ "code": 409, "message": "Machine not available: current status=EM_USO" }`
- Exemplo: tentativa de setar manutenção durante uso
  - Código: 409
  - Body: `{ "code": 409, "message": "Cannot set MANUTENCAO while machine is EM_USO" }`
- Exemplo: payload inválido
  - Código: 400
  - Body: `{ "code": 400, "message": "Missing required field: cycle_id" }`

Mecanismos de proteção e consistência:
- Implementar locks transacionais (DB transactions) ou `UPDATE ... WHERE status='DISPONIVEL'` para reserva atômica.
- Verificação de permissões via JWT e roles (`USER`, `ADMIN`).
- Rate-limiting básico para evitar abuso (ex.: 10 req/s por IP).

---

## Anexos Úteis (resumos rápidos)

- Entidades principais: `Machine`, `Cycle`, `Reservation`, `User`, `Transaction`, `TelemetryEvent`.
- Estados Machine: `DISPONIVEL`, `RESERVADA`, `EM_USO`, `CONCLUIDA`, `MANUTENCAO`.
- Estados Reservation: `PENDENTE`, `CONFIRMADA`, `ATIVA`, `CONCLUIDA`, `CANCELADA`, `EXPIRADA`, `FALHA`.

---

FIM da especificação. O arquivo foi gerado respeitando as regras definidas em `constitution.md`.
