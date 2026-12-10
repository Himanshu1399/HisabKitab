import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, MessageCircle, Plus, Printer } from 'lucide-react';
import api from '../api/client';
import BillReceiptModal from '../components/BillReceiptModal';
import { useAuth } from '../context/AuthContext';
import { buildWhatsAppReminderUrl } from '../utils/whatsapp';

export default function LedgerPage() {
  const { user } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [latestBill, setLatestBill] = useState(null);

  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', credit_limit: '5000' });
  const [showAdd, setShowAdd] = useState(false);

  const [repayAmount, setRepayAmount] = useState('');
  const [repayNotes, setRepayNotes] = useState('');
  const [message, setMessage] = useState(null);
  const [receiptSaleId, setReceiptSaleId] = useState(null);

  async function loadCustomers() {
    const res = await api.get('/customers');
    setCustomers(res.data);
  }

  async function loadLedger(customerId) {
    const res = await api.get(`/customers/${customerId}/ledger`);
    setSelected(res.data.customer);
    setLedger(res.data.entries);
    setLatestBill(res.data.latestBill || null);
  }

  useEffect(() => {
    loadCustomers();
  }, []);

  async function handleAddCustomer(e) {
    e.preventDefault();
    setMessage(null);
    try {
      await api.post('/customers', newCustomer);
      setNewCustomer({ name: '', phone: '', credit_limit: '5000' });
      setShowAdd(false);
      await loadCustomers();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to add customer' });
    }
  }

  async function handleRepay(e) {
    e.preventDefault();
    if (!selected) return;
    setMessage(null);
    try {
      await api.post(`/customers/${selected.id}/repay`, {
        amount: Number(repayAmount),
        notes: repayNotes,
      });
      setRepayAmount('');
      setRepayNotes('');
      setMessage({ type: 'success', text: 'Repayment recorded in credit ledger!' });
      await Promise.all([loadCustomers(), loadLedger(selected.id)]);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Repayment failed' });
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Customer Credit Ledger (Udhaar)</h2>
          <p className="text-xs text-slate-400">
            Immutable audit trail for credit debits and repayments
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      {message && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            message.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
          }`}
        >
          {message.text}
        </div>
      )}

      {showAdd && (
        <form
          onSubmit={handleAddCustomer}
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
        >
          <input
            required
            placeholder="Customer / Shop Name"
            value={newCustomer.name}
            onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Phone Number"
            value={newCustomer.phone}
            onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            required
            type="number"
            min="0"
            step="0.01"
            placeholder="Credit Limit (₹)"
            value={newCustomer.credit_limit}
            onChange={(e) => setNewCustomer({ ...newCustomer, credit_limit: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            Save Customer
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Customer List */}
        <div className="space-y-2.5">
          {customers.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => loadLedger(c.id)}
              className={`w-full text-left rounded-xl border p-4 transition cursor-pointer ${
                selected?.id === c.id
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-slate-800 bg-slate-900/70 hover:border-slate-700'
              }`}
            >
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-semibold text-sm">{c.name}</h3>
                  <p className="text-xs text-slate-400">{c.phone}</p>
                </div>
                <span
                  className={`text-sm font-bold ${
                    Number(c.current_balance) > 0 ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                >
                  ₹{c.current_balance}
                </span>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">Limit: ₹{c.credit_limit}</p>
            </button>
          ))}
        </div>

        {/* Selected Customer Ledger & Repayment */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          {!selected ? (
            <p className="text-sm text-slate-500 py-12 text-center">
              Select a customer on the left to view their ledger and record repayments.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
                <div>
                  <h3 className="text-lg font-bold">{selected.name}</h3>
                  <p className="text-xs text-slate-400">
                    {selected.phone} · Credit Limit: ₹{selected.credit_limit}
                  </p>
                </div>
                <div className="text-right space-y-1.5">
                  <div>
                    <span className="text-xs text-slate-400 block">Outstanding Balance</span>
                    <span className="text-xl font-bold text-amber-400">
                      ₹{selected.current_balance}
                    </span>
                  </div>
                  {Number(selected.current_balance) > 0 && (
                    <a
                      href={buildWhatsAppReminderUrl(selected, latestBill, user?.shop_name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 hover:bg-emerald-600/30 px-3 py-1.5 text-xs font-medium text-emerald-300 transition"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Remind on WhatsApp
                    </a>
                  )}
                </div>
              </div>

              {Number(selected.current_balance) > 0 && (
                <form onSubmit={handleRepay} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={selected.current_balance}
                    placeholder="Repayment Amount (₹)"
                    value={repayAmount}
                    onChange={(e) => setRepayAmount(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm sm:w-48"
                  />
                  <input
                    placeholder="Notes (e.g. Cash / UPI ref)"
                    value={repayNotes}
                    onChange={(e) => setRepayNotes(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                  >
                    Record Payment
                  </button>
                </form>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Audit Trail
                </h4>
                {ledger.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No credit transactions yet.</p>
                ) : (
                  <div className="divide-y divide-slate-800">
                    {ledger.map((entry) => {
                      const isPayment = entry.type === 'PAYMENT';
                      return (
                        <div key={entry.id} className="py-2.5 flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`p-1.5 rounded-lg ${
                                isPayment
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : 'bg-amber-500/15 text-amber-400'
                              }`}
                            >
                              {isPayment ? (
                                <ArrowDownLeft className="w-3.5 h-3.5" />
                              ) : (
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              )}
                            </span>
                            <div>
                              <p className="font-medium">
                                {entry.type} {entry.notes ? `— ${entry.notes}` : ''}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {new Date(entry.created_at).toLocaleString()}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            {entry.sale_id && (
                              <button
                                type="button"
                                onClick={() => setReceiptSaleId(entry.sale_id)}
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] text-slate-200 cursor-pointer"
                              >
                                <Printer className="w-3 h-3" />
                                Bill #{entry.sale_id}
                              </button>
                            )}
                            <div className="text-right">
                              <p
                                className={`font-bold ${
                                  isPayment ? 'text-emerald-400' : 'text-amber-400'
                                }`}
                              >
                                {isPayment ? '-' : '+'}₹{entry.amount}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                Bal: ₹{entry.balance_after}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <BillReceiptModal saleId={receiptSaleId} onClose={() => setReceiptSaleId(null)} />
    </div>
  );
}
