const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || 'teekhauser',
  password: process.env.DB_PASSWORD || 'teekhapass',
  database: process.env.DB_NAME || 'tasksdb',
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
});

const COLORS = ['yellow', 'pink', 'mint', 'blue', 'orange'];

async function initDb() {
  for (let attempt = 1; attempt <= 10; attempt++) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS notes (
          id SERIAL PRIMARY KEY,
          content TEXT NOT NULL,
          color TEXT NOT NULL DEFAULT 'yellow',
          x DOUBLE PRECISION NOT NULL DEFAULT 80,
          y DOUBLE PRECISION NOT NULL DEFAULT 80,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )`);
      console.log('Database ready');
      return;
    } catch (err) {
      console.log(`Database not ready (attempt ${attempt}): ${err.message}`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
  console.error('Could not connect to the database, exiting');
  process.exit(1);
}

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.get('/ready', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ready' });
  } catch (err) {
    res.status(503).json({ status: 'database unavailable' });
  }
});

// fetch all notes
app.get('/api/notes', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, content, color, x, y FROM notes ORDER BY id');
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'database error' });
  }
});

// create note
app.post('/api/notes', async (req, res) => {
  const content = (req.body.content || '').trim();
  if (!content) return res.status(400).json({ error: 'content is required' });
  const color = COLORS.includes(req.body.color) ? req.body.color : 'yellow';
  const x = Number.isFinite(Number(req.body.x)) ? Number(req.body.x) : 80;
  const y = Number.isFinite(Number(req.body.y)) ? Number(req.body.y) : 80;
  try {
    const result = await pool.query(
      'INSERT INTO notes (content, color, x, y) VALUES ($1, $2, $3, $4) RETURNING id, content, color, x, y',
      [content, color, x, y]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'database error' });
  }
});

// update position (called when a note is dropped after dragging)
app.patch('/api/notes/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'invalid id' });
  const x = Number(req.body.x);
  const y = Number(req.body.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return res.status(400).json({ error: 'x and y are required' });
  }
  try {
    const result = await pool.query(
      'UPDATE notes SET x = $1, y = $2 WHERE id = $3 RETURNING id, content, color, x, y',
      [x, y, id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'note not found' });
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'database error' });
  }
});

// delete note
app.delete('/api/notes/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'invalid id' });
  try {
    await pool.query('DELETE FROM notes WHERE id = $1', [id]);
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'database error' });
  }
});

const PORT = process.env.PORT || 3000;
initDb().then(() => {
  app.listen(PORT, () => console.log(`API listening on port ${PORT}`));
});