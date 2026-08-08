import { Router } from 'express';
import { getMachineHistory, getOverview, openMaintenance } from '../controllers/admin.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate, requireAdmin);
router.get('/overview', getOverview);
router.get('/machines/:id/history', getMachineHistory);
router.post('/machines/:id/maintenance', openMaintenance);

export default router;
