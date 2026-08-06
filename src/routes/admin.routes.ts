import { Router } from 'express';
import { getOverview } from '../controllers/admin.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';

const router = Router();

router.use(authenticate, requireAdmin);
router.get('/overview', getOverview);

export default router;
