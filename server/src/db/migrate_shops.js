const pool = require('../config/db');

async function migrateToMultiTenant() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS shops (
        id SERIAL PRIMARY KEY,
        name VARCHAR(160) NOT NULL,
        phone VARCHAR(20),
        address TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      INSERT INTO shops (id, name, phone, address)
      VALUES (1, 'HisabKitab Demo Store', '9876543210', 'Main Market, Demo City')
      ON CONFLICT (id) DO NOTHING;
    `);

    // Keep serial sequence synced after explicit id=1 insert
    await client.query(`
      SELECT setval(pg_get_serial_sequence('shops', 'id'), COALESCE((SELECT MAX(id) FROM shops), 1));
    `);

    for (const table of ['users', 'products', 'customers', 'sales']) {
      await client.query(`
        ALTER TABLE ${table}
        ADD COLUMN IF NOT EXISTS shop_id INTEGER NOT NULL DEFAULT 1 REFERENCES shops(id) ON DELETE CASCADE;
      `);
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_${table}_shop_id ON ${table}(shop_id);
      `);
    }

    // Replace global unique constraints on products(sku) and customers(phone) with per-shop unique constraints
    await client.query(`ALTER TABLE products DROP CONSTRAINT IF EXISTS products_sku_key;`);
    await client.query(`ALTER TABLE customers DROP CONSTRAINT IF EXISTS customers_phone_key;`);

    await client.query(`
      DO $$ BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_shop_id_sku_key') THEN
          ALTER TABLE products ADD CONSTRAINT products_shop_id_sku_key UNIQUE (shop_id, sku);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customers_shop_id_phone_key') THEN
          ALTER TABLE customers ADD CONSTRAINT customers_shop_id_phone_key UNIQUE (shop_id, phone);
        END IF;
      END $$;
    `);

    await client.query('COMMIT');
    console.log('Multi-tenant migration completed successfully.');
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', error);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

migrateToMultiTenant();
