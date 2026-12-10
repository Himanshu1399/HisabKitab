const express = require('express');
const pool = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/analytics/dashboard (OWNER only - SQL-driven aggregations scoped to shop)
router.get('/dashboard', authenticate, authorize('OWNER'), async (req, res) => {
  const shopId = req.user.shop_id;

  try {
    const [kpiRes, dailyRes, debtorsRes, lowStockRes, deadStockRes] = await Promise.all([
      // 1. Summary KPIs: Today & 30-day revenue/profit + total outstanding credit
      pool.query(
        `
        SELECT
          COALESCE(SUM(CASE WHEN s.created_at::date = CURRENT_DATE THEN si.unit_price * si.quantity ELSE 0 END), 0)::NUMERIC(12, 2) AS today_revenue,
          COALESCE(SUM(CASE WHEN s.created_at::date = CURRENT_DATE THEN (si.unit_price - si.unit_cost) * si.quantity ELSE 0 END), 0)::NUMERIC(12, 2) AS today_profit,
          COALESCE(SUM(CASE WHEN s.created_at >= NOW() - INTERVAL '30 days' THEN si.unit_price * si.quantity ELSE 0 END), 0)::NUMERIC(12, 2) AS month_revenue,
          COALESCE(SUM(CASE WHEN s.created_at >= NOW() - INTERVAL '30 days' THEN (si.unit_price - si.unit_cost) * si.quantity ELSE 0 END), 0)::NUMERIC(12, 2) AS month_profit,
          (SELECT COALESCE(SUM(current_balance), 0)::NUMERIC(12, 2) FROM customers WHERE shop_id = $1) AS total_receivables
        FROM sales s
        JOIN sale_items si ON s.id = si.sale_id
        WHERE s.shop_id = $1
        `,
        [shopId]
      ),

      // 2. Daily Revenue & Net Profit for the last 14 days
      pool.query(
        `
        SELECT
          TO_CHAR(s.created_at::date, 'YYYY-MM-DD') AS date,
          SUM(si.unit_price * si.quantity)::NUMERIC(12, 2) AS revenue,
          SUM((si.unit_price - si.unit_cost) * si.quantity)::NUMERIC(12, 2) AS profit
        FROM sales s
        JOIN sale_items si ON s.id = si.sale_id
        WHERE s.shop_id = $1 AND s.created_at >= NOW() - INTERVAL '14 days'
        GROUP BY s.created_at::date
        ORDER BY s.created_at::date ASC
        `,
        [shopId]
      ),

      // 3. Top Debtors by current_balance, oldest debit age & latest unpaid bill
      pool.query(
        `
        SELECT
          c.id,
          c.name,
          c.phone,
          c.credit_limit,
          c.current_balance,
          COALESCE(
            EXTRACT(DAY FROM NOW() - MIN(CASE WHEN cl.type = 'DEBIT' THEN cl.created_at END))::INT,
            0
          ) AS oldest_debit_days,
          latest_bill.sale_id,
          latest_bill.total_amount,
          latest_bill.amount_paid,
          latest_bill.items_summary
        FROM customers c
        LEFT JOIN credit_ledger cl ON c.id = cl.customer_id
        LEFT JOIN LATERAL (
          SELECT
            s.id AS sale_id,
            s.total_amount,
            s.amount_paid,
            STRING_AGG(p.name || ' x' || si.quantity, ', ') AS items_summary
          FROM sales s
          JOIN sale_items si ON si.sale_id = s.id
          JOIN products p ON p.id = si.product_id
          WHERE s.customer_id = c.id AND s.shop_id = $1 AND s.total_amount > s.amount_paid
          GROUP BY s.id
          ORDER BY s.created_at DESC, s.id DESC
          LIMIT 1
        ) latest_bill ON TRUE
        WHERE c.shop_id = $1 AND c.current_balance > 0
        GROUP BY c.id, latest_bill.sale_id, latest_bill.total_amount, latest_bill.amount_paid, latest_bill.items_summary
        ORDER BY c.current_balance DESC
        LIMIT 10
        `,
        [shopId]
      ),

      // 4. Low-Stock Items
      pool.query(
        `
        SELECT id, sku, name, category, stock_qty, reorder_level
        FROM products
        WHERE shop_id = $1 AND stock_qty <= reorder_level
        ORDER BY stock_qty ASC, name ASC
        `,
        [shopId]
      ),

      // 5. 30-day Dead Stock (items in stock with 0 units sold in last 30 days)
      pool.query(
        `
        SELECT
          p.id,
          p.sku,
          p.name,
          p.category,
          p.stock_qty,
          (p.cost_price * p.stock_qty)::NUMERIC(12, 2) AS tied_up_capital
        FROM products p
        LEFT JOIN sale_items si ON p.id = si.product_id
        LEFT JOIN sales s ON si.sale_id = s.id AND s.created_at >= NOW() - INTERVAL '30 days'
        WHERE p.shop_id = $1 AND p.stock_qty > 0
        GROUP BY p.id
        HAVING COALESCE(SUM(CASE WHEN s.id IS NOT NULL THEN si.quantity ELSE 0 END), 0) = 0
        ORDER BY tied_up_capital DESC
        `,
        [shopId]
      ),
    ]);

    return res.json({
      kpis: kpiRes.rows[0],
      dailyTrend: dailyRes.rows,
      topDebtors: debtorsRes.rows,
      lowStock: lowStockRes.rows,
      deadStock: deadStockRes.rows,
    });
  } catch (error) {
    console.error('Analytics dashboard error:', error);
    return res.status(500).json({ message: 'Failed to load analytics dashboard' });
  }
});

module.exports = router;
