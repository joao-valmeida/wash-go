export type MachineStatus = 'AVAILABLE' | 'RESERVED' | 'IN_USE' | 'COMPLETED' | 'MAINTENANCE';
export type MachineType = 'WASHER' | 'DRYER';

export interface Machine {
  id: string;
  label: string;
  type: MachineType;
  status: MachineStatus;
  currentOrderId?: string | null;
}

export interface Order {
  id: string;
  machine_id: string;
  user_id: string;
  status: string;
}
