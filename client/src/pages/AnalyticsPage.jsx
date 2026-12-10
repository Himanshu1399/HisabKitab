import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArchiveX, IndianRupee, MessageCircle, TrendingUp } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { buildWhatsAppReminderUrl } from '../utils/whatsapp';

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/analytics/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load analytics'));
  }, []);

  if (error) {
    return (
      <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-300">
        {error}
      </div>
    );
  }

  if (!data) {
    return <p className="text-sm text-slate-400">Loading SQL analytics...</p>;
  }

  const { kpis, dailyTrend, topDebtors, lowStock, deadStock } = data;

  const chartData = dailyTrend.map((d) => ({
    date: d.date,
    revenue: Number(d.revenue),
    profit: Number(d.profit),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Owner Profit &amp; Risk Analytics</h2>
        <p className="text-xs text-slate-400">
          Computed directly in PostgreSQL using JOIN, GROUP BY, and cost-snapshot aggregations
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="Today's Revenue"
          value={`₹${kpis.today_revenue}`}
          icon={IndianRupee}
          color="text-sky-400"
        />
        <KpiCard
          title="Today's Net Profit"
          value={`₹${kpis.today_profit}`}
          icon={TrendingUp}
          color="text-emerald-400"
        />
        <KpiCard
          title="30-Day Net Profit"
          value={`₹${kpis.month_profit}`}
          sub={`Revenue: ₹${kpis.month_revenue}`}
          icon={TrendingUp}
          color="text-emerald-400"
        />
        <KpiCard
          title="Total Udhaar (Receivables)"
          value={`₹${kpis.total_receivables}`}
          icon={AlertTriangle}
          color="text-amber-400"
        />
      </div>

      {/* Revenue vs Profit Chart */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <h3 className="text-sm font-semibold mb-4">Daily Revenue vs Net Profit (Last 14 Days)</h3>
        {chartData.length === 0 ? (
          <p className="text-xs text-slate-500 py-10 text-center">
            Complete a sale in POS Billing to see daily revenue &amp; profit trends.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="revenue" name="Revenue (₹)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" name="Net Profit (₹)" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Bottom 3 Tables: Top Debtors, Low Stock, Dead Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <h3 className="text-sm font-semibold mb-3 text-amber-300">Top Debtors</h3>
          {topDebtors.length === 0 ? (
            <p className="text-xs text-slate-500">No pending customer balances.</p>
          ) : (
            <ul className="divide-y divide-slate-800 text-xs">
              {topDebtors.map((d) => (
                <li key={d.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{d.name}</p>
                    <p className="text-[11px] text-slate-400">
                      Oldest debit: {d.oldest_debit_days}d ago
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-amber-400">₹{d.current_balance}</span>
                    <a
                      href={buildWhatsAppReminderUrl(d, d.sale_id ? d : null, user?.shop_name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Send WhatsApp reminder with bill"
                      className="p-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <h3 className="text-sm font-semibold mb-3 text-rose-300">Low-Stock Alerts</h3>
          {lowStock.length === 0 ? (
            <p className="text-xs text-slate-500">All items above reorder level.</p>
          ) : (
            <ul className="divide-y divide-slate-800 text-xs">
              {lowStock.map((item) => (
                <li key={item.id} className="py-2 flex justify-between">
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-[11px] text-slate-400">
                      Reorder at: {item.reorder_level}
                    </p>
                  </div>
                  <span className="font-bold text-rose-400">{item.stock_qty} left</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <div className="flex items-center gap-1.5 mb-3">
            <ArchiveX className="w-4 h-4 text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-200">30-Day Dead Stock</h3>
          </div>
          {deadStock.length === 0 ? (
            <p className="text-xs text-slate-500">No dead stock detected.</p>
          ) : (
            <ul className="divide-y divide-slate-800 text-xs">
              {deadStock.map((item) => (
                <li key={item.id} className="py-2 flex justify-between">
                  <div>
                    <p className="font-medium">{item.name}</p>
                    <p className="text-[11px] text-slate-400">{item.stock_qty} units unsold</p>
                  </div>
                  <span className="font-semibold text-slate-300">₹{item.tied_up_capital}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function KpiCard({ title, value, sub, icon: Icon, color }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-400">{title}</span>
        <Icon className={`w-4 h-4 ${color}`} />
      </div>
      <p className={`mt-2 text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="mt-1 text-[11px] text-slate-400">{sub}</p>}
    </div>
  );
}
