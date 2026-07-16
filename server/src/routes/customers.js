import { z } from 'zod';
import { query } from '../db/index.js';
import { validate, validateParams, validateQuery } from '../middleware/validate.js';

const customerSchema = z.object({
  name: z.string().min(1).max(120),
  phone_number: z.string().max(30).optional(),
  email: z.string().max(120).optional(),
  notes: z.string().optional(),
});

const paramsSchema = z.object({ id: z.coerce.number().int().positive() });

const listQuerySchema = z.object({
  search: z.string().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export default async function customerRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate, validateQuery(listQuerySchema)],
  }, async (request) => {
    const { search, page = 1, limit = 100 } = request.query;
    const offset = (page - 1) * limit;
    const params = [request.user.storeId, limit, offset];
    let where = 'c.store_id = $1';
    let idx = 4;

    if (search) {
      where += ` AND (c.name ILIKE $${idx} OR c.phone_number ILIKE $${idx})`;
      params.splice(2, 0, `%${search}%`);
      idx++;
    }

    const { rows } = await query(
      `SELECT c.*,
              (SELECT COUNT(*) FROM orders WHERE customer_id = c.id AND status = 'paid') as order_count
       FROM customers c
       WHERE ${where}
       ORDER BY c.name
       LIMIT $2 OFFSET $3`,
      params
    );
    return rows;
  });

  fastify.get('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `SELECT * FROM customers WHERE id = $1 AND store_id = $2 AND deleted_at IS NULL`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Customer not found' });

    const customer = rows[0];
    const { rows: orders } = await query(
      `SELECT id, order_no, grand_total, status, created_at
       FROM orders WHERE customer_id = $1 AND status = 'paid'
       ORDER BY created_at DESC LIMIT 20`,
      [customer.id]
    );
    customer.recent_orders = orders;

    return customer;
  });

  fastify.post('/', {
    preHandler: [fastify.authenticate, validate(customerSchema)],
  }, async (request, reply) => {
    const d = request.body;
    const { rows } = await query(
      `INSERT INTO customers (store_id, name, phone_number, email, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [request.user.storeId, d.name, d.phone_number || null,
       d.email || null, d.notes || null, request.user.id]
    );
    return reply.code(201).send(rows[0]);
  });

  fastify.put('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema), validate(customerSchema)],
  }, async (request, reply) => {
    const d = request.body;
    const { rows } = await query(
      `UPDATE customers SET name = $1, phone_number = $2, email = $3, notes = $4
       WHERE id = $5 AND store_id = $6 AND deleted_at IS NULL RETURNING *`,
      [d.name, d.phone_number || null, d.email || null, d.notes || null,
       request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Customer not found' });
    return rows[0];
  });

  fastify.delete('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `UPDATE customers SET deleted_at = NOW()
       WHERE id = $1 AND store_id = $2 AND deleted_at IS NULL RETURNING id`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Customer not found' });
    return { message: 'Customer deleted' };
  });
}
