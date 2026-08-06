import { Router } from 'express';
import { subscribeToMachineStatusChanges } from '../services/eventEmitter';

const router = Router();

router.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (payload: { machineId: string; fromStatus: string; toStatus: string; timestamp: string }) => {
    res.write(`event: machine_status_changed\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const unsubscribe = subscribeToMachineStatusChanges(sendEvent);

  req.on('close', () => {
    unsubscribe();
    res.end();
  });
});

export default router;
