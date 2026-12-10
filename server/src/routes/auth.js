const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const result = await pool.query(
      'SELECT id, name, email, password_hash, role, is_active FROM users WHERE email = $1',
      [email.trim().toLowerCase()]
    );

    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    if (!user.is_active) {
      return res.status(403).json({
        message: 'This account has been deactivated. Contact the store owner.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const payload = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '12h' });

    return res.json({ token, user: payload });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Server error during login' });
  }
});

// POST /api/auth/register (OWNER only - create staff or owner accounts)
router.post('/register', authenticate, authorize('OWNER'), async (req, res) => {
  try {
    const { name, email, password, role = 'STAFF' } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    if (!['OWNER', 'STAFF'].includes(role)) {
      return res.status(400).json({ message: 'Role must be OWNER or STAFF' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at`,
      [name.trim(), email.trim().toLowerCase(), passwordHash, role]
    );

    return res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    console.error('Register error:', error);
    return res.status(500).json({ message: 'Failed to create user' });
  }
});

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => {
  return res.json({ user: req.user });
});

// GET /api/auth/users (OWNER only - view all team members)
router.get('/users', authenticate, authorize('OWNER'), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role, is_active, created_at FROM users ORDER BY id ASC'
    );
    return res.json(result.rows);
  } catch (error) {
    console.error('List users error:', error);
    return res.status(500).json({ message: 'Failed to load users' });
  }
});

// PATCH /api/auth/users/:id/status (OWNER only - activate or deactivate a user)
router.patch('/users/:id/status', authenticate, authorize('OWNER'), async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;

    if (typeof is_active !== 'boolean') {
      return res.status(400).json({ message: 'is_active must be a boolean' });
    }

    if (Number(id) === req.user.id && !is_active) {
      return res.status(400).json({ message: 'You cannot deactivate your own account' });
    }

    const result = await pool.query(
      `UPDATE users
       SET is_active = $1
       WHERE id = $2
       RETURNING id, name, email, role, is_active, created_at`,
      [is_active, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    console.error('Toggle user status error:', error);
    return res.status(500).json({ message: 'Failed to update user status' });
  }
});

// PUT /api/auth/users/:id (OWNER only - update team member)
router.put('/users/:id', authenticate, authorize('OWNER'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, role, password } = req.body;

    if (!name || !email || !['OWNER', 'STAFF'].includes(role)) {
      return res.status(400).json({ message: 'Valid name, email, and role are required' });
    }

    if (Number(id) === req.user.id && role !== 'OWNER') {
      return res.status(400).json({ message: 'You cannot demote your own account' });
    }

    let result;
    if (password && password.trim().length > 0) {
      const passwordHash = await bcrypt.hash(password, 10);
      result = await pool.query(
        `UPDATE users
         SET name = $1, email = $2, role = $3, password_hash = $4
         WHERE id = $5
         RETURNING id, name, email, role, created_at`,
        [name.trim(), email.trim().toLowerCase(), role, passwordHash, id]
      );
    } else {
      result = await pool.query(
        `UPDATE users
         SET name = $1, email = $2, role = $3
         WHERE id = $4
         RETURNING id, name, email, role, created_at`,
        [name.trim(), email.trim().toLowerCase(), role, id]
      );
    }

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    console.error('Update user error:', error);
    return res.status(500).json({ message: 'Failed to update user' });
  }
});

// DELETE /api/auth/users/:id (OWNER only - remove team member)
router.delete('/users/:id', authenticate, authorize('OWNER'), async (req, res) => {
  try {
    const { id } = req.params;

    if (Number(id) === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }

    const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    return res.json({ message: 'User deleted successfully' });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        message: 'Cannot delete a user who has recorded sales history',
      });
    }
    console.error('Delete user error:', error);
    return res.status(500).json({ message: 'Failed to delete user' });
  }
});

module.exports = router;
