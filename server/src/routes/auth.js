import { z } from 'zod';
import { query } from '../db/index.js';
import { hashPin, verifyPin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const loginSchema = z.object({
  staff_code: z.string().min(1).max(20),
  pin: z.string().min(1).max(20),
});

const registerSchema = z.object({
  store_name: z.string().min(1).max(120),
  owner_name: z.string().min(1).max(120),
  staff_code: z.string().min(2).max(20),
  pin: z.string().min(4).max(20),
  phone: z.string().max(30).optional(),
});

export default async function authRoutes(fastify) {
  fastify.post('/login', { preHandler: [validate(loginSchema)] }, async (request, reply) => {
    const { staff_code, pin } = request.body;

    const { rows } = await query(
      `SELECT u.id, u.uuid, u.staff_code, u.full_name, u.store_id, u.pin_hash, u.is_active,
              r.name as role_name, r.permissions
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.staff_code = $1 AND u.deleted_at IS NULL`,
      [staff_code]
    );

    if (!rows.length) {
      return reply.code(401).send({ error: 'Invalid credentials' });
    }

    const user = rows[0];

    if (!user.is_active) {
      return reply.code(403).send({ error: 'Account disabled' });
    }

    const valid = await verifyPin(pin, user.pin_hash);
    if (!valid) {
      return reply.code(401).send({ error: 'Invalid credentials' });
    }

    const token = fastify.jwt.sign({
      userId: user.id,
      storeId: user.store_id,
      role: user.role_name,
    });

    await query(
      `INSERT INTO audit_logs (store_id, user_id, action, entity_type, entity_id, ip_address)
       VALUES ($1, $2, 'LOGIN', 'user', $3, $4)`,
      [user.store_id, user.id, user.id, request.ip]
    );

    return {
      token,
      user: {
        id: user.id,
        uuid: user.uuid,
        staffCode: user.staff_code,
        fullName: user.full_name,
        storeId: user.store_id,
        role: user.role_name,
        permissions: user.permissions,
      },
    };
  });

  fastify.post('/register', { preHandler: [validate(registerSchema)] }, async (request, reply) => {
    const { store_name, owner_name, staff_code, pin, phone } = request.body;

    const existing = await query(
      `SELECT id FROM users WHERE staff_code = $1 AND deleted_at IS NULL`,
      [staff_code]
    );
    if (existing.rows.length) {
      return reply.code(409).send({ error: 'Staff code already exists' });
    }

    const pinHash = await hashPin(pin);

    const { rows: storeRows } = await query(
      `INSERT INTO stores (name) VALUES ($1) RETURNING id`,
      [store_name]
    );
    const storeId = storeRows[0].id;

    const { rows: roleRows } = await query(
      `INSERT INTO roles (name, description, permissions)
       VALUES ('owner', 'Store owner with full access',
               '{"manage_staff":true,"manage_products":true,"manage_inventory":true,
                 "view_reports":true,"manage_settings":true,"process_sales":true,
                 "manage_tables":true,"manage_customers":true}'::jsonb)
       RETURNING id`
    );

    await query(
      `INSERT INTO users (store_id, role_id, staff_code, full_name, pin_hash, phone)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [storeId, roleRows[0].id, staff_code, owner_name, pinHash, phone || null]
    );

    await query(
      `INSERT INTO settings (store_id) VALUES ($1)`,
      [storeId]
    );

    await query(
      `INSERT INTO roles (name, description, permissions, store_id)
       VALUES
         ('cashier', 'Cashier with sales access', '{"process_sales":true,"manage_customers":true}'::jsonb, $1),
         ('chef', 'Kitchen staff', '{"view_orders":true}'::jsonb, $1)`,
      [storeId]
    );

    return reply.code(201).send({ message: 'Store registered successfully' });
  });

  fastify.get('/me', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows } = await query(
      `SELECT u.id, u.uuid, u.staff_code, u.full_name, u.store_id, r.name as role, r.permissions,
              s.name as store_name
       FROM users u
       JOIN roles r ON r.id = u.role_id
       JOIN stores s ON s.id = u.store_id
       WHERE u.id = $1`,
      [request.user.id]
    );
    return rows[0];
  });

  fastify.post('/refresh', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const token = fastify.jwt.sign({
      userId: request.user.id,
      storeId: request.user.storeId,
      role: request.user.role,
    });
    return { token };
  });
}
