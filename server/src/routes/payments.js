import { z } from 'zod';
import { query } from '../db/index.js';
import { validate, validateParams } from '../middleware/validate.js';

const paymentSchema = z.object({
  order_id: z.number().int().positive(),
  method: z.enum(['cash', 'card', 'ewallet', 'voucher', 'bank_transfer']),
  amount: z.number().positive(),
  change_amount: z.number().min(0).optional(),
  reference_no: z.string().max(60).optional(),
});

const multiPaymentSchema = z.object({
  order_id: z.number().int().positive(),
  payments: z.array(z.object({
    method: z.enum(['cash', 'card', 'ewallet', 'voucher', 'bank_transfer']),
    amount: z.number().positive(),
    reference_no: z.string().max(60).optional(),
  })).min(1),
});

const paramsSchema = z.object({ id: z.coerce.number().int().positive() });

export default async function paymentRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows } = await query(
      `SELECT p.*, o.order_no, o.grand_total
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       WHERE o.store_id = $1
       ORDER BY p.created_at DESC
       LIMIT 200`,
      [request.user.storeId]
    );
    return rows;
  });

  // /complete MUST come before /:id to avoid route collision
  fastify.post('/complete', {
    preHandler: [fastify.authenticate, validate(multiPaymentSchema)],
  }, async (request, reply) => {
    const { order_id, payments } = request.body;

    const { rows: orderRows } = await query(
      `SELECT * FROM orders WHERE id = $1 AND store_id = $2 AND status IN ('open', 'held')`,
      [order_id, request.user.storeId]
    );
    if (!orderRows.length) return reply.code(404).send({ error: 'Order not found or not payable' });

    const order = orderRows[0];
    const totalPaid = payments.reduce((s, p) => s + p.amount, 0);
    if (totalPaid < order.grand_total) {
      return reply.code(400).send({ error: 'Insufficient payment', shortfall: order.grand_total - totalPaid });
    }

    for (const pay of payments) {
      const change = pay.method === 'cash' ? Math.max(0, totalPaid - order.grand_total) : 0;
      await query(
        `INSERT INTO payments (order_id, method, amount, change_amount, reference_no, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [order_id, pay.method, pay.amount, pay.method === 'cash' ? change : 0, pay.reference_no || null, request.user.id]
      );
    }

    await query(
      `UPDATE orders SET status = 'paid' WHERE id = $1`,
      [order_id]
    );

    if (order.table_id) {
      await query(
        `UPDATE tables SET status = 'free' WHERE id = $1`,
        [order.table_id]
      );
    }

    // BOM consumption
    const { rows: items } = await query(
      `SELECT oi.product_id, oi.quantity, p.name as product_name
       FROM order_items oi
       JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = $1`,
      [order_id]
    );

    for (const item of items) {
      const { rows: boms } = await query(
        `SELECT pb.ingredient_id, pb.quantity, i.current_stock, i.name as ing_name
         FROM product_boms pb
         JOIN ingredients i ON i.id = pb.ingredient_id
         WHERE pb.product_id = $1`,
        [item.product_id]
      );
      for (const bom of boms) {
        const deduct = bom.quantity * item.quantity;
        const newStock = Math.max(0, bom.current_stock - deduct);
        await query(
          `UPDATE ingredients SET current_stock = $1 WHERE id = $2`,
          [newStock, bom.ingredient_id]
        );
        if (newStock > 0) {
          await query(
            `INSERT INTO stock_movements (store_id, ingredient_id, direction, quantity, reason, created_by)
             VALUES ($1, $2, 'out', $3, $4, $5)`,
            [request.user.storeId, bom.ingredient_id, deduct, `Sale: ${item.product_name}`, request.user.id]
          );
        }
      }
    }

    await query(
      `INSERT INTO audit_logs (store_id, user_id, action, entity_type, entity_id, detail)
       VALUES ($1, $2, 'COMPLETE_SALE', 'order', $3, $4)`,
      [request.user.storeId, request.user.id, order_id,
       JSON.stringify({ total: order.grand_total, payments: payments.length })]
    );

    return { message: 'Payment completed', order_id, change: totalPaid - order.grand_total };
  });

  fastify.get('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `SELECT p.*, o.order_no, o.grand_total
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       WHERE p.id = $1 AND o.store_id = $2`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Payment not found' });
    return rows[0];
  });

  fastify.post('/', {
    preHandler: [fastify.authenticate, validate(paymentSchema)],
  }, async (request, reply) => {
    const d = request.body;
    const { rows } = await query(
      `INSERT INTO payments (order_id, method, amount, change_amount, reference_no, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [d.order_id, d.method, d.amount, d.change_amount || 0, d.reference_no || null, request.user.id]
    );
    return reply.code(201).send(rows[0]);
  });
}
