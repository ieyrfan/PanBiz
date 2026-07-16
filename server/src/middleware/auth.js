import bcrypt from 'bcryptjs';
import { query } from '../db/index.js';

const SALT_ROUNDS = 10;

export async function hashPin(pin) {
  return bcrypt.hash(pin, SALT_ROUNDS);
}

export async function verifyPin(plain, hash) {
  return bcrypt.compare(plain, hash);
}

export function authenticate(fastify) {
  fastify.decorate('authenticate', async (request, reply) => {
    try {
      const decoded = await request.jwtVerify();
      const { rows } = await query(
        `SELECT u.id, u.uuid, u.staff_code, u.full_name, u.store_id, u.role_id, u.is_active,
                r.name as role_name, r.permissions
         FROM users u
         JOIN roles r ON r.id = u.role_id
         WHERE u.id = $1 AND u.is_active = TRUE AND u.deleted_at IS NULL`,
        [decoded.userId]
      );
      if (!rows.length) {
        return reply.code(401).send({ error: 'Account disabled' });
      }
      request.user = {
        id: rows[0].id,
        uuid: rows[0].uuid,
        staffCode: rows[0].staff_code,
        fullName: rows[0].full_name,
        storeId: rows[0].store_id,
        roleId: rows[0].role_id,
        role: rows[0].role_name,
        permissions: rows[0].permissions,
      };
    } catch (err) {
      return reply.code(401).send({ error: 'Invalid or expired token' });
    }
  });
}

const ROLE_HIERARCHY = { owner: 4, manager: 3, cashier: 2, chef: 1 };

export function requireRole(...roles) {
  return async (request, reply) => {
    if (!request.user) {
      return reply.code(401).send({ error: 'Authentication required' });
    }
    if (roles.length && !roles.includes(request.user.role)) {
      return reply.code(403).send({ error: 'Insufficient permissions' });
    }
  };
}

export function requirePermission(permission) {
  return async (request, reply) => {
    if (!request.user) {
      return reply.code(401).send({ error: 'Authentication required' });
    }
    const perms = request.user.permissions || {};
    if (perms[permission] === false) {
      return reply.code(403).send({ error: 'Insufficient permissions' });
    }
  };
}
