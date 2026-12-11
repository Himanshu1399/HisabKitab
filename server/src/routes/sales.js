const express = require('express');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const VALID_MODES = ['CASH', 'UPI', 'CREDIT', 'SPLIT'];



// GET /api/sales - Recent 50 sales
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.id,
              s.customer_id,
              c.name AS customer_name,
              s.staff_id,
              u.name AS staff_name,
              s.total_amount,
              s.amount_paid,
              s.payment_mode,
              s.created_at
       FROM sales s
       LEFT JOIN customers c ON s.customer_id = c.id
       JOIN users u ON s.staff_id = u.id
       WHERE s.shop_id = $1
       ORDER BY s.created_at DESC, s.id DESC
       LIMIT 50`,
      [req.user.shop_id]
    );
    return res.json(result.rows);
  } catch (error) {
    console.error('Get sales error:', error);
    return res.status(500).json({ message: 'Failed to load sales history' });
  }
});

// GET /api/sales/:id - Single bill with itemized products (for receipt/print view)
router.get('/:id', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const saleRes = await pool.query(
      `SELECT s.id,
              s.customer_id,
              c.name AS customer_name,
              c.phone AS customer_phone,
              s.staff_id,
              u.name AS staff_name,
              s.total_amount,
              s.amount_paid,
              s.payment_mode,
              s.created_at
       FROM sales s
       LEFT JOIN customers c ON s.customer_id = c.id
       JOIN users u ON s.staff_id = u.id
       WHERE s.id = $1 AND s.shop_id = $2`,
      [id, req.user.shop_id]
    );

    if (saleRes.rows.length === 0) {
      return res.status(404).json({ message: 'Bill not found' });
    }

    const itemsRes = await pool.query(
      `SELECT si.id,
              si.product_id,
              p.sku,
              p.name AS product_name,
              si.quantity,
              si.unit_price,
              (si.quantity * si.unit_price)::NUMERIC(12, 2) AS line_total
       FROM sale_items si
       JOIN products p ON si.product_id = p.id
       WHERE si.sale_id = $1
       ORDER BY si.id ASC`,
      [id]
    );

    return res.json({
      ...saleRes.rows[0],
      items: itemsRes.rows,
    });
  } catch (error) {
    console.error('Get sale details error:', error);
    return res.status(500).json({ message: 'Failed to load bill details' });
  }
});

// POST /api/sales - Atomic ACID POS Checkout
router.post('/', authenticate, async (req, res) => {
  const { customer_id = null, items, payment_mode, amount_paid } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'Cart cannot be empty' });
  }

  if (!VALID_MODES.includes(payment_mode)) {
    return res.status(400).json({ message: 'Invalid payment mode' });
  }

  const paidPaise = Math.round(Number(amount_paid ?? 0) * 100);
  if (!Number.isFinite(paidPaise) || paidPaise < 0) {
    return res.status(400).json({ message: 'Amount paid cannot be negative' });
  }

  // Merge duplicate product rows in the cart and sort by ID to prevent deadlocks
  const mergedMap = new Map();
  for (const item of items) {
    const productId = parseInt(item.product_id, 10);
    const qty = parseInt(item.quantity, 10);
    if (!Number.isInteger(productId) || !Number.isInteger(qty) || qty <= 0) {
      return res.status(400).json({ message: 'Each item must have a valid product_id and positive quantity' });
    }
    mergedMap.set(productId, (mergedMap.get(productId) || 0) + qty);
  }

  const sortedItems = Array.from(mergedMap.entries())
    .map(([product_id, quantity]) => ({ product_id, quantity }))
    .sort((a, b) => a.product_id - b.product_id);

  if (customer_id !== null && !Number.isInteger(Number(customer_id))) {
    return res.status(400).json({ message: 'Invalid customer_id' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    // Tenant isolation: any supplied customer must belong to the caller's shop
    if (customer_id) {
      const ownCustomer = await client.query(
        'SELECT 1 FROM customers WHERE id = $1 AND shop_id = $2',
        [customer_id, req.user.shop_id]
      );
      if (ownCustomer.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Selected customer not found' });
      }
    }
    let totalPaise = 0;
    const lockedItems = [];

    // 1. Lock each product row (FOR UPDATE) and verify stock
    for (const item of sortedItems) {
      const prodRes = await client.query(
        'SELECT id, name, cost_price, selling_price, stock_qty FROM products WHERE id = $1 AND shop_id = $2 FOR UPDATE',
        [item.product_id, req.user.shop_id]
      );

      if (prodRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: `Product ID ${item.product_id} not found` });
      }

      const product = prodRes.rows[0];
      if (product.stock_qty < item.quantity) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          message: `Insufficient stock for "${product.name}": available ${product.stock_qty}, requested ${item.quantity}`,
        });
      }

      const unitPricePaise = Math.round(Number(product.selling_price) * 100);
      totalPaise += unitPricePaise * item.quantity;

      lockedItems.push({
        product_id: product.id,
        quantity: item.quantity,
        unit_price: product.selling_price,
        unit_cost: product.cost_price,
      });
    }

    // Payment-mode consistency: the server is the source of truth, not the client
    const rupees = (p) => (p / 100).toFixed(2);

    if (paidPaise > totalPaise) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: `Amount paid (₹${rupees(paidPaise)}) cannot exceed total bill (₹${rupees(totalPaise)})`,
      });
    }

    if ((payment_mode === 'CASH' || payment_mode === 'UPI') && paidPaise !== totalPaise) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: `${payment_mode} bills must be paid in full (₹${rupees(totalPaise)}). Use SPLIT or CREDIT for udhaar.`,
      });
    }

    if (payment_mode === 'CREDIT' && paidPaise !== 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: 'CREDIT bills cannot have an amount paid. Use SPLIT for partial payments.',
      });
    }

    if (payment_mode === 'SPLIT' && (paidPaise <= 0 || paidPaise >= totalPaise)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: 'SPLIT bills need a partial payment greater than 0 and less than the total.',
      });
    }

    const unpaidPaise = totalPaise - paidPaise;
    let updatedBalanceStr = null;

    // 2. If there is unpaid credit (udhaar), lock customer and verify credit limit
    if (unpaidPaise > 0) {
      if (!customer_id) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          message: 'Please select a customer for credit or partial-payment bills',
        });
      }

      const custRes = await client.query(
        'SELECT id, name, credit_limit, current_balance FROM customers WHERE id = $1 AND shop_id = $2 FOR UPDATE',
        [customer_id, req.user.shop_id]
      );

      if (custRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({ message: 'Selected customer not found' });
      }

      const customer = custRes.rows[0];
      const currentBalPaise = Math.round(Number(customer.current_balance) * 100);
      const limitPaise = Math.round(Number(customer.credit_limit) * 100);

      if (currentBalPaise + unpaidPaise > limitPaise) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          message: `Credit limit exceeded for "${customer.name}". Available credit: ₹${((limitPaise - currentBalPaise) / 100).toFixed(2)}`,
        });
      }

      updatedBalanceStr = ((currentBalPaise + unpaidPaise) / 100).toFixed(2);
    }

    const totalStr = (totalPaise / 100).toFixed(2);
    const paidStr = (paidPaise / 100).toFixed(2);

    // 3. Insert sales header
    const saleRes = await client.query(
      `INSERT INTO sales (shop_id, customer_id, staff_id, total_amount, amount_paid, payment_mode)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [req.user.shop_id, customer_id || null, req.user.id, totalStr, paidStr, payment_mode]
    );
    const sale = saleRes.rows[0];

    // 4. Deduct inventory and snapshot sale_items (unit_price & unit_cost)
    for (const item of lockedItems) {
      await client.query(
        'UPDATE products SET stock_qty = stock_qty - $1 WHERE id = $2',
        [item.quantity, item.product_id]
      );

      await client.query(
        `INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, unit_cost)
         VALUES ($1, $2, $3, $4, $5)`,
        [sale.id, item.product_id, item.quantity, item.unit_price, item.unit_cost]
      );
    }

    // 5. Update customer balance and append DEBIT entry to immutable credit_ledger
    if (unpaidPaise > 0) {
      const unpaidStr = (unpaidPaise / 100).toFixed(2);

      await client.query(
        'UPDATE customers SET current_balance = $1 WHERE id = $2',
        [updatedBalanceStr, customer_id]
      );

      await client.query(
        `INSERT INTO credit_ledger (customer_id, sale_id, type, amount, balance_after, notes)
         VALUES ($1, $2, 'DEBIT', $3, $4, $5)`,
        [customer_id, sale.id, unpaidStr, updatedBalanceStr, `POS Bill #${sale.id} (${payment_mode})`]
      );
    }

    await client.query('COMMIT');

    return res.status(201).json({
      sale,
      items: lockedItems,
      unpaid_amount: (unpaidPaise / 100).toFixed(2),
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('POS checkout error:', error);
    return res.status(500).json({ message: 'Checkout failed, transaction rolled back' });
  } finally {
    client.release();
  }
});

module.exports = router;
