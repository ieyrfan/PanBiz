import { z } from 'zod';
import { query } from '../db/index.js';
import { validate, validateParams } from '../middleware/validate.js';

const tableSchema = z.object({
  name: z.string().min(1).max(20),
  capacity: z.number().int().positive(),
  status: z.enum(['free', 'occupied', 'waiting', 'reserved']).optional(),
});

const paramsSchema = z.object({ id: z.coerce.number().int().positive() });

export default async function tableRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows } = await query(
      `SELECT t.*,
              (SELECT id FROM orders WHERE table_id = t.id AND status IN ('open', 'held') LIMIT 1) as active_order_id
       FROM tables t
       WHERE t.store_id = $1 AND t.deleted_at IS NULL
       ORDER BY t.name`,
      [request.user.storeId]
    );
    return rows;
  });

  fastify.get('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `SELECT * FROM tables WHERE id = $1 AND store_id = $2 AND deleted_at IS NULL`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Table not found' });
    return rows[0];
  });

  fastify.post('/', {
    preHandler: [fastify.authenticate, validate(tableSchema)],
  }, async (request, reply) => {
    const d = request.body;
    const { rows } = await query(
      `INSERT INTO tables (store_id, name, capacity, status, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [request.user.storeId, d.name, d.capacity, d.status || 'free', request.user.id]
    );
    return reply.code(201).send(rows[0]);
  });

  fastify.put('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema), validate(tableSchema)],
  }, async (request, reply) => {
    const d = request.body;
    const { rows } = await query(
      `UPDATE tables SET name = $1, capacity = $2, status = $3
       WHERE id = $4 AND store_id = $5 AND deleted_at IS NULL RETURNING *`,
      [d.name, d.capacity, d.status || 'free', request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Table not found' });
    return rows[0];
  });

  fastify.patch('/:id/status', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { status } = request.body;
    if (!['free', 'occupied', 'waiting', 'reserved'].includes(status)) {
      return reply.code(400).send({ error: 'Invalid status' });
    }
    const { rows } = await query(
      `UPDATE tables SET status = $1
       WHERE id = $2 AND store_id = $3 AND deleted_at IS NULL RETURNING *`,
      [status, request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Table not found' });
    return rows[0];
  });

  fastify.delete('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `UPDATE tables SET deleted_at = NOW()
       WHERE id = $1 AND store_id = $2 AND deleted_at IS NULL RETURNING id`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Table not found' });
    return { message: 'Table deleted' };
  });
}
