import { Router } from 'express';
import * as machinesController from '../controllers/machines.controller';

const router = Router();

router.get('/', machinesController.listMachines);
router.post('/', machinesController.createMachine);
router.get('/:id', machinesController.getMachine);
router.patch('/:id', machinesController.updateMachine);
router.delete('/:id', machinesController.deleteMachine);
router.post('/:id/commands', machinesController.executeMachineCommand);

export default router;
