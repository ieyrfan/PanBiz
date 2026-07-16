import { z } from 'zod';
import { query } from '../db/index.js';
import { hashPin } from '../middleware/auth.js';
import { validate, validateParams } from '../middleware/validate.js';

const staffSchema = z.object({
  full_name: z.string().min(1).max(120),
  staff_code: z.string().min(2).max(20),
  pin: z.string().min(4).max(20).optional(),
  role_name: z.enum(['owner', 'manager', 'cashier', 'chef']),
  phone: z.string().max(30).optional(),
  is_active: z.boolean().optional(),
});

const paramsSchema = z.object({ id: z.coerce.number().int().positive() });

export default async function staffRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    if (request.user.role !== 'owner' && request.user.role !== 'manager') {
      return reply.code(403).send({ error: 'Insufficient permissions' });
    }
    const { rows } = await query(
      `SELECT u.id, u.uuid, u.staff_code, u.full_name, u.phone, u.is_active, u.created_at,
              r.name as role_name, r.permissions
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.store_id = $1 AND u.deleted_at IS NULL
       ORDER BY u.full_name`,
      [request.user.storeId]
    );
    return rows;
  });

  fastify.get('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `SELECT u.id, u.uuid, u.staff_code, u.full_name, u.phone, u.is_active, u.created_at,
              r.name as role_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.id = $1 AND u.store_id = $2 AND u.deleted_at IS NULL`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Staff not found' });
    return rows[0];
  });

  fastify.post('/', {
    preHandler: [fastify.authenticate],
  }, async (request, reply) => {
    if (request.user.role !== 'owner' && request.user.role !== 'manager') {
      return reply.code(403).send({ error: 'Insufficient permissions' });
    }

    const d = request.body;
    const existing = await query(
      `SELECT id FROM users WHERE staff_code = $1 AND store_id = $2 AND deleted_at IS NULL`,
      [d.staff_code, request.user.storeId]
    );
    if (existing.rows.length) {
      return reply.code(409).send({ error: 'Staff code already exists' });
    }

    const { rows: roleRows } = await query(
      `SELECT id FROM roles WHERE name = $1 AND (store_id = $2 OR store_id IS NULL)`,
      [d.role_name, request.user.storeId]
    );
    if (!roleRows.length) {
      return reply.code(400).send({ error: 'Invalid role' });
    }

    const pinHash = d.pin ? await hashPin(d.pin) : await hashPin('0000');

    const { rows } = await query(
      `INSERT INTO users (store_id, role_id, staff_code, full_name, pin_hash, phone, is_active, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, uuid, staff_code, full_name, phone, is_active`,
      [request.user.storeId, roleRows[0].id, d.staff_code, d.full_name,
       pinHash, d.phone || null, d.is_active !== false, request.user.id]
    );

    return reply.code(201).send(rows[0]);
  });

  fastify.put('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    if (request.user.role !== 'owner' && request.user.role !== 'manager') {
      return reply.code(403).send({ error: 'Insufficient permissions' });
    }

    const d = request.body;
    const setClauses = ['full_name = $1', 'phone = $2', 'is_active = $3'];
    const params = [d.full_name, d.phone || null, d.is_active !== false];
    let idx = 4;

    if (d.pin) {
      const pinHash = await hashPin(d.pin);
      setClauses.push(`pin_hash = $${idx++}`);
      params.push(pinHash);
    }

    if (d.role_name) {
      const { rows: roleRows } = await query(
        `SELECT id FROM roles WHERE name = $1 AND (store_id = $2 OR store_id IS NULL)`,
        [d.role_name, request.user.storeId]
      );
      if (roleRows.length) {
        setClauses.push(`role_id = $${idx++}`);
        params.push(roleRows[0].id);
      }
    }

    params.push(request.params.id, request.user.storeId);
    const { rows } = await query(
      `UPDATE users SET ${setClauses.join(', ')}
       WHERE id = $${idx++} AND store_id = $${idx} AND deleted_at IS NULL
       RETURNING id, uuid, staff_code, full_name, phone, is_active`,
      params
    );
    if (!rows.length) return reply.code(404).send({ error: 'Staff not found' });
    return rows[0];
  });

  fastify.delete('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    if (request.user.role !== 'owner') {
      return reply.code(403).send({ error: 'Only owner can delete staff' });
    }
    if (parseInt(request.params.id) === request.user.id) {
      return reply.code(400).send({ error: 'Cannot delete yourself' });
    }

    const { rows } = await query(
      `UPDATE users SET deleted_at = NOW()
       WHERE id = $1 AND store_id = $2 AND deleted_at IS NULL RETURNING id`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Staff not found' });
    return { message: 'Staff deleted' };
  });
}
