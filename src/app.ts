import express from 'express';
import machinesRouter from './routes/machines.routes';
import ordersRouter from './routes/orders.routes';
import authRouter from './routes/auth.routes';
import adminRouter from './routes/admin.routes';
import eventsRouter from './routes/events.routes';
import { errorHandler } from './middlewares/errorHandler';

const app = express();

app.use(express.json());
app.use('/auth', authRouter);
app.use('/machines', machinesRouter);
app.use('/orders', ordersRouter);
app.use('/admin', adminRouter);
app.use('/', eventsRouter);
app.use(errorHandler);

export default app;
