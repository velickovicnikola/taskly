const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const MAX_THEMES = 20;
// Built-in themes ('light', 'dark', 'system', 'red-lighter', ...) or a custom theme ('custom:12')
const THEME_ID = /^(light|dark|system|[a-z]+-(lighter|darker)|custom:\d+)$/;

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

// GET /api/themes/active (the theme this account used last)
router.get('/active', async (req, res) => {
  try {
    const result = await pool.query('SELECT active_theme FROM users WHERE id = $1', [req.userId]);
    let theme = (result.rows[0] && result.rows[0].active_theme) || 'light';
    let custom = null;

    if (theme.startsWith('custom:')) {
      const found = await pool.query(
        'SELECT * FROM custom_themes WHERE id = $1 AND user_id = $2',
        [Number(theme.slice('custom:'.length)), req.userId]
      );
      if (found.rows.length > 0) {
        custom = found.rows[0];
      } else {
        theme = 'light'; // the custom theme was deleted
      }
    }

    res.json({ theme, custom });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// PUT /api/themes/active  { theme }
router.put('/active', async (req, res) => {
  const { theme } = req.body;

  if (typeof theme !== 'string' || !THEME_ID.test(theme)) {
    return res.status(400).json({ message: 'Invalid theme' });
  }

  try {
    if (theme.startsWith('custom:')) {
      const found = await pool.query(
        'SELECT id FROM custom_themes WHERE id = $1 AND user_id = $2',
        [Number(theme.slice('custom:'.length)), req.userId]
      );
      if (found.rows.length === 0) {
        return res.status(404).json({ message: 'Theme not found' });
      }
    }

    await pool.query('UPDATE users SET active_theme = $1 WHERE id = $2', [theme, req.userId]);
    res.json({ theme });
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