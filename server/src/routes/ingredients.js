import { z } from 'zod';
import { query } from '../db/index.js';
import { validate, validateParams, validateQuery } from '../middleware/validate.js';

const ingredientSchema = z.object({
  name: z.string().min(1).max(100),
  unit: z.string().min(1).max(10),
  current_stock: z.number().min(0).optional(),
  min_stock: z.number().min(0).optional(),
  cost_per_unit: z.number().min(0).optional(),
  is_active: z.boolean().optional(),
});

const paramsSchema = z.object({ id: z.coerce.number().int().positive() });

const listQuerySchema = z.object({
  search: z.string().optional(),
  low_stock: z.coerce.boolean().optional(),
});

export default async function ingredientRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate, validateQuery(listQuerySchema)],
  }, async (request) => {
    const { search, low_stock } = request.query;
    const conditions = ['i.store_id = $1', 'i.deleted_at IS NULL'];
    const params = [request.user.storeId];
    let idx = 2;

    if (search) {
      conditions.push(`i.name ILIKE $${idx}`);
      params.push(`%${search}%`);
      idx++;
    }
    if (low_stock) {
      conditions.push(`i.current_stock <= i.min_stock`);
    }

    const { rows } = await query(
      `SELECT i.*,
              COALESCE((SELECT SUM(quantity) FROM stock_movements WHERE ingredient_id = i.id AND direction = 'in'), 0) as total_in,
              COALESCE((SELECT SUM(ABS(quantity)) FROM stock_movements WHERE ingredient_id = i.id AND direction = 'out'), 0) as total_out
       FROM ingredients i
       WHERE ${conditions.join(' AND ')}
       ORDER BY i.name`,
      params
    );
    return rows;
  });

  fastify.get('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `SELECT * FROM ingredients WHERE id = $1 AND store_id = $2 AND deleted_at IS NULL`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Ingredient not found' });
    return rows[0];
  });

  fastify.post('/', {
    preHandler: [fastify.authenticate, validate(ingredientSchema)],
  }, async (request, reply) => {
    const d = request.body;
    const { rows } = await query(
      `INSERT INTO ingredients (store_id, name, unit, current_stock, min_stock, cost_per_unit, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [request.user.storeId, d.name, d.unit, d.current_stock || 0,
       d.min_stock || 0, d.cost_per_unit || 0, request.user.id]
    );
    return reply.code(201).send(rows[0]);
  });

  fastify.put('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema), validate(ingredientSchema)],
  }, async (request, reply) => {
    const d = request.body;
    const { rows } = await query(
      `UPDATE ingredients SET name = $1, unit = $2, current_stock = $3, min_stock = $4,
       cost_per_unit = $5, is_active = $6
       WHERE id = $7 AND store_id = $8 AND deleted_at IS NULL RETURNING *`,
      [d.name, d.unit, d.current_stock || 0, d.min_stock || 0,
       d.cost_per_unit || 0, d.is_active !== false, request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Ingredient not found' });
    return rows[0];
  });

  fastify.delete('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `UPDATE ingredients SET deleted_at = NOW()
       WHERE id = $1 AND store_id = $2 AND deleted_at IS NULL RETURNING id`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Ingredient not found' });
    return { message: 'Ingredient deleted' };
  });

  fastify.post('/stock-movement', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { ingredient_id, direction, quantity, reason, unit_cost, supplier_id, reference_no } = request.body;

    const { rows: ingRows } = await query(
      `SELECT * FROM ingredients WHERE id = $1 AND store_id = $2 AND deleted_at IS NULL`,
      [ingredient_id, request.user.storeId]
    );
    if (!ingRows.length) return reply.code(404).send({ error: 'Ingredient not found' });

    const ing = ingRows[0];
    let newStock = ing.current_stock;
    if (direction === 'in') newStock += quantity;
    else if (direction === 'out') newStock -= quantity;
    else newStock = quantity; // adjustment sets absolute value

    if (newStock < 0) return reply.code(400).send({ error: 'Insufficient stock' });

    const actualQty = direction === 'adjustment' ? newStock - ing.current_stock : quantity;

    await query(
      `INSERT INTO stock_movements (store_id, ingredient_id, direction, quantity, reason, unit_cost, supplier_id, reference_no, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [request.user.storeId, ingredient_id, direction, actualQty, reason || null,
       unit_cost || ing.cost_per_unit, supplier_id || null, reference_no || null, request.user.id]
    );

    await query(
      `UPDATE ingredients SET current_stock = $1, cost_per_unit = COALESCE($2, cost_per_unit) WHERE id = $3`,
      [newStock, unit_cost || null, ingredient_id]
    );

    await query(
      `INSERT INTO audit_logs (store_id, user_id, action, entity_type, entity_id, detail)
       VALUES ($1, $2, $3, 'ingredient', $4, $5)`,
      [request.user.storeId, request.user.id, `STOCK_${direction.toUpperCase()}`,
       ingredient_id, JSON.stringify({ quantity: actualQty, reason, new_stock: newStock })]
    );

    return { ingredient_id, direction, quantity: actualQty, new_stock: newStock };
  });
}
