export const MachineType = {
  WASHER: 'WASHER',
  DRYER: 'DRYER',
} as const;

export type MachineType = (typeof MachineType)[keyof typeof MachineType];

export const MachineStatus = {
  AVAILABLE: 'AVAILABLE',
  RESERVED: 'RESERVED',
  IN_USE: 'IN_USE',
  COMPLETED: 'COMPLETED',
  MAINTENANCE: 'MAINTENANCE',
} as const;

export type MachineStatus = (typeof MachineStatus)[keyof typeof MachineStatus];

export const OrderStatus = {
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  ACTIVE: 'ACTIVE',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  EXPIRED: 'EXPIRED',
  FAILED: 'FAILED',
} as const;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];
