const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const MAX_THEMES = 20;

// Returns an error message, or null when the body is valid
function validate(body) {
  const { name, primary_color, secondary_color, text_color } = body;

  if (typeof name !== 'string' || !name.trim() || name.trim().length > 40) {
    return 'Name is required (max 40 characters)';
  }
  for (const color of [primary_color, secondary_color, text_color]) {
    if (typeof color !== 'string' || !HEX_COLOR.test(color)) {
      return 'Colors must be in #rrggbb format';
    }
  }
  return null;
}

// GET /api/themes (custom themes of the logged-in user)
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM custom_themes WHERE user_id = $1 ORDER BY created_at ASC, id ASC',
      [req.userId]
    );
    res.json({ themes: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/themes
router.post('/', async (req, res) => {
  const problem = validate(req.body);
  if (problem) {
    return res.status(400).json({ message: problem });
  }

  try {
    const count = await pool.query('SELECT COUNT(*)::int AS total FROM custom_themes WHERE user_id = $1', [
      req.userId,
    ]);
    if (count.rows[0].total >= MAX_THEMES) {
      return res.status(400).json({ message: `You can save up to ${MAX_THEMES} custom themes` });
    }

    const { name, primary_color, secondary_color, text_color } = req.body;
    const result = await pool.query(
      `INSERT INTO custom_themes (user_id, name, primary_color, secondary_color, text_color)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [req.userId, name.trim(), primary_color.toLowerCase(), secondary_color.toLowerCase(), text_color.toLowerCase()]
    );
    res.status(201).json({ theme: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/themes/:id
router.put('/:id', async (req, res) => {
  const problem = validate(req.body);
  if (problem) {
    return res.status(400).json({ message: problem });
  }

  try {
    const { name, primary_color, secondary_color, text_color } = req.body;
    const result = await pool.query(
      `UPDATE custom_themes
       SET name = $1, primary_color = $2, secondary_color = $3, text_color = $4
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [
        name.trim(),
        primary_color.toLowerCase(),
        secondary_color.toLowerCase(),
        text_color.toLowerCase(),
        req.params.id,
        req.userId,
      ]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Theme not found' });
    }
    res.json({ theme: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/themes/:id
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM custom_themes WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Theme not found' });
    }
    res.json({ message: 'Theme deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;