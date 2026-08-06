import { Router } from 'express';
import * as ordersController from '../controllers/orders.controller';

const router = Router();

router.get('/', ordersController.listOrders);
router.post('/', ordersController.createOrder);
router.get('/:id', ordersController.getOrder);
router.delete('/:id', ordersController.cancelOrder);
router.post('/:id/pay', ordersController.payOrder);

export default router;
