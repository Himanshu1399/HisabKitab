const express = require('express');
const pool = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/products (STAFF cannot see cost_price)
router.get('/', authenticate, async (req, res) => {
  try {
    const isOwner = req.user.role === 'OWNER';
    const columns = isOwner
      ? 'id, sku, name, category, cost_price, selling_price, stock_qty, reorder_level, created_at'
      : 'id, sku, name, category, selling_price, stock_qty, reorder_level, created_at';

    const result = await pool.query(
      `SELECT ${columns} FROM products WHERE shop_id = $1 ORDER BY id ASC`,
      [req.user.shop_id]
    );
    return res.json(result.rows);
  } catch (error) {
    console.error('Get products error:', error);
    return res.status(500).json({ message: 'Failed to load products' });
  }
});

// POST /api/products (OWNER only)
router.post('/', authenticate, authorize('OWNER'), async (req, res) => {
  try {
    const { sku, name, category, cost_price, selling_price, stock_qty, reorder_level = 5 } = req.body;

    if (!sku || !name || !category || cost_price === undefined || selling_price === undefined || stock_qty === undefined) {
      return res.status(400).json({ message: 'All product fields are required' });
    }

    if (Number(cost_price) < 0 || Number(selling_price) < 0 || Number(stock_qty) < 0 || Number(reorder_level) < 0) {
      return res.status(400).json({ message: 'Prices and quantities cannot be negative' });
    }

    const result = await pool.query(
      `INSERT INTO products (shop_id, sku, name, category, cost_price, selling_price, stock_qty, reorder_level)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        req.user.shop_id,
        sku.trim().toUpperCase(),
        name.trim(),
        category.trim(),
        Number(cost_price).toFixed(2),
        Number(selling_price).toFixed(2),
        parseInt(stock_qty, 10),
        parseInt(reorder_level, 10),
      ]
    );

    return res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'A product with this SKU already exists' });
    }
    console.error('Create product error:', error);
    return res.status(500).json({ message: 'Failed to create product' });
  }
});

// PUT /api/products/:id (OWNER only)
router.put('/:id', authenticate, authorize('OWNER'), async (req, res) => {
  try {
    const { id } = req.params;
    const { sku, name, category, cost_price, selling_price, stock_qty, reorder_level } = req.body;

    if (!sku || !name || !category || cost_price === undefined || selling_price === undefined || stock_qty === undefined || reorder_level === undefined) {
      return res.status(400).json({ message: 'All product fields are required' });
    }

    if (Number(cost_price) < 0 || Number(selling_price) < 0 || Number(stock_qty) < 0 || Number(reorder_level) < 0) {
      return res.status(400).json({ message: 'Prices and quantities cannot be negative' });
    }

    const result = await pool.query(
      `UPDATE products
       SET sku = $1,
           name = $2,
           category = $3,
           cost_price = $4,
           selling_price = $5,
           stock_qty = $6,
           reorder_level = $7
       WHERE id = $8 AND shop_id = $9
       RETURNING *`,
      [
        sku.trim().toUpperCase(),
        name.trim(),
        category.trim(),
        Number(cost_price).toFixed(2),
        Number(selling_price).toFixed(2),
        parseInt(stock_qty, 10),
        parseInt(reorder_level, 10),
        id,
        req.user.shop_id,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'A product with this SKU already exists' });
    }
    console.error('Update product error:', error);
    return res.status(500).json({ message: 'Failed to update product' });
  }
});

// DELETE /api/products/:id (OWNER only)
router.delete('/:id', authenticate, authorize('OWNER'), async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'DELETE FROM products WHERE id = $1 AND shop_id = $2 RETURNING id',
      [id, req.user.shop_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Product not found' });
    }

    return res.json({ message: 'Product deleted successfully' });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        message: 'Cannot delete a product that has past sales history',
      });
    }
    console.error('Delete product error:', error);
    return res.status(500).json({ message: 'Failed to delete product' });
  }
});

module.exports = router;
