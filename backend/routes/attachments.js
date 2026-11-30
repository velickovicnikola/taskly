const path = require('path');
const express = require('express');
const pool = require('../db');
const auth = require('../middleware/auth');

const router = express.Router();
router.use(auth);

const MAX_SIZE_MB = 5;
const MAX_FILES_PER_TASK = 10;
// The type is decided by the server from the extension, never taken from the client
const MIME_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
};
const FIELDS = 'id, task_id, filename, mime_type, size, created_at';

async function userOwnsTask(taskId, userId) {
  const result = await pool.query('SELECT id FROM tasks WHERE id = $1 AND user_id = $2', [
    taskId,
    userId,
  ]);
  return result.rows.length > 0;
}

// GET /api/attachments?task_id=5 (details only, without file contents)
router.get('/', async (req, res) => {
  const { task_id } = req.query;
  if (!task_id) {
    return res.status(400).json({ message: 'task_id is required' });
  }

  try {
    if (!(await userOwnsTask(task_id, req.userId))) {
      return res.status(404).json({ message: 'Task not found' });
    }
    const result = await pool.query(
      `SELECT ${FIELDS} FROM attachments WHERE task_id = $1 ORDER BY id ASC`,
      [task_id]
    );
    res.json({ attachments: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// POST /api/attachments?task_id=5&filename=photo.png (the request body is the file itself)
router.post(
  '/',
  express.raw({ type: 'application/octet-stream', limit: `${MAX_SIZE_MB}mb` }),
  async (req, res) => {
    const { task_id, filename } = req.query;
    if (!task_id || typeof filename !== 'string' || !filename || filename.length > 255) {
      return res.status(400).json({ message: 'task_id and a valid filename are required' });
    }

    const mimeType = MIME_TYPES[path.extname(filename).toLowerCase()];
    if (!mimeType) {
      return res.status(400).json({ message: 'Only images, PDF and TXT files are allowed' });
    }
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ message: 'File is empty' });
    }

    try {
      if (!(await userOwnsTask(task_id, req.userId))) {
        return res.status(404).json({ message: 'Task not found' });
      }

      const count = await pool.query(
        'SELECT COUNT(*)::int AS total FROM attachments WHERE task_id = $1',
        [task_id]
      );
      if (count.rows[0].total >= MAX_FILES_PER_TASK) {
        return res
          .status(400)
          .json({ message: `A task can have at most ${MAX_FILES_PER_TASK} attachments` });
      }

      const result = await pool.query(
        `INSERT INTO attachments (task_id, filename, mime_type, size, data)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING ${FIELDS}`,
        [task_id, filename, mimeType, req.body.length, req.body]
      );
      res.status(201).json({ attachment: result.rows[0] });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Server error' });
    }
  }
);

// GET /api/attachments/:id/file (file contents)
router.get('/:id/file', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT a.mime_type, a.data FROM attachments a
       JOIN tasks t ON a.task_id = t.id
       WHERE a.id = $1 AND t.user_id = $2`,
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Attachment not found' });
    }
    res.set({
      'Content-Type': result.rows[0].mime_type,
      'Content-Disposition': 'attachment',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    });
    res.send(result.rows[0].data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// DELETE /api/attachments/:id
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query(
      `DELETE FROM attachments
       WHERE id = $1
         AND task_id IN (SELECT id FROM tasks WHERE user_id = $2)
       RETURNING id`,
      [req.params.id, req.userId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Attachment not found' });
    }
    res.json({ message: 'Attachment deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Errors from express.raw, for example a file that is too large
router.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: `File is larger than ${MAX_SIZE_MB} MB` });
  }
  next(err);
});

module.exports = router;