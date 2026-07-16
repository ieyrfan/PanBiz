import { z } from 'zod';
import { query, transaction } from '../db/index.js';
import { validate, validateParams, validateQuery } from '../middleware/validate.js';

const orderItemSchema = z.object({
  product_id: z.number().int().positive(),
  variant_id: z.number().int().positive().optional(),
  name_snapshot: z.string().min(1).max(150),
  unit_price: z.number().min(0),
  quantity: z.number().positive(),
});

const createOrderSchema = z.object({
  customer_id: z.number().int().positive().optional(),
  table_id: z.number().int().positive().optional(),
  order_type: z.enum(['dine_in', 'takeaway', 'delivery']),
  cust_name: z.string().max(120).optional(),
  address: z.string().optional(),
  items: z.array(orderItemSchema).min(1),
  discount_total: z.number().min(0).optional(),
});

const updateStatusSchema = z.object({
  status: z.enum(['open', 'held', 'paid', 'voided']),
});

const paramsSchema = z.object({ id: z.coerce.number().int().positive() });

const listQuerySchema = z.object({
  status: z.string().optional(),
  order_type: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

async function generateOrderNo(client, storeId) {
  const { rows } = await client.query(
    `SELECT COUNT(*) FROM orders WHERE store_id = $1 AND DATE(created_at) = CURRENT_DATE`,
    [storeId]
  );
  const seq = parseInt(rows[0].count) + 1;
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `ORD-${dateStr}-${String(seq).padStart(4, '0')}`;
}

export default async function orderRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate, validateQuery(listQuerySchema)],
  }, async (request) => {
    const { status, order_type, date_from, date_to, page = 1, limit = 50 } = request.query;
    const offset = (page - 1) * limit;
    const conditions = ['o.store_id = $1'];
    const params = [request.user.storeId];
    let idx = 2;

    if (status) { conditions.push(`o.status = $${idx++}`); params.push(status); }
    if (order_type) { conditions.push(`o.order_type = $${idx++}`); params.push(order_type); }
    if (date_from) { conditions.push(`o.created_at >= $${idx++}`); params.push(date_from); }
    if (date_to) { conditions.push(`o.created_at <= $${idx++}`); params.push(date_to + 'T23:59:59'); }

    const where = conditions.join(' AND ');
    params.push(limit, offset);

    const { rows } = await query(
      `SELECT o.*, t.name as table_name, u.full_name as staff_name,
              c.name as customer_name
       FROM orders o
       LEFT JOIN tables t ON t.id = o.table_id
       LEFT JOIN users u ON u.id = o.user_id
       LEFT JOIN customers c ON c.id = o.customer_id
       WHERE ${where}
       ORDER BY o.created_at DESC
       LIMIT $${idx++} OFFSET $${idx}`,
      params
    );

    for (const order of rows) {
      const { rows: items } = await query(
        `SELECT * FROM order_items WHERE order_id = $1 ORDER BY id`,
        [order.id]
      );
      order.items = items;
    }

    return rows;
  });

  fastify.get('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `SELECT o.*, t.name as table_name, u.full_name as staff_name,
              c.name as customer_name
       FROM orders o
       LEFT JOIN tables t ON t.id = o.table_id
       LEFT JOIN users u ON u.id = o.user_id
       LEFT JOIN customers c ON c.id = o.customer_id
       WHERE o.id = $1 AND o.store_id = $2`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Order not found' });

    const order = rows[0];
    const { rows: items } = await query(
      `SELECT * FROM order_items WHERE order_id = $1 ORDER BY id`,
      [order.id]
    );
    order.items = items;

    const { rows: payments } = await query(
      `SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at`,
      [order.id]
    );
    order.payments = payments;

    return order;
  });

  fastify.post('/', {
    preHandler: [fastify.authenticate, validate(createOrderSchema)],
  }, async (request, reply) => {
    const d = request.body;

    const result = await transaction(async (client) => {
      const orderNo = await generateOrderNo(client, request.user.storeId);

      const { rows: [order] } = await client.query(
        `INSERT INTO orders (store_id, order_no, customer_id, table_id, user_id, order_type, cust_name, address, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [request.user.storeId, orderNo, d.customer_id || null, d.table_id || null,
         request.user.id, d.order_type, d.cust_name || null, d.address || null, request.user.id]
      );

      let subtotal = 0;
      for (const item of d.items) {
        const lineTotal = item.unit_price * item.quantity;
        subtotal += lineTotal;
        await client.query(
          `INSERT INTO order_items (order_id, product_id, variant_id, name_snapshot, unit_price, quantity, line_total, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [order.id, item.product_id, item.variant_id || null, item.name_snapshot,
           item.unit_price, item.quantity, lineTotal, request.user.id]
        );
      }

      const store = (await client.query(`SELECT tax_rate FROM stores WHERE id = $1`, [request.user.storeId])).rows[0];
      const discountTotal = d.discount_total || 0;
      const taxTotal = (subtotal - discountTotal) * (store.tax_rate / 100);
      const grandTotal = subtotal - discountTotal + taxTotal;

      await client.query(
        `UPDATE orders SET subtotal = $1, discount_total = $2, tax_total = $3, grand_total = $4 WHERE id = $5`,
        [subtotal, discountTotal, taxTotal, grandTotal, order.id]
      );

      if (d.table_id) {
        await client.query(
          `UPDATE tables SET status = 'occupied' WHERE id = $1`,
          [d.table_id]
        );
      }

      await client.query(
        `INSERT INTO audit_logs (store_id, user_id, action, entity_type, entity_id, detail)
         VALUES ($1, $2, 'CREATE_ORDER', 'order', $3, $4)`,
        [request.user.storeId, request.user.id, order.id, JSON.stringify({ order_no: orderNo, total: grandTotal })]
      );

      return { ...order, subtotal, discount_total: discountTotal, tax_total: taxTotal, grand_total: grandTotal };
    });

    return reply.code(201).send(result);
  });

  fastify.patch('/:id/status', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema), validate(updateStatusSchema)],
  }, async (request, reply) => {
    const { status } = request.body;
    const { rows } = await query(
      `UPDATE orders SET status = $1
       WHERE id = $2 AND store_id = $3 RETURNING *`,
      [status, request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Order not found' });

    if (status === 'voided') {
      await query(
        `INSERT INTO audit_logs (store_id, user_id, action, entity_type, entity_id)
         VALUES ($1, $2, 'VOID_ORDER', 'order', $3)`,
        [request.user.storeId, request.user.id, request.params.id]
      );
    }

    if (status === 'paid' && rows[0].table_id) {
      await query(
        `UPDATE tables SET status = 'free' WHERE id = $1`,
        [rows[0].table_id]
      );
    }

    return rows[0];
  });

  fastify.post('/:id/hold', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `UPDATE orders SET status = 'held'
       WHERE id = $1 AND store_id = $2 AND status = 'open' RETURNING *`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Order not found or not open' });
    return rows[0];
  });

  fastify.post('/:id/resume', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `UPDATE orders SET status = 'open'
       WHERE id = $1 AND store_id = $2 AND status = 'held' RETURNING *`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Order not found or not held' });
    return rows[0];
  });
}
