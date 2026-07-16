import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import config from './config.js';
import { authenticate, requireRole } from './middleware/auth.js';
import { errorHandler, setConfig } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import storeRoutes from './routes/stores.js';
import categoryRoutes from './routes/categories.js';
import productRoutes from './routes/products.js';
import ingredientRoutes from './routes/ingredients.js';
import bomRoutes from './routes/bom.js';
import orderRoutes from './routes/orders.js';
import paymentRoutes from './routes/payments.js';
import tableRoutes from './routes/tables.js';
import reservationRoutes from './routes/reservations.js';
import customerRoutes from './routes/customers.js';
import staffRoutes from './routes/staff.js';
import inventoryRoutes from './routes/inventory.js';
import kitchenRoutes from './routes/kitchen.js';
import reportRoutes from './routes/reports.js';
import auditRoutes from './routes/audit.js';
import settingRoutes from './routes/settings.js';

setConfig(config);

const fastify = Fastify({
  logger: {
    level: config.log.level,
    transport: config.isDev ? { target: 'pino-pretty', options: { colorize: true } } : undefined,
  },
  trustProxy: true,
  bodyLimit: 1048576,
});

await fastify.register(cors, {
  origin: config.cors.origins === '*' ? true : config.cors.origins.split(',').map(s => s.trim()),
  credentials: true,
});

await fastify.register(jwt, {
  secret: config.jwt.secret,
  sign: { expiresIn: config.jwt.expiresIn },
});

await fastify.register(rateLimit, {
  max: config.rateLimit.max,
  timeWindow: config.rateLimit.windowMs,
  keyGenerator: (request) => request.ip,
  errorResponseBuilder: () => ({
    error: 'Too many requests, please try again later',
  }),
});

fastify.register(authenticate);
fastify.register(errorHandler);

fastify.addHook('onSend', async (request, reply) => {
  reply.header('X-Content-Type-Options', 'nosniff');
  reply.header('X-Frame-Options', 'DENY');
  reply.header('X-XSS-Protection', '1; mode=block');
  reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (!config.isDev) {
    reply.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
});

fastify.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

fastify.register(authRoutes, { prefix: '/api/auth' });
fastify.register(storeRoutes, { prefix: '/api/stores' });
fastify.register(categoryRoutes, { prefix: '/api/categories' });
fastify.register(productRoutes, { prefix: '/api/products' });
fastify.register(ingredientRoutes, { prefix: '/api/ingredients' });
fastify.register(bomRoutes, { prefix: '/api/bom' });
fastify.register(orderRoutes, { prefix: '/api/orders' });
fastify.register(paymentRoutes, { prefix: '/api/payments' });
fastify.register(tableRoutes, { prefix: '/api/tables' });
fastify.register(reservationRoutes, { prefix: '/api/reservations' });
fastify.register(customerRoutes, { prefix: '/api/customers' });
fastify.register(staffRoutes, { prefix: '/api/staff' });
fastify.register(inventoryRoutes, { prefix: '/api/inventory' });
fastify.register(kitchenRoutes, { prefix: '/api/kitchen' });
fastify.register(reportRoutes, { prefix: '/api/reports' });
fastify.register(auditRoutes, { prefix: '/api/audit' });
fastify.register(settingRoutes, { prefix: '/api/settings' });

async function start() {
  try {
    await fastify.listen({ port: config.port, host: config.host });
    console.log(`PanBiz API running on ${config.host}:${config.port} [${config.nodeEnv}]`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

start();
