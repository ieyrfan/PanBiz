import { z } from 'zod';
import { query } from '../db/index.js';
import { validate } from '../middleware/validate.js';

const updateStoreSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  address: z.string().optional(),
  phone: z.string().max(30).optional(),
  tax_name: z.string().max(20).optional(),
  tax_rate: z.number().min(0).max(100).optional(),
  currency_sym: z.string().max(5).optional(),
  receipt_footer: z.string().optional(),
});

export default async function storeRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows } = await query(
      `SELECT * FROM stores WHERE id = $1 AND deleted_at IS NULL`,
      [request.user.storeId]
    );
    return rows[0] || null;
  });

  fastify.patch('/', {
    preHandler: [fastify.authenticate, validate(updateStoreSchema)],
  }, async (request) => {
    const fields = Object.keys(request.body);
    if (!fields.length) return { message: 'No changes' };

    const setClauses = fields.map((f, i) => `${f} = $${i + 1}`);
    const values = fields.map(f => request.body[f]);
    values.push(request.user.storeId);

    const { rows } = await query(
      `UPDATE stores SET ${setClauses.join(', ')} WHERE id = $${fields.length + 1} AND deleted_at IS NULL RETURNING *`,
      values
    );

    await query(
      `INSERT INTO audit_logs (store_id, user_id, action, entity_type, entity_id, detail)
       VALUES ($1, $2, 'UPDATE_STORE', 'store', $3, $4)`,
      [request.user.storeId, request.user.id, request.user.storeId, JSON.stringify(request.body)]
    );

    return rows[0];
  });
}
