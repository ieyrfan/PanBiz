import { z } from 'zod';
import { query } from '../db/index.js';
import { validate } from '../middleware/validate.js';

const settingsSchema = z.object({
  lang: z.enum(['ms', 'en']).optional(),
  theme: z.enum(['light', 'dark']).optional(),
  round_to: z.number().positive().optional(),
  loyalty_rate: z.number().min(0).optional(),
});

export default async function settingRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows } = await query(
      `SELECT * FROM settings WHERE store_id = $1`,
      [request.user.storeId]
    );
    if (!rows.length) {
      const { rows: created } = await query(
        `INSERT INTO settings (store_id) VALUES ($1) RETURNING *`,
        [request.user.storeId]
      );
      return created[0];
    }
    return rows[0];
  });

  fastify.patch('/', {
    preHandler: [fastify.authenticate, validate(settingsSchema)],
  }, async (request) => {
    const fields = Object.keys(request.body);
    if (!fields.length) return { message: 'No changes' };

    const setClauses = fields.map((f, i) => `${f} = $${i + 1}`);
    const values = fields.map(f => request.body[f]);
    values.push(request.user.storeId);

    const { rows } = await query(
      `UPDATE settings SET ${setClauses.join(', ')} WHERE store_id = $${fields.length + 1} RETURNING *`,
      values
    );

    if (!rows.length) {
      const insertFields = fields.join(', ');
      const insertPlaceholders = fields.map((f, i) => `$${i + 1}`).join(', ');
      const { rows: created } = await query(
        `INSERT INTO settings (store_id, ${insertFields}) VALUES ($${fields.length + 1}, ${insertPlaceholders}) RETURNING *`,
        [...values]
      );
      return created[0];
    }

    return rows[0];
  });

  fastify.post('/backup', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const storeId = request.user.storeId;

    const tables = [
      'categories', 'products', 'ingredients', 'product_boms', 'tables',
      'customers', 'orders', 'order_items', 'payments', 'stock_movements',
      'reservations', 'audit_logs', 'settings',
    ];

    const backup = {};
    for (const table of tables) {
      try {
        const { rows } = await query(
          `SELECT * FROM ${table} WHERE store_id = $1 OR store_id IS NULL ORDER BY id`,
          [storeId]
        );
        backup[table] = rows;
      } catch {
        backup[table] = [];
      }
    }

    const { rows: storeRows } = await query(`SELECT * FROM stores WHERE id = $1`, [storeId]);
    backup.store = storeRows[0];

    await query(
      `INSERT INTO audit_logs (store_id, user_id, action, entity_type)
       VALUES ($1, $2, 'BACKUP', 'system')`,
      [storeId, request.user.id]
    );

    return backup;
  });

  fastify.post('/reset', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    if (request.user.role !== 'owner') {
      return reply.code(403).send({ error: 'Only owner can reset data' });
    }

    const storeId = request.user.storeId;
    const tables = [
      'audit_logs', 'payments', 'order_items', 'order_discounts',
      'orders', 'stock_movements', 'product_boms', 'reservations',
    ];

    for (const table of tables) {
      try {
        await query(`DELETE FROM ${table} WHERE store_id = $1`, [storeId]);
      } catch { /* skip */ }
    }

    await query(
      `INSERT INTO audit_logs (store_id, user_id, action, entity_type)
       VALUES ($1, $2, 'DATA_RESET', 'system')`,
      [storeId, request.user.id]
    );

    return { message: 'Data reset complete' };
  });
}
