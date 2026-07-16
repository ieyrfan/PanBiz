import { z } from 'zod';
import { query, transaction, getClient } from '../db/index.js';
import { validate } from '../middleware/validate.js';

const bomItemSchema = z.object({
  ingredient_id: z.number().int().positive(),
  quantity: z.number().positive(),
});

const bomSchema = z.object({
  product_id: z.number().int().positive(),
  items: z.array(bomItemSchema).min(1),
});

export default async function bomRoutes(fastify) {
  fastify.get('/:productId', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const productId = parseInt(request.params.productId);
    const { rows } = await query(
      `SELECT pb.*, i.name as ingredient_name, i.unit, i.current_stock
       FROM product_boms pb
       JOIN ingredients i ON i.id = pb.ingredient_id
       WHERE pb.product_id = $1
       ORDER BY i.name`,
      [productId]
    );
    return rows;
  });

  fastify.put('/:productId', {
    preHandler: [fastify.authenticate, validate(bomSchema)],
  }, async (request) => {
    const { product_id, items } = request.body;
    const client = await getClient();
    try {
      await client.query('BEGIN');
      await client.query('DELETE FROM product_boms WHERE product_id = $1', [product_id]);
      for (const item of items) {
        await client.query(
          `INSERT INTO product_boms (product_id, ingredient_id, quantity, created_by)
           VALUES ($1, $2, $3, $4)`,
          [product_id, item.ingredient_id, item.quantity, request.user.id]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    return { message: 'BOM updated', product_id, items_count: items.length };
  });

  fastify.get('/portions/:productId', {
    preHandler: [fastify.authenticate],
  }, async (request) => {
    const productId = parseInt(request.params.productId);
    const { rows: bom } = await query(
      `SELECT pb.quantity, pb.ingredient_id, i.current_stock, i.unit
       FROM product_boms pb
       JOIN ingredients i ON i.id = pb.ingredient_id
       WHERE pb.product_id = $1`,
      [productId]
    );

    if (!bom.length) return { portions: null, recipe: false };

    let min = Infinity;
    for (const b of bom) {
      if (b.current_stock <= 0) return { portions: 0, recipe: true, details: bom };
      min = Math.min(min, Math.floor(b.current_stock / b.quantity));
    }
    return { portions: min === Infinity ? 0 : min, recipe: true, details: bom };
  });
}
