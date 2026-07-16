import { query } from '../db/index.js';
import { validateQuery } from '../middleware/validate.js';
import { z } from 'zod';

const auditQuerySchema = z.object({
  action: z.string().optional(),
  user_id: z.coerce.number().int().positive().optional(),
  entity_type: z.string().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
});

export default async function auditRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate, validateQuery(auditQuerySchema)],
  }, async (request, reply) => {
    if (request.user.role !== 'owner' && request.user.role !== 'manager') {
      return reply.code(403).send({ error: 'Insufficient permissions' });
    }

    const { action, user_id, entity_type, date_from, date_to, page = 1, limit = 100 } = request.query;
    const offset = (page - 1) * limit;
    const conditions = ['a.store_id = $1'];
    const params = [request.user.storeId];
    let idx = 2;

    if (action) { conditions.push(`a.action = $${idx++}`); params.push(action); }
    if (user_id) { conditions.push(`a.user_id = $${idx++}`); params.push(user_id); }
    if (entity_type) { conditions.push(`a.entity_type = $${idx++}`); params.push(entity_type); }
    if (date_from) { conditions.push(`a.created_at >= $${idx++}`); params.push(date_from); }
    if (date_to) { conditions.push(`a.created_at <= $${idx++}`); params.push(date_to + 'T23:59:59'); }

    params.push(limit, offset);
    const { rows } = await query(
      `SELECT a.*, u.full_name as user_name, u.staff_code
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY a.created_at DESC
       LIMIT $${idx++} OFFSET $${idx}`,
      params
    );
    return rows;
  });

  fastify.get('/actions', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows } = await query(
      `SELECT DISTINCT action FROM audit_logs WHERE store_id = $1 ORDER BY action`,
      [request.user.storeId]
    );
    return rows.map(r => r.action);
  });
}
