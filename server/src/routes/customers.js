const express = require('express');
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// GET /api/customers
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, phone, credit_limit, current_balance, created_at FROM customers WHERE shop_id = $1 ORDER BY current_balance DESC, name ASC',
      [req.user.shop_id]
    );
    return res.json(result.rows);
  } catch (error) {
    console.error('Get customers error:', error);
    return res.status(500).json({ message: 'Failed to load customers' });
  }
});

// POST /api/customers
router.post('/', authenticate, async (req, res) => {
  try {
    const { name, phone, credit_limit = 0 } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ message: 'Customer name and phone are required' });
    }

    if (Number(credit_limit) < 0) {
      return res.status(400).json({ message: 'Credit limit cannot be negative' });
    }

    const result = await pool.query(
      `INSERT INTO customers (shop_id, name, phone, credit_limit)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [req.user.shop_id, name.trim(), phone.trim(), Number(credit_limit).toFixed(2)]
    );

    return res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ message: 'A customer with this phone number already exists' });
    }
    console.error('Create customer error:', error);
    return res.status(500).json({ message: 'Failed to create customer' });
  }
});

// GET /api/customers/:id/ledger
router.get('/:id/ledger', authenticate, async (req, res) => {
  try {
    const { id } = req.params;

    const customerResult = await pool.query(
      'SELECT id, name, phone, credit_limit, current_balance FROM customers WHERE id = $1 AND shop_id = $2',
      [id, req.user.shop_id]
    );

    if (customerResult.rows.length === 0) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const [ledgerResult, latestBillResult] = await Promise.all([
      pool.query(
        `SELECT id, customer_id, sale_id, type, amount, balance_after, notes, created_at
         FROM credit_ledger
         WHERE customer_id = $1
         ORDER BY created_at DESC, id DESC`,
        [id]
      ),
      pool.query(
        `SELECT s.id AS sale_id,
                s.total_amount,
                s.amount_paid,
                s.created_at AS sale_date,
                STRING_AGG(p.name || ' x' || si.quantity, ', ') AS items_summary
         FROM sales s
         JOIN sale_items si ON si.sale_id = s.id
         JOIN products p ON p.id = si.product_id
         WHERE s.customer_id = $1 AND s.total_amount > s.amount_paid
         GROUP BY s.id
         ORDER BY s.created_at DESC, s.id DESC
         LIMIT 1`,
        [id]
      ),
    ]);

    return res.json({
      customer: customerResult.rows[0],
      entries: ledgerResult.rows,
      latestBill: latestBillResult.rows[0] || null,
    });
  } catch (error) {
    console.error('Get ledger error:', error);
    return res.status(500).json({ message: 'Failed to load credit ledger' });
  }
});

// POST /api/customers/:id/repay (Atomic credit repayment inside SQL transaction)
router.post('/:id/repay', authenticate, async (req, res) => {
  const { id } = req.params;
  const { amount, notes } = req.body;

  const paymentPaise = Math.round(Number(amount) * 100);
  if (!Number.isFinite(paymentPaise) || paymentPaise <= 0) {
    return res.status(400).json({ message: 'Repayment amount must be greater than 0' });
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Lock the customer row (scoped to shop) so concurrent repayments cannot double-deduct
    const customerRes = await client.query(
      'SELECT id, name, current_balance FROM customers WHERE id = $1 AND shop_id = $2 FOR UPDATE',
      [id, req.user.shop_id]
    );

    if (customerRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Customer not found' });
    }

    const customer = customerRes.rows[0];
    const currentBalancePaise = Math.round(Number(customer.current_balance) * 100);

    if (paymentPaise > currentBalancePaise) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        message: `Repayment (₹${(paymentPaise / 100).toFixed(2)}) exceeds outstanding balance (₹${customer.current_balance})`,
      });
    }

    const newBalance = ((currentBalancePaise - paymentPaise) / 100).toFixed(2);
    const paymentStr = (paymentPaise / 100).toFixed(2);

    await client.query(
      'UPDATE customers SET current_balance = $1 WHERE id = $2',
      [newBalance, id]
    );

    const ledgerRes = await client.query(
      `INSERT INTO credit_ledger (customer_id, sale_id, type, amount, balance_after, notes)
       VALUES ($1, NULL, 'PAYMENT', $2, $3, $4)
       RETURNING *`,
      [id, paymentStr, newBalance, notes?.trim() || `Repayment recorded by ${req.user.name}`]
    );

    await client.query('COMMIT');

    return res.status(201).json({
      customer_id: Number(id),
      new_balance: newBalance,
      ledger_entry: ledgerRes.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Repayment transaction error:', error);
    return res.status(500).json({ message: 'Failed to record repayment' });
  } finally {
    client.release();
  }
});

module.exports = router;
