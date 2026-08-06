export const MachineType = {
  WASHER: 'WASHER',
  DRYER: 'DRYER',
} as const;

export type MachineType = (typeof MachineType)[keyof typeof MachineType];

export const MachineStatus = {
  DISPONIVEL: 'DISPONIVEL',
  RESERVADA: 'RESERVADA',
  EM_USO: 'EM_USO',
  CONCLUIDA: 'CONCLUIDA',
  MANUTENCAO: 'MANUTENCAO',
} as const;

export type MachineStatus = (typeof MachineStatus)[keyof typeof MachineStatus];

export const OrderStatus = {
  PENDENTE: 'PENDENTE',
  CONFIRMADA: 'CONFIRMADA',
  ATIVA: 'ATIVA',
  CONCLUIDA: 'CONCLUIDA',
  CANCELADA: 'CANCELADA',
  EXPIRADA: 'EXPIRADA',
  FALHA: 'FALHA',
} as const;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];
