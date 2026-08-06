import express from 'express';
import machinesRouter from './routes/machines.routes';
import ordersRouter from './routes/orders.routes';
import { errorHandler } from './middlewares/errorHandler';

const app = express();

app.use(express.json());
app.use('/machines', machinesRouter);
app.use('/orders', ordersRouter);
app.use(errorHandler);

export default app;
