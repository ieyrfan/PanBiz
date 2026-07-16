import { query } from '../db/index.js';
import { validateQuery } from '../middleware/validate.js';
import { z } from 'zod';

const reportQuerySchema = z.object({
  date_from: z.string().optional(),
  date_to: z.string().optional(),
});

export default async function reportRoutes(fastify) {
  fastify.get('/daily', {
    preHandler: [fastify.authenticate, validateQuery(reportQuerySchema)],
  }, async (request) => {
    const dateFrom = request.query.date_from || new Date().toISOString().slice(0, 10);
    const dateTo = request.query.date_to || dateFrom;

    const { rows: sales } = await query(
      `SELECT DATE(created_at) as date,
              COUNT(*) as order_count,
              SUM(grand_total) as revenue,
              SUM(subtotal) as subtotal,
              SUM(tax_total) as tax_total,
              SUM(discount_total) as discount_total
       FROM orders
       WHERE store_id = $1 AND status = 'paid'
         AND DATE(created_at) BETWEEN $2 AND $3
       GROUP BY DATE(created_at)
       ORDER BY date DESC`,
      [request.user.storeId, dateFrom, dateTo + 'T23:59:59']
    );

    return sales;
  });

  fastify.get('/today', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const today = new Date().toISOString().slice(0, 10);

    const { rows: summary } = await query(
      `SELECT
         COUNT(*) as total_orders,
         COALESCE(SUM(grand_total), 0) as revenue,
         COALESCE(SUM(subtotal), 0) as subtotal,
         COALESCE(SUM(tax_total), 0) as tax_total,
         COALESCE(SUM(discount_total), 0) as discount_total,
         COALESCE(AVG(grand_total), 0) as avg_order_value
       FROM orders
       WHERE store_id = $1 AND status = 'paid' AND DATE(created_at) = $2`,
      [request.user.storeId, today]
    );

    const { rows: byMethod } = await query(
      `SELECT p.method, COUNT(*) as count, SUM(p.amount) as total
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       WHERE o.store_id = $1 AND o.status = 'paid' AND DATE(o.created_at) = $2
       GROUP BY p.method`,
      [request.user.storeId, today]
    );

    const { rows: topProducts } = await query(
      `SELECT oi.name_snapshot as name, SUM(oi.quantity)::int as qty, SUM(oi.line_total) as revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.store_id = $1 AND o.status = 'paid' AND DATE(o.created_at) = $2
       GROUP BY oi.name_snapshot
       ORDER BY revenue DESC
       LIMIT 10`,
      [request.user.storeId, today]
    );

    return {
      summary: summary[0],
      payment_methods: byMethod,
      top_products: topProducts,
    };
  });

  fastify.get('/sales-trend', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows } = await query(
      `SELECT DATE(created_at) as date, SUM(grand_total) as revenue, COUNT(*) as orders
       FROM orders
       WHERE store_id = $1 AND status = 'paid'
         AND created_at >= NOW() - INTERVAL '30 days'
       GROUP BY DATE(created_at)
       ORDER BY date ASC`,
      [request.user.storeId]
    );
    return rows;
  });

  fastify.get('/products-ranking', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const dateFrom = request.query.date_from || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    const dateTo = request.query.date_to || new Date().toISOString().slice(0, 10);

    const { rows } = await query(
      `SELECT oi.name_snapshot as name,
              SUM(oi.quantity)::int as total_qty,
              SUM(oi.line_total) as total_revenue,
              COUNT(DISTINCT o.id) as order_count
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       WHERE o.store_id = $1 AND o.status = 'paid'
         AND DATE(o.created_at) BETWEEN $2 AND $3
       GROUP BY oi.name_snapshot
       ORDER BY total_revenue DESC
       LIMIT 20`,
      [request.user.storeId, dateFrom, dateTo + 'T23:59:59']
    );
    return rows;
  });

  fastify.get('/gross-profit', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const dateFrom = request.query.date_from || new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
    const dateTo = request.query.date_to || new Date().toISOString().slice(0, 10);

    const { rows } = await query(
      `SELECT DATE(o.created_at) as date,
              SUM(oi.line_total) as revenue,
              SUM(oi.quantity * p.cost) as cost_of_goods,
              SUM(oi.line_total) - SUM(oi.quantity * p.cost) as gross_profit
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN products p ON p.id = oi.product_id
       WHERE o.store_id = $1 AND o.status = 'paid'
         AND DATE(o.created_at) BETWEEN $2 AND $3
       GROUP BY DATE(o.created_at)
       ORDER BY date ASC`,
      [request.user.storeId, dateFrom, dateTo + 'T23:59:59']
    );
    return rows;
  });
}
