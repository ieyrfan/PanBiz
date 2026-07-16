import { z } from 'zod';
import { query } from '../db/index.js';
import { validate, validateParams, validateQuery } from '../middleware/validate.js';

const reservationSchema = z.object({
  table_id: z.number().int().positive().nullable().optional(),
  customer_id: z.number().int().positive().nullable().optional(),
  reservation_date: z.string(),
  party_size: z.number().int().positive(),
  status: z.enum(['booked', 'arrived', 'cancelled']).optional(),
  deposit_amount: z.number().min(0).optional(),
  notes: z.string().optional(),
});

const paramsSchema = z.object({ id: z.coerce.number().int().positive() });

const listQuerySchema = z.object({
  date: z.string().optional(),
  status: z.string().optional(),
});

export default async function reservationRoutes(fastify) {
  fastify.get('/', {
    preHandler: [fastify.authenticate, validateQuery(listQuerySchema)],
  }, async (request) => {
    const { date, status } = request.query;
    const conditions = ['r.store_id = $1'];
    const params = [request.user.storeId];
    let idx = 2;

    if (date) { conditions.push(`DATE(r.reservation_date) = $${idx++}`); params.push(date); }
    if (status) { conditions.push(`r.status = $${idx++}`); params.push(status); }

    const { rows } = await query(
      `SELECT r.*, t.name as table_name, c.name as customer_name, c.phone_number
       FROM reservations r
       LEFT JOIN tables t ON t.id = r.table_id
       LEFT JOIN customers c ON c.id = r.customer_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY r.reservation_date ASC`,
      params
    );
    return rows;
  });

  fastify.get('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `SELECT r.*, t.name as table_name, c.name as customer_name
       FROM reservations r
       LEFT JOIN tables t ON t.id = r.table_id
       LEFT JOIN customers c ON c.id = r.customer_id
       WHERE r.id = $1 AND r.store_id = $2`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Reservation not found' });
    return rows[0];
  });

  fastify.post('/', {
    preHandler: [fastify.authenticate, validate(reservationSchema)],
  }, async (request, reply) => {
    const d = request.body;
    const { rows } = await query(
      `INSERT INTO reservations (store_id, table_id, customer_id, reservation_date, party_size, status, deposit_amount, notes, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [request.user.storeId, d.table_id || null, d.customer_id || null,
       d.reservation_date, d.party_size, d.status || 'booked',
       d.deposit_amount || 0, d.notes || null, request.user.id]
    );

    if (d.table_id && (d.status || 'booked') !== 'cancelled') {
      await query(`UPDATE tables SET status = 'reserved' WHERE id = $1`, [d.table_id]);
    }

    return reply.code(201).send(rows[0]);
  });

  fastify.put('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema), validate(reservationSchema)],
  }, async (request, reply) => {
    const d = request.body;
    const { rows } = await query(
      `UPDATE reservations SET table_id = $1, customer_id = $2, reservation_date = $3,
       party_size = $4, status = $5, deposit_amount = $6, notes = $7
       WHERE id = $8 AND store_id = $9 RETURNING *`,
      [d.table_id || null, d.customer_id || null, d.reservation_date,
       d.party_size, d.status || 'booked', d.deposit_amount || 0,
       d.notes || null, request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Reservation not found' });
    return rows[0];
  });

  fastify.delete('/:id', {
    preHandler: [fastify.authenticate, validateParams(paramsSchema)],
  }, async (request, reply) => {
    const { rows } = await query(
      `UPDATE reservations SET status = 'cancelled'
       WHERE id = $1 AND store_id = $2 RETURNING *`,
      [request.params.id, request.user.storeId]
    );
    if (!rows.length) return reply.code(404).send({ error: 'Reservation not found' });
    if (rows[0].table_id) {
      await query(`UPDATE tables SET status = 'free' WHERE id = $1`, [rows[0].table_id]);
    }
    return { message: 'Reservation cancelled' };
  });
}
