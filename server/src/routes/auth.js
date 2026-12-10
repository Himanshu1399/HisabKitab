const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

function buildUserPayload(user) {
  return {
    id: user.id,
    shop_id: user.shop_id,
    shop_name: user.shop_name,
    shop_phone: user.shop_phone || '',
    shop_address: user.shop_address || '',
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

// POST /api/auth/register-shop (Public - onboard a new shop & owner account)
router.post('/register-shop', async (req, res) => {
  const { shop_name, shop_phone = '', shop_address = '', owner_name, email, password } = req.body;

  if (!shop_name || !owner_name || !email || !password) {
    return res.status(400).json({
      message: 'Shop name, owner name, email, and password are required',
    });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const shopRes = await client.query(
      `INSERT INTO shops (name, phone, address)
       VALUES ($1, $2, $3)
       RETURNING id, name, phone, address`,
      [shop_name.trim(), shop_phone.trim(), shop_address.trim()]
    );
    const shop = shopRes.rows[0];

    const passwordHash = await bcrypt.hash(password, 10);

    const userRes = await client.query(
      `INSERT INTO users (shop_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, 'OWNER')
       RETURNING id, shop_id, name, email, role`,
      [shop.id, owner_name.trim(), email.trim().toLowerCase(), passwordHash]
    );
    const createdUser = userRes.rows[0];

    await client.query('COMMIT');

    const payload = buildUserPayload({
      ...createdUser,
      shop_name: shop.name,
      shop_phone: shop.phone,
      shop_address: shop.address,
    });

    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '12h' });
    return res.status(201).json({ token, user: payload });
  } catch (error) {
    await client.query('ROLLBACK');
    if (error.code === '23505') {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    console.error('Register shop error:', error);
    return res.status(500).json({ message: 'Failed to register shop' });
  } finally {
    client.release();
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const result = await pool.query(
      `SELECT u.id, u.shop_id, u.name, u.email, u.password_hash, u.role, u.is_active,
              s.name AS shop_name, s.phone AS shop_phone, s.address AS shop_address
       FROM users u
       JOIN shops s ON u.shop_id = s.id
       WHERE u.email = $1`,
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

    const payload = buildUserPayload(user);
    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '12h' });

    return res.json({ token, user: payload });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Server error during login' });
  }
});

function guardDemoShop(req, res) {
  if (req.user.shop_id === 1) {
    res.status(403).json({
      message: 'Demo store team & shop settings are locked. Register your own shop to customize.',
    });
    return true;
  }
  return false;
}

// POST /api/auth/register (OWNER only - create staff or owner accounts inside the same shop)
router.post('/register', authenticate, authorize('OWNER'), async (req, res) => {
  if (guardDemoShop(req, res)) return;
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
      `INSERT INTO users (shop_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, shop_id, name, email, role, is_active, created_at`,
      [req.user.shop_id, name.trim(), email.trim().toLowerCase(), passwordHash, role]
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

// GET /api/auth/users (OWNER only - view team members for this shop)
router.get('/users', authenticate, authorize('OWNER'), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, role, is_active, created_at FROM users WHERE shop_id = $1 ORDER BY id ASC',
      [req.user.shop_id]
    );
    return res.json(result.rows);
  } catch (error) {
    console.error('List users error:', error);
    return res.status(500).json({ message: 'Failed to load users' });
  }
});

// PATCH /api/auth/users/:id/status (OWNER only - activate or deactivate a user in this shop)
router.patch('/users/:id/status', authenticate, authorize('OWNER'), async (req, res) => {
  if (guardDemoShop(req, res)) return;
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
       WHERE id = $2 AND shop_id = $3
       RETURNING id, name, email, role, is_active, created_at`,
      [is_active, id, req.user.shop_id]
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

// PUT /api/auth/users/:id (OWNER only - update team member in this shop)
router.put('/users/:id', authenticate, authorize('OWNER'), async (req, res) => {
  if (guardDemoShop(req, res)) return;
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
         WHERE id = $5 AND shop_id = $6
         RETURNING id, name, email, role, is_active, created_at`,
        [name.trim(), email.trim().toLowerCase(), role, passwordHash, id, req.user.shop_id]
      );
    } else {
      result = await pool.query(
        `UPDATE users
         SET name = $1, email = $2, role = $3
         WHERE id = $4 AND shop_id = $5
         RETURNING id, name, email, role, is_active, created_at`,
        [name.trim(), email.trim().toLowerCase(), role, id, req.user.shop_id]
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

// DELETE /api/auth/users/:id (OWNER only - remove team member in this shop)
router.delete('/users/:id', authenticate, authorize('OWNER'), async (req, res) => {
  if (guardDemoShop(req, res)) return;
  try {
    const { id } = req.params;

    if (Number(id) === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
    }

    const result = await pool.query(
      'DELETE FROM users WHERE id = $1 AND shop_id = $2 RETURNING id',
      [id, req.user.shop_id]
    );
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

// PUT /api/auth/shop (OWNER only - update shop details & refresh JWT)
router.put('/shop', authenticate, authorize('OWNER'), async (req, res) => {
  if (guardDemoShop(req, res)) return;
  try {
    const { shop_name, shop_phone = '', shop_address = '' } = req.body;
    if (!shop_name || !shop_name.trim()) {
      return res.status(400).json({ message: 'Shop name is required' });
    }

    const shopRes = await pool.query(
      `UPDATE shops
       SET name = $1, phone = $2, address = $3
       WHERE id = $4
       RETURNING id, name, phone, address`,
      [shop_name.trim(), shop_phone.trim(), shop_address.trim(), req.user.shop_id]
    );

    if (shopRes.rows.length === 0) {
      return res.status(404).json({ message: 'Shop not found' });
    }

    const shop = shopRes.rows[0];
    const payload = buildUserPayload({
      id: req.user.id,
      shop_id: shop.id,
      shop_name: shop.name,
      shop_phone: shop.phone,
      shop_address: shop.address,
      name: req.user.name,
      email: req.user.email,
      role: req.user.role,
    });

    const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '12h' });
    return res.json({ token, user: payload });
  } catch (error) {
    console.error('Update shop error:', error);
    return res.status(500).json({ message: 'Failed to update shop details' });
  }
});

// DELETE /api/auth/shop (OWNER only - permanently delete shop, owner, and all shop data)
router.delete('/shop', authenticate, authorize('OWNER'), async (req, res) => {
  if (guardDemoShop(req, res)) return;
  const { password } = req.body;
  if (!password) {
    return res.status(400).json({ message: 'Password confirmation is required to delete the shop' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const userRes = await client.query(
      'SELECT id, password_hash FROM users WHERE id = $1 AND shop_id = $2',
      [req.user.id, req.user.shop_id]
    );

    if (userRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Owner account not found' });
    }

    const isMatch = await bcrypt.compare(password, userRes.rows[0].password_hash);
    if (!isMatch) {
      await client.query('ROLLBACK');
      return res.status(401).json({ message: 'Incorrect password' });
    }

    const shopId = req.user.shop_id;

    // Delete in dependency order so ON DELETE RESTRICT foreign keys are respected cleanly
    await client.query(
      'DELETE FROM credit_ledger WHERE customer_id IN (SELECT id FROM customers WHERE shop_id = $1)',
      [shopId]
    );
    await client.query(
      'DELETE FROM sale_items WHERE sale_id IN (SELECT id FROM sales WHERE shop_id = $1)',
      [shopId]
    );
    await client.query('DELETE FROM sales WHERE shop_id = $1', [shopId]);
    await client.query('DELETE FROM products WHERE shop_id = $1', [shopId]);
    await client.query('DELETE FROM customers WHERE shop_id = $1', [shopId]);
    await client.query('DELETE FROM users WHERE shop_id = $1', [shopId]);
    await client.query('DELETE FROM shops WHERE id = $1', [shopId]);

    await client.query('COMMIT');
    return res.json({ message: 'Shop and all associated data deleted permanently' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Delete shop error:', error);
    return res.status(500).json({ message: 'Failed to delete shop' });
  } finally {
    client.release();
  }
});

module.exports = router;
