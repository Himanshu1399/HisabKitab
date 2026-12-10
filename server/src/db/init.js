const fs = require('fs');
const path = require('path');
const pool = require('../config/db');

async function initDatabase() {
  try {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf8');

    await pool.query(sql);

    const result = await pool.query(
      'SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name',
      ['public']
    );

    console.log('Schema applied successfully. Tables:', result.rows.map((r) => r.table_name));
  } catch (error) {
    console.error('Failed to initialize database:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

initDatabase();
