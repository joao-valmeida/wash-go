import { EventEmitter } from 'events';

export type MachineStatusChangedPayload = {
  machineId: string;
  fromStatus: string;
  toStatus: string;
  timestamp: string;
};

const eventEmitter = new EventEmitter();

export function emitMachineStatusChanged(payload: MachineStatusChangedPayload) {
  eventEmitter.emit('machine_status_changed', payload);
}

export function subscribeToMachineStatusChanges(
  listener: (payload: MachineStatusChangedPayload) => void,
) {
  eventEmitter.on('machine_status_changed', listener);

  return () => {
    eventEmitter.off('machine_status_changed', listener);
  };
}

export default eventEmitter;
