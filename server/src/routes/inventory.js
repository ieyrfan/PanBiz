import { query } from '../db/index.js';

export default async function inventoryRoutes(fastify) {
  fastify.get('/summary', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows: ingredients } = await query(
      `SELECT id, name, unit, current_stock, min_stock, cost_per_unit,
              (current_stock * cost_per_unit) as stock_value,
              CASE
                WHEN current_stock <= 0 THEN 'out'
                WHEN current_stock <= min_stock THEN 'low'
                ELSE 'ok'
              END as stock_status
       FROM ingredients
       WHERE store_id = $1 AND deleted_at IS NULL
       ORDER BY name`,
      [request.user.storeId]
    );

    const totalValue = ingredients.reduce((s, i) => s + parseFloat(i.stock_value), 0);
    const lowStock = ingredients.filter(i => i.stock_status === 'low').length;
    const outOfStock = ingredients.filter(i => i.stock_status === 'out').length;

    return {
      ingredients,
      summary: {
        total_ingredients: ingredients.length,
        total_value: totalValue,
        low_stock_count: lowStock,
        out_of_stock_count: outOfStock,
      },
    };
  });

  fastify.get('/movements', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { ingredient_id, direction, date_from, date_to } = request.query;
    const conditions = ['sm.store_id = $1'];
    const params = [request.user.storeId];
    let idx = 2;

    if (ingredient_id) { conditions.push(`sm.ingredient_id = $${idx++}`); params.push(parseInt(ingredient_id)); }
    if (direction) { conditions.push(`sm.direction = $${idx++}`); params.push(direction); }
    if (date_from) { conditions.push(`sm.created_at >= $${idx++}`); params.push(date_from); }
    if (date_to) { conditions.push(`sm.created_at <= $${idx++}`); params.push(date_to + 'T23:59:59'); }

    const { rows } = await query(
      `SELECT sm.*, i.name as ingredient_name, i.unit,
              u.full_name as staff_name
       FROM stock_movements sm
       JOIN ingredients i ON i.id = sm.ingredient_id
       LEFT JOIN users u ON u.id = sm.created_by
       WHERE ${conditions.join(' AND ')}
       ORDER BY sm.created_at DESC
       LIMIT 200`,
      params
    );
    return rows;
  });

  fastify.get('/bom-overview', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const { rows } = await query(
      `SELECT p.id as product_id, p.name as product_name, p.price, p.cost,
              json_agg(json_build_object(
                'ingredient_id', i.id,
                'ingredient_name', i.name,
                'unit', i.unit,
                'quantity', pb.quantity,
                'current_stock', i.current_stock
              )) as bom,
              CASE
                WHEN NOT EXISTS (SELECT 1 FROM product_boms WHERE product_id = p.id) THEN NULL
                ELSE (
                  SELECT MIN(FLOOR(i2.current_stock / pb2.quantity))
                  FROM product_boms pb2
                  JOIN ingredients i2 ON i2.id = pb2.ingredient_id
                  WHERE pb2.product_id = p.id AND pb2.quantity > 0
                )
              END as portions_available
       FROM products p
       LEFT JOIN product_boms pb ON pb.product_id = p.id
       LEFT JOIN ingredients i ON i.id = pb.ingredient_id
       WHERE p.store_id = $1 AND p.deleted_at IS NULL
       GROUP BY p.id, p.name, p.price, p.cost
       ORDER BY p.name`,
      [request.user.storeId]
    );
    return rows;
  });
}
