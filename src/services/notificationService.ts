export function notifyMachineTransition(
  machineId: string,
  fromStatus: string,
  toStatus: string,
) {
  console.log(`machine_status_changed: ${machineId} ${fromStatus} -> ${toStatus}`);
}

export function notifyOrderEvent(orderId: string, status: string, message: string) {
  console.log(`order_event: ${orderId} ${status} ${message}`);
}
