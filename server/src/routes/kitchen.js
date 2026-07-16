import { query } from '../db/index.js';
import { validateParams } from '../middleware/validate.js';
import { z } from 'zod';

const paramsSchema = z.object({ id: z.coerce.number().int().positive() });

export default async function kitchenRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows: orders } = await query(
      `SELECT o.id, o.order_no, o.order_type, o.status, o.created_at, o.cust_name,
              t.name as table_name,
              json_agg(json_build_object(
                'name', oi.name_snapshot,
                'quantity', oi.quantity,
                'unit_price', oi.unit_price
              )) as items
       FROM orders o
       LEFT JOIN tables t ON t.id = o.table_id
       JOIN order_items oi ON oi.order_id = o.id
       WHERE o.store_id = $1 AND o.status IN ('open', 'held')
       GROUP BY o.id, o.order_no, o.order_type, o.status, o.created_at, o.cust_name, t.name
       ORDER BY o.created_at ASC`,
      [request.user.storeId]
    );

    return orders.map(o => ({
      ...o,
      elapsed_minutes: Math.floor((Date.now() - new Date(o.created_at).getTime()) / 60000),
    }));
  });

  fastify.post('/:id/complete', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    await query(
      `INSERT INTO audit_logs (store_id, user_id, action, entity_type, entity_id)
       VALUES ($1, $2, 'KDS_COMPLETE', 'order', $3)`,
      [request.user.storeId, request.user.id, request.params.id]
    );
    return { message: 'Order marked complete', id: request.params.id };
  });
}
