const bcrypt = require('bcrypt');
const pool = require('../config/db');

const SALT_ROUNDS = 10;

async function seedDatabase() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Seed Default Demo Shop
    await client.query(
      `INSERT INTO shops (id, name, phone, address)
       VALUES (1, 'HisabKitab Demo Store', '9876543210', 'Main Market, Demo City')
       ON CONFLICT (id) DO NOTHING`
    );

    await client.query(
      `SELECT setval(pg_get_serial_sequence('shops', 'id'), COALESCE((SELECT MAX(id) FROM shops), 1))`
    );

    // 2. Seed Demo Users (Owner & Staff for RBAC + One-Click Demo Login)
    const ownerHash = await bcrypt.hash('owner123', SALT_ROUNDS);
    const staffHash = await bcrypt.hash('staff123', SALT_ROUNDS);

    const users = [
      [1, 'Rajesh Sharma (Owner)', 'owner@hisabkitab.com', ownerHash, 'OWNER'],
      [1, 'Amit Verma (Staff)', 'staff@hisabkitab.com', staffHash, 'STAFF'],
    ];

    for (const [shopId, name, email, passwordHash, role] of users) {
      await client.query(
        `INSERT INTO users (shop_id, name, email, password_hash, role)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (email) DO NOTHING`,
        [shopId, name, email, passwordHash, role]
      );
    }

    // 3. Seed Sample Retail/Wholesale Products for Shop 1
    const products = [
      [1, 'SKU-1001', 'Basmati Rice 25kg Bag', 'Grains', '1650.00', '1950.00', 40, 10],
      [1, 'SKU-1002', 'Mustard Oil 1L Bottle', 'Oils', '135.00', '165.00', 85, 20],
      [1, 'SKU-1003', 'Toor Dal 1kg Pack', 'Pulses', '118.00', '145.00', 60, 15],
      [1, 'SKU-1004', 'Refined Sugar 5kg Pack', 'Essentials', '195.00', '230.00', 4, 10],
      [1, 'SKU-1005', 'Assam Tea Powder 500g', 'Beverages', '180.00', '240.00', 30, 8],
      [1, 'SKU-1006', 'Detergent Bar Pack (10x)', 'Household', '82.00', '110.00', 50, 12],
    ];

    for (const [shopId, sku, name, category, costPrice, sellingPrice, stockQty, reorderLevel] of products) {
      await client.query(
        `INSERT INTO products (shop_id, sku, name, category, cost_price, selling_price, stock_qty, reorder_level)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (shop_id, sku) DO NOTHING`,
        [shopId, sku, name, category, costPrice, sellingPrice, stockQty, reorderLevel]
      );
    }

    // 4. Seed Sample Customers for Shop 1
    const customers = [
      [1, 'Gupta General Store', '9876543210', '25000.00'],
      [1, 'Mehta Kirana Mart', '9876543211', '15000.00'],
      [1, 'Suresh Traders', '9876543212', '10000.00'],
    ];

    for (const [shopId, name, phone, creditLimit] of customers) {
      await client.query(
        `INSERT INTO customers (shop_id, name, phone, credit_limit)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (shop_id, phone) DO NOTHING`,
        [shopId, name, phone, creditLimit]
      );
    }

    await client.query('COMMIT');
    console.log('Seed completed successfully.');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Seed failed, rolled back:', error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seedDatabase();
