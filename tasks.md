# Tasks de Implementação — Wash & Go

## Fase 1: Setup do Projeto e Persistência

- [x] Inicializar projeto Node.js com TypeScript (`npm init -y`, `npm install -D typescript ts-node @types/node`)
- [x] Configurar ESLint e Prettier com regras TypeScript recomendadas
- [x] Adicionar dependências de servidor e validação: Fastify ou Express, Prisma, Zod/AJV, bcrypt, jsonwebtoken
- [x] Criar `tsconfig.json` para compilação TypeScript estrita
- [x] Inicializar Prisma (`npx prisma init`) e configurar `datasource db` para SQLite
- [x] Adicionar `prisma/schema.prisma` com os schemas `Machine` e `Order` definidos no `plan.md`
- [x] Executar migração inicial `npx prisma migrate dev --name init`
- [x] Implementar `prisma/client.ts` exportando `PrismaClient`
- [x] Criar seed básico para popular lavadoras e secadoras de exemplo em `prisma/seed.ts` / `prisma/seed.ts`
- [x] Executar seed para gerar dados fictícios de máquinas e ciclos

## Fase 2: Serviços de Domínio e Regras de Negócio

- [x] Criar `services/machine.service.ts` com a função `changeMachineStatus` para transições de estado
- [x] Definir tabela de transições permitidas para `Machine.status` (DISPONIVEL → RESERVADA → EM_USO → CONCLUIDA → MANUTENCAO)
- [x] Implementar validação de transições no serviço e lançar `ConflictError` para transições inválidas
- [x] Implementar operação atômica de reserva no repositório (`conditions WHERE status='DISPONIVEL'`)
- [x] Criar `services/order.service.ts` para criar reservas (`Order`), aplicar `reservedUntil` e lidar com pagamento simulado
- [x] Implementar lógica de pagamento simulado em `order.service` e mudança de `Order.status`
- [x] Implementar timeout/expiração de reserva e rollback de `Machine.status` para `DISPONIVEL`
- [x] Criar mecanismos de evento/log para registrar transições de máquina e reservas
- [x] Implementar `services/notification.service.ts` para notificar eventos importantes (simulado)

## Fase 3: Rotas REST e Controllers

- [x] Criar `routes/auth.routes.ts` e `controllers/auth.controller.ts` para login JWT
- [x] Criar `routes/machines.routes.ts` e `controllers/machines.controller.ts` para CRUD de máquinas
- [x] Criar `routes/orders.routes.ts` e `controllers/orders.controller.ts` para reservas e pagamento
- [x] Criar `routes/admin.routes.ts` e `controllers/admin.controller.ts` para endpoints operacionais
- [x] Implementar validação de payloads usando Zod/AJV antes dos controllers
- [x] Mapear códigos HTTP conforme `plan.md` e `spec.md`
  - 201 em criação de recursos
  - 409 em conflitos de status
  - 402 em pagamento simulado falho
  - 403 em acesso admin sem permissão
- [x] Implementar endpoint `POST /machines/:id/commands` para ação `start` / `simulate_complete`
- [x] Adicionar middleware de autenticação JWT e role-based access control para rotas admin
- [x] Implementar WebSocket/SSE básico para publicar `machine_status_changed`

## Fase 4: Testes Automatizados

- [ ] Configurar Vitest/Jest e adicionar script `npm test`
- [ ] Escrever teste de integração para criar reserva em máquina `DISPONIVEL`
- [ ] Escrever teste para pagamento simulado e transição `RESERVADA` → `EM_USO`
- [ ] Escrever teste para expiração de reserva e retorno de estado para `DISPONIVEL`
- [ ] Escrever teste para tentativa inválida de `PATCH /machines/:id` definindo `MANUTENCAO` enquanto `EM_USO`
- [ ] Escrever teste de concorrência para garantir que apenas uma reserva consiga reservar a mesma máquina em paralelo
- [ ] Escrever teste para `POST /orders/:id/pay` com resultado `failed` e status `402`
- [ ] Escrever teste para endpoint admin `GET /admin/overview` retornando contadores válidos
- [ ] Validar que a arquitetura segue `src/routes`, `src/controllers`, `src/services`, `src/prisma`

---

> Nota: cada tarefa deve ser executada em sequência para garantir que a implementação respeite o `plan.md`, o `spec.md` e as regras de `constitution.md`.
