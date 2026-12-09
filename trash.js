const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function saveToTrash(item) {
  const id = Number(item.id) || Date.now();
  const payload = {
    ...item,
    id,
    deletedAt: new Date().toISOString()
  };

  await pool.query(
    `INSERT INTO requests (id, data, is_deleted)
     VALUES ($1, $2, TRUE)
     ON CONFLICT (id)
     DO UPDATE SET data = EXCLUDED.data, is_deleted = TRUE`,
    [id, JSON.stringify(payload)]
  );
}

module.exports = { saveToTrash };
