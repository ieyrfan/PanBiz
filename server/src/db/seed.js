import { query, transaction } from './index.js';
import bcrypt from 'bcryptjs';

const PIN_HASH = await bcrypt.hash('0000', 10);
const CASH_PIN_HASH = await bcrypt.hash('1111', 10);
const CHEF_PIN_HASH = await bcrypt.hash('2222', 10);

async function seed() {
  console.log('Seeding database...');

  await transaction(async (client) => {
    // Store
    const { rows: [store] } = await client.query(
      `INSERT INTO stores (name, address, phone, tax_rate, currency_sym, receipt_footer)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      ['Kedai Demo', 'No 1, Jalan Contoh, 50000 Kuala Lumpur', '012-3456789', 6.00, 'RM',
       'Terima kasih, jumpa lagi! / Thank you!']
    );
    console.log(`  Store: ${store.name} (ID: ${store.id})`);

    // Roles
    const { rows: ownerRole } = await client.query(
      `INSERT INTO roles (name, description, permissions)
       VALUES ('owner', 'Store owner', '{"manage_staff":true,"manage_products":true,"manage_inventory":true,"view_reports":true,"manage_settings":true,"process_sales":true,"manage_tables":true,"manage_customers":true}'::jsonb)
       RETURNING id`
    );
    const { rows: cashierRole } = await client.query(
      `INSERT INTO roles (name, description, permissions)
       VALUES ('cashier', 'Cashier', '{"process_sales":true,"manage_customers":true}'::jsonb)
       RETURNING id`
    );
    const { rows: chefRole } = await client.query(
      `INSERT INTO roles (name, description, permissions)
       VALUES ('chef', 'Kitchen staff', '{"view_orders":true}'::jsonb)
       RETURNING id`
    );
    const { rows: managerRole } = await client.query(
      `INSERT INTO roles (name, description, permissions)
       VALUES ('manager', 'Store manager', '{"manage_staff":true,"manage_products":true,"manage_inventory":true,"view_reports":true,"process_sales":true,"manage_tables":true,"manage_customers":true}'::jsonb)
       RETURNING id`
    );

    // Users
    await client.query(
      `INSERT INTO users (store_id, role_id, staff_code, full_name, pin_hash, phone) VALUES
       ($1, $2, 'ADMIN', 'Owner', $5, '012-3456789'),
       ($1, $3, 'CASH', 'Ali Cashier', $6, '011-2222333'),
       ($1, $4, 'CHEF', 'Chef Latif', $7, '013-4445555')`,
      [store.id, ownerRole.id, cashierRole.id, chefRole.id, PIN_HASH, CASH_PIN_HASH, CHEF_PIN_HASH]
    );
    console.log('  Users: ADMIN, CASH, CHEF');

    // Settings
    await client.query(
      `INSERT INTO settings (store_id, lang, theme, round_to, loyalty_rate) VALUES ($1, 'ms', 'light', 0.05, 1.0)`,
      [store.id]
    );

    // Categories
    const { rows: catMkn } = await client.query(
      `INSERT INTO categories (store_id, name, sort_order) VALUES ($1, 'Makanan', 1) RETURNING id`, [store.id]
    );
    const { rows: catMnm } = await client.query(
      `INSERT INTO categories (store_id, name, sort_order) VALUES ($1, 'Minuman', 2) RETURNING id`, [store.id]
    );
    const { rows: catPcn } = await client.query(
      `INSERT INTO categories (store_id, name, sort_order) VALUES ($1, 'Pencuci Mulut', 3) RETURNING id`, [store.id]
    );
    const { rows: catMnmP } = await client.query(
      `INSERT INTO categories (store_id, name, parent_id, sort_order) VALUES ($1, 'Panas', $2, 1) RETURNING id`,
      [store.id, catMnm.id]
    );
    const { rows: catMnmS } = await client.query(
      `INSERT INTO categories (store_id, name, parent_id, sort_order) VALUES ($1, 'Sejuk', $2, 2) RETURNING id`,
      [store.id, catMnm.id]
    );
    console.log('  Categories: Makanan, Minuman (Panas, Sejuk), Pencuci Mulut');

    // Ingredients
    const ingredients = [
      ['Beras', 'kg', 20, 5, 4.50],
      ['Ayam', 'kg', 15, 5, 9.00],
      ['Telur', 'biji', 120, 30, 0.40],
      ['Santan', 'liti', 10, 3, 6.00],
      ['Mee', 'pak', 40, 10, 1.20],
      ['Gula', 'kg', 25, 5, 2.80],
      ['Teh', 'pak', 30, 8, 3.50],
      ['Kopi', 'pak', 30, 8, 4.00],
      ['Susu Kacang', 'kg', 8, 2, 8.00],
      ['Air Batu', 'kg', 50, 10, 0.80],
    ];
    const ingIds = {};
    for (const [name, unit, stock, minStock, cost] of ingredients) {
      const { rows } = await client.query(
        `INSERT INTO ingredients (store_id, name, unit, current_stock, min_stock, cost_per_unit)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, name`,
        [store.id, name, unit, stock, minStock, cost]
      );
      ingIds[rows[0].name] = rows[0].id;
    }
    console.log(`  Ingredients: ${ingredients.length} items`);

    // Products + BOM
    const products = [
      { name: 'Nasi Lemak Ayam', plu: 'A001', cat: catMkn.id, price: 7.50, cost: 3.20, bom: [['Beras', 0.2], ['Ayam', 0.15], ['Telur', 1], ['Santan', 0.05], ['Susu Kacang', 0.02]] },
      { name: 'Nasi Goreng Ayam', plu: 'A002', cat: catMkn.id, price: 8.00, cost: 3.80, bom: [['Beras', 0.2], ['Ayam', 0.15], ['Mee', 0.5], ['Telur', 1]] },
      { name: 'Mee Goreng', plu: 'A003', cat: catMkn.id, price: 6.50, cost: 2.90, bom: [['Mee', 0.5], ['Telur', 1], ['Susu Kacang', 0.02]] },
      { name: 'Ayam Goreng', plu: 'A004', cat: catMkn.id, price: 4.00, cost: 1.80, bom: [['Ayam', 0.2]] },
      { name: 'Teh Tarik', plu: 'B001', cat: catMnmP.id, price: 2.50, cost: 0.80, bom: [['Teh', 0.02], ['Gula', 0.03]] },
      { name: 'Kopi O', plu: 'B002', cat: catMnmP.id, price: 2.00, cost: 0.60, bom: [['Kopi', 0.02]] },
      { name: 'Teh O Ais', plu: 'B003', cat: catMnmS.id, price: 2.50, cost: 0.70, bom: [['Teh', 0.02], ['Air Batu', 0.2]] },
      { name: 'Sirap Ais', plu: 'B004', cat: catMnmS.id, price: 2.00, cost: 0.50, bom: [['Gula', 0.05], ['Air Batu', 0.2]] },
      { name: 'ABC', plu: 'C001', cat: catPcn.id, price: 4.50, cost: 1.50, bom: [['Air Batu', 0.3], ['Gula', 0.05], ['Susu Kacang', 0.03]] },
      { name: 'Kuih Lapis', plu: 'C002', cat: catPcn.id, price: 1.50, cost: 0.60, bom: [] },
    ];

    for (const p of products) {
      const { rows: [prod] } = await client.query(
        `INSERT INTO products (store_id, category_id, plu, name, price, cost)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [store.id, p.cat, p.plu, p.name, p.price, p.cost]
      );
      for (const [ingName, qty] of p.bom) {
        if (ingIds[ingName]) {
          await client.query(
            `INSERT INTO product_boms (product_id, ingredient_id, quantity, created_by)
             VALUES ($1, $2, $3, $4)`,
            [prod.id, ingIds[ingName], qty, 1]
          );
        }
      }
    }
    console.log(`  Products: ${products.length} items with BOM`);

    // Tables
    const tables = [
      ['M1', 2], ['M2', 2], ['M3', 4], ['M4', 4], ['M5', 6], ['M6', 6],
    ];
    for (const [name, cap] of tables) {
      await client.query(
        `INSERT INTO tables (store_id, name, capacity, created_by) VALUES ($1, $2, $3, $4)`,
        [store.id, name, cap, 1]
      );
    }
    console.log(`  Tables: ${tables.length}`);

    // Sample customer
    await client.query(
      `INSERT INTO customers (store_id, name, phone_number, created_by)
       VALUES ($1, 'Abu Bin Ali', '011-1111111', $2)`,
      [store.id, 1]
    );
    console.log('  Customers: 1 sample');
  });

  console.log('Seed completed successfully!');
  console.log('Login credentials:');
  console.log('  ADMIN / 0000 (Owner)');
  console.log('  CASH  / 1111 (Cashier)');
  console.log('  CHEF  / 2222 (Chef)');
  process.exit(0);
}

seed().catch(err => {
  console.error('Seed failed:', err);
  process.exit(1);
});
