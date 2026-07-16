import { z } from 'zod';
import { query } from '../db/index.js';
import { validate, validateParams } from '../middleware/validate.js';

const categorySchema = z.object({
  name: z.string().min(1).max(80),
  parent_id: z.number().int().positive().nullable().optional(),
  sort_order: z.number().int().min(0).optional(),
});

const paramsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export default async function categoryRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows } = await query(
      `SELECT c.*, p.name as parent_name,
              (SELECT COUNT(*) FROM products WHERE category_id = c.id AND deleted_at IS NULL) as product_count
       FROM categories c
       LEFT JOIN categories p ON p.id = c.parent_id
       WHERE c.store_id = $1 AND c.deleted_at IS NULL
       ORDER BY c.sort_order, c.name`,
      [request.user.storeId]
    );
    return rows;
  });

  fastify.get('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `SELECT * FROM categories WHERE id = $1 AND store_id = $2 AND deleted_at IS NULL`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Category not found' });
    return rows[0];
  });

  fastify.post('/', {
    preHandler: [fastify.authenticate, validate(categorySchema)],
  }, async (request, reply) => {
    const { name, parent_id, sort_order } = request.body;
    const { rows } = await query(
      `INSERT INTO categories (store_id, name, parent_id, sort_order, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [request.user.storeId, name, parent_id || null, sort_order || 0, request.user.id]
    );
    return reply.code(201).send(rows[0]);
  });

  fastify.put('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema), validate(categorySchema)],
  }, async (request, reply) => {
    const { name, parent_id, sort_order } = request.body;
    const { rows } = await query(
      `UPDATE categories SET name = $1, parent_id = $2, sort_order = $3
       WHERE id = $4 AND store_id = $5 AND deleted_at IS NULL RETURNING *`,
      [name, parent_id || null, sort_order || 0, request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Category not found' });
    return rows[0];
  });

  fastify.delete('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `UPDATE categories SET deleted_at = NOW()
       WHERE id = $1 AND store_id = $2 AND deleted_at IS NULL RETURNING id`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Category not found' });
    return { message: 'Category deleted' };
  });
}
