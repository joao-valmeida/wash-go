# Constituição do Projeto: Lavanderia Self-Service (SDD)

## 1. Princípios Fundamentais
- **Specification-Driven Development (SDD):** Todo código desenvolvido deve ser estritamente rastreável a um requisito descrito no `spec.md` e detalhado no `plan.md`.
- **Tipagem Estrita:** Uso obrigatório de TypeScript. O uso de tipos genéricos ou `any` é proibido sem justificativa explícita.
- **Simplicidade (KISS):** Para fins do MVP e Hackaton, priorizar arquitetura limpa com o menor número de dependências externas possível.

## 2. Stack Tecnológica
- **Runtime & Linguagem:** Node.js (LTS) com TypeScript.
- **API Framework:** Fastify ou Express (estruturado de forma modular e com validação de schemas).
- **Persistência de Dados:** SQLite utilizando Prisma ORM (para facilitar a execução local sem necessidade de subir servidores de banco adicionais).
- **Testes:** Vitest ou Jest para testes unitários e de integração dos serviços funcionais.
- **Qualidade de Código:** ESLint e Prettier habilitados com regras recomendadas para TypeScript.

## 3. Padrões de Arquitetura e Estrutura
- **Separação de Responsabilidades:**
  - `routes/`: Definição dos endpoints REST e validação de entrada.
  - `controllers/`: Orquestração do fluxo HTTP e resposta para o cliente.
  - `services/`: Regras de negócio puras (máquinas de estado da lavanderia, fluxo de reserva, simulação de ciclo).
  - `repositories/` ou `models/`: Interface de acesso e manipulação do banco de dados.

## 4. Regras de Transição de Estado (Domínio de Lavanderia)
- Uma máquina só pode ser **Reservada** se seu estado atual for `DISPONIVEL`.
- Uma máquina só entra em **Em Uso** após o status de pagamento ser confirmado (`PAGO`).
- Transições para **Manutenção** só podem ocorrer se a máquina não estiver `EM_USO`.