const express = require('express');
const path = require('path');
const { Pool } = require('pg');
const { saveToTrash } = require('./trast');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(__dirname));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS requests (
      id BIGINT PRIMARY KEY,
      data JSONB NOT NULL,
      is_deleted BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);
}

// Получить все активные заявки
app.get('/api/requests', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT data FROM requests WHERE is_deleted = FALSE ORDER BY id DESC'
    );
    res.json(result.rows.map(row => row.data));
  } catch (err) {
    console.error('Ошибка чтения заявок:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// Получить заявки из корзины
app.get('/api/deleted-requests', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT data FROM requests WHERE is_deleted = TRUE ORDER BY id DESC'
    );
    res.json(result.rows.map(row => row.data));
  } catch (err) {
    console.error('Ошибка чтения корзины:', err);
    res.status(500).json({ error: 'Ошибка сервера' });
  }
});

// Создать новую заявку
app.post('/api/requests', async (req, res) => {
  try {
    const newRequest = {
      ...req.body,
      id: Number(req.body.id) || Date.now()
    };

    await pool.query(
      `INSERT INTO requests (id, data, is_deleted)
       VALUES ($1, $2, FALSE)
       ON CONFLICT (id)
       DO UPDATE SET data = EXCLUDED.data, is_deleted = FALSE`,
      [newRequest.id, JSON.stringify(newRequest)]
    );

    res.status(201).json(newRequest);
  } catch (err) {
    console.error('Ошибка сохранения заявки:', err);
    res.status(500).json({ error: 'Ошибка сохранения' });
  }
});

// Переместить заявку в корзину через trast.js
app.delete('/api/requests/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const result = await pool.query(
      'SELECT data FROM requests WHERE id = $1',
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Заявку не найдено' });
    }

    await saveToTrash(result.rows[0].data);
    res.json({ success: true });
  } catch (err) {
    console.error('Ошибка переноса в корзину:', err);
    res.status(500).json({ error: 'Ошибка удаления' });
  }
});

// Восстановить заявку из корзины
app.post('/api/requests/:id/restore', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const result = await pool.query(
      'UPDATE requests SET is_deleted = FALSE WHERE id = $1 RETURNING data',
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'Заявку не найдено' });
    }

    res.json({ success: true, item: result.rows[0].data });
  } catch (err) {
    console.error('Ошибка восстановления заявки:', err);
    res.status(500).json({ error: 'Ошибка восстановления' });
  }
});

// Окончательно удалить заявку из базы
app.delete('/api/deleted-requests/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await pool.query('DELETE FROM requests WHERE id = $1', [id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Ошибка окончательного удаления:', err);
    res.status(500).json({ error: 'Ошибка окончательного удаления' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Сервер запущен на порту ${PORT}`);
    });
  })
  .catch(err => {
    console.error('Ошибка подключения к базе данных:', err);
    process.exit(1);
  });
