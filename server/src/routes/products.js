import { z } from 'zod';
import { query, transaction } from '../db/index.js';
import { validate, validateParams, validateQuery } from '../middleware/validate.js';

const productSchema = z.object({
  category_id: z.number().int().positive().nullable().optional(),
  plu: z.string().max(20).optional(),
  name: z.string().min(1).max(150),
  description: z.string().optional(),
  barcode: z.string().max(50).optional(),
  price: z.number().min(0),
  cost: z.number().min(0).optional(),
  is_active: z.boolean().optional(),
  sort_order: z.number().int().min(0).optional(),
});

const paramsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const listQuerySchema = z.object({
  category_id: z.coerce.number().int().positive().optional(),
  search: z.string().optional(),
  active: z.coerce.boolean().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export default async function productRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate, validateQuery(listQuerySchema)],
  }, async (request) => {
    const { category_id, search, active, page = 1, limit = 100 } = request.query;
    const offset = (page - 1) * limit;
    const conditions = ['p.store_id = $1', 'p.deleted_at IS NULL'];
    const params = [request.user.storeId];
    let idx = 2;

    if (category_id) {
      conditions.push(`p.category_id = $${idx++}`);
      params.push(category_id);
    }
    if (search) {
      conditions.push(`(p.name ILIKE $${idx} OR p.plu ILIKE $${idx} OR p.barcode ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    if (active !== undefined) {
      conditions.push(`p.is_active = $${idx++}`);
      params.push(active);
    }

    const where = conditions.join(' AND ');

    const countResult = await query(
      `SELECT COUNT(*) FROM products p WHERE ${where}`,
      params
    );

    params.push(limit, offset);
    const { rows } = await query(
      `SELECT p.*, c.name as category_name,
              (SELECT COUNT(*) FROM product_boms WHERE product_id = p.id) as bom_count
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE ${where}
       ORDER BY p.sort_order, p.name
       LIMIT $${idx++} OFFSET $${idx}`,
      params
    );

    return {
      data: rows,
      pagination: {
        page,
        limit,
        total: parseInt(countResult.rows[0].count),
        pages: Math.ceil(parseInt(countResult.rows[0].count) / limit),
      },
    };
  });

  fastify.get('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `SELECT p.*, c.name as category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = $1 AND p.store_id = $2 AND p.deleted_at IS NULL`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Product not found' });
    return rows[0];
  });

  fastify.post('/', {
    preHandler: [fastify.authenticate, validate(productSchema)],
  }, async (request, reply) => {
    const d = request.body;
    const { rows } = await query(
      `INSERT INTO products (store_id, category_id, plu, name, description, barcode, price, cost, is_active, sort_order, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [request.user.storeId, d.category_id || null, d.plu || null, d.name,
       d.description || null, d.barcode || null, d.price, d.cost || 0,
       d.is_active !== false, d.sort_order || 0, request.user.id]
    );
    return reply.code(201).send(rows[0]);
  });

  fastify.put('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema), validate(productSchema)],
  }, async (request, reply) => {
    const d = request.body;
    const { rows } = await query(
      `UPDATE products SET category_id = $1, plu = $2, name = $3, description = $4,
       barcode = $5, price = $6, cost = $7, is_active = $8, sort_order = $9
       WHERE id = $10 AND store_id = $11 AND deleted_at IS NULL RETURNING *`,
      [d.category_id || null, d.plu || null, d.name, d.description || null,
       d.barcode || null, d.price, d.cost || 0, d.is_active !== false,
       d.sort_order || 0, request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Product not found' });
    return rows[0];
  });

  fastify.delete('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `UPDATE products SET deleted_at = NOW()
       WHERE id = $1 AND store_id = $2 AND deleted_at IS NULL RETURNING id`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Product not found' });
    return { message: 'Product deleted' };
  });

  fastify.get('/csv/export', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows } = await query(
      `SELECT p.name, p.plu, c.name as category, p.price, p.cost
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.store_id = $1 AND p.deleted_at IS NULL
       ORDER BY p.name`,
      [request.user.storeId]
    );
    const header = 'name,plu,category,price,cost';
    const csv = [header, ...rows.map(r =>
      `"${(r.name||'').replace(/"/g,'""')}","${r.plu||''}","${(r.category||'').replace(/"/g,'""')}",${r.price},${r.cost}`
    )].join('\n');
    return { csv, count: rows.length };
  });

  fastify.post('/csv/import', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { data } = request.body;
    if (!Array.isArray(data)) return reply.code(400).send({ error: 'data must be an array' });

    let imported = 0;
    for (const row of data) {
      if (!row.name) continue;
      try {
        await query(
          `INSERT INTO products (store_id, name, plu, price, cost, created_by)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [request.user.storeId, row.name, row.plu || null, row.price || 0, row.cost || 0, request.user.id]
        );
        imported++;
      } catch (e) {
        // skip duplicates
      }
    }
    return { imported };
  });
}
