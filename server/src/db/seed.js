const bcrypt = require('bcrypt');
const pool = require('../config/db');

const SALT_ROUNDS = 10;

async function seedDatabase() {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Seed Demo Users (Owner & Staff for RBAC + One-Click Demo Login)
    const ownerHash = await bcrypt.hash('owner123', SALT_ROUNDS);
    const staffHash = await bcrypt.hash('staff123', SALT_ROUNDS);

    const users = [
      ['Rajesh Sharma (Owner)', 'owner@hisabkitab.com', ownerHash, 'OWNER'],
      ['Amit Verma (Staff)', 'staff@hisabkitab.com', staffHash, 'STAFF'],
    ];

    for (const [name, email, passwordHash, role] of users) {
      await client.query(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (email) DO NOTHING`,
        [name, email, passwordHash, role]
      );
    }

    // 2. Seed Sample Retail/Wholesale Products
    const products = [
      ['SKU-1001', 'Basmati Rice 25kg Bag', 'Grains', '1650.00', '1950.00', 40, 10],
      ['SKU-1002', 'Mustard Oil 1L Bottle', 'Oils', '135.00', '165.00', 85, 20],
      ['SKU-1003', 'Toor Dal 1kg Pack', 'Pulses', '118.00', '145.00', 60, 15],
      ['SKU-1004', 'Refined Sugar 5kg Pack', 'Essentials', '195.00', '230.00', 4, 10],
      ['SKU-1005', 'Assam Tea Powder 500g', 'Beverages', '180.00', '240.00', 30, 8],
      ['SKU-1006', 'Detergent Bar Pack (10x)', 'Household', '82.00', '110.00', 50, 12],
    ];

    for (const [sku, name, category, costPrice, sellingPrice, stockQty, reorderLevel] of products) {
      await client.query(
        `INSERT INTO products (sku, name, category, cost_price, selling_price, stock_qty, reorder_level)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (sku) DO NOTHING`,
        [sku, name, category, costPrice, sellingPrice, stockQty, reorderLevel]
      );
    }

    // 3. Seed Sample Customers
    const customers = [
      ['Gupta General Store', '9876543210', '25000.00'],
      ['Mehta Kirana Mart', '9876543211', '15000.00'],
      ['Suresh Traders', '9876543212', '10000.00'],
    ];

    for (const [name, phone, creditLimit] of customers) {
      await client.query(
        `INSERT INTO customers (name, phone, credit_limit)
         VALUES ($1, $2, $3)
         ON CONFLICT (phone) DO NOTHING`,
        [name, phone, creditLimit]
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
