import { useEffect, useState } from 'react';
import { Minus, Plus, Printer, Receipt, Search, ShoppingCart, Trash2 } from 'lucide-react';
import api from '../api/client';
import BillReceiptModal from '../components/BillReceiptModal';
import CustomerPicker from '../components/CustomerPicker';

export default function PosPage() {
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [recentSales, setRecentSales] = useState([]);
  const [search, setSearch] = useState('');

  const [cart, setCart] = useState([]);
  const [customerId, setCustomerId] = useState('');
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [amountPaid, setAmountPaid] = useState('');

  const [message, setMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [receiptSaleId, setReceiptSaleId] = useState(null);

  async function loadData() {
    try {
      const [prodRes, custRes, salesRes] = await Promise.all([
        api.get('/products'),
        api.get('/customers'),
        api.get('/sales'),
      ]);
      setProducts(prodRes.data);
      setCustomers(custRes.data);
      setRecentSales(salesRes.data.slice(0, 8));
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to load POS data' });
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const totalAmount = cart.reduce(
    (sum, item) => sum + Number(item.selling_price) * item.quantity,
    0
  );

  // Sync default amountPaid when cart total or paymentMode changes
  useEffect(() => {
    if (paymentMode === 'CASH' || paymentMode === 'UPI') {
      setAmountPaid(totalAmount.toFixed(2));
    } else if (paymentMode === 'CREDIT') {
      setAmountPaid('0.00');
    }
  }, [totalAmount, paymentMode]);

  function addToCart(product) {
    if (product.stock_qty <= 0) return;
    setMessage(null);
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock_qty) return prev;
        return prev.map((i) => (i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  }

  function updateQty(id, delta) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== id) return item;
          const nextQty = item.quantity + delta;
          if (nextQty > item.stock_qty) return item;
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  }

  async function handleCheckout(e) {
    e.preventDefault();
    if (cart.length === 0) return;

    setSubmitting(true);
    setMessage(null);

    try {
      const res = await api.post('/sales', {
        customer_id: customerId ? Number(customerId) : null,
        items: cart.map((item) => ({ product_id: item.id, quantity: item.quantity })),
        payment_mode: paymentMode,
        amount_paid: Number(amountPaid || 0),
      });

      setCart([]);
      setCustomerId('');
      setPaymentMode('CASH');
      setReceiptSaleId(res.data.sale.id);
      setMessage({
        type: 'success',
        text: `Bill #${res.data.sale.id} completed! Total: ₹${res.data.sale.total_amount} (Unpaid/Udhaar: ₹${res.data.unpaid_amount})`,
      });
      await loadData();
    } catch (err) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Checkout failed',
      });
    } finally {
      setSubmitting(false);
    }
  }

  const filteredProducts = products.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Point of Sale (POS)</h2>
          <p className="text-xs text-slate-400">
            Atomic checkout with row-level stock locking &amp; credit limit validation
          </p>
        </div>
      </div>

      {message && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            message.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
          }`}
        >
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Product Catalog */}
        <div className="lg:col-span-2 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products by name or SKU..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900 pl-9 pr-4 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {filteredProducts.map((product) => {
              const outOfStock = product.stock_qty <= 0;
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product)}
                  className="text-left rounded-xl border border-slate-800 bg-slate-900/70 hover:border-emerald-500/50 disabled:opacity-45 p-4 transition cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-mono text-slate-400">{product.sku}</span>
                      <h3 className="font-semibold text-sm text-slate-100">{product.name}</h3>
                      <span className="text-xs text-slate-400">{product.category}</span>
                    </div>
                    <span className="text-base font-bold text-emerald-400">
                      ₹{product.selling_price}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span
                      className={
                        product.stock_qty <= product.reorder_level
                          ? 'text-amber-400 font-medium'
                          : 'text-slate-400'
                      }
                    >
                      Stock: {product.stock_qty}
                    </span>
                    <span className="text-emerald-400 font-medium">
                      {outOfStock ? 'Out of stock' : '+ Add to bill'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Current Bill / Cart */}
        <form
          onSubmit={handleCheckout}
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 flex flex-col justify-between h-fit space-y-4"
        >
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
              <ShoppingCart className="w-4 h-4 text-emerald-400" />
              <h3 className="font-semibold text-sm">Current Bill</h3>
            </div>

            {cart.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Click products on the left to add items.
              </p>
            ) : (
              <div className="divide-y divide-slate-800 my-2">
                {cart.map((item) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{item.name}</p>
                      <p className="text-[11px] text-slate-400">
                        ₹{item.selling_price} × {item.quantity} = ₹
                        {(Number(item.selling_price) * item.quantity).toFixed(2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-mono w-5 text-center">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -item.quantity)}
                        className="p-1 rounded text-rose-400 hover:bg-slate-800 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3 pt-3 border-t border-slate-800">
            <div className="flex justify-between text-base font-bold">
              <span>Total</span>
              <span className="text-emerald-400">₹{totalAmount.toFixed(2)}</span>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Payment Mode</label>
              <select
                value={paymentMode}
                onChange={(e) => setPaymentMode(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="CASH">CASH (Full Paid)</option>
                <option value="UPI">UPI (Full Paid)</option>
                <option value="CREDIT">CREDIT (Full Udhaar)</option>
                <option value="SPLIT">SPLIT (Partial Paid + Udhaar)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Amount Paid (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max={totalAmount}
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                disabled={paymentMode === 'CASH' || paymentMode === 'UPI' || paymentMode === 'CREDIT'}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm disabled:opacity-60"
              />
            </div>

            <CustomerPicker
              customers={customers}
              selectedId={customerId}
              onSelect={setCustomerId}
              onCustomerCreated={(created) => setCustomers((prev) => [created, ...prev])}
              isRequired={Number(amountPaid || 0) < totalAmount}
            />

            <button
              type="submit"
              disabled={cart.length === 0 || submitting}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
            >
              {submitting ? 'Processing...' : 'Complete Sale'}
            </button>
          </div>
        </form>
      </div>

      {/* Recent Sales */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex items-center gap-2 mb-3">
          <Receipt className="w-4 h-4 text-slate-400" />
          <h3 className="text-sm font-semibold">Recent Bills</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 pr-4">Bill #</th>
                <th className="py-2 pr-4">Customer</th>
                <th className="py-2 pr-4">Mode</th>
                <th className="py-2 pr-4">Total</th>
                <th className="py-2 pr-4">Paid</th>
                <th className="py-2 pr-4">Staff</th>
                <th className="py-2 text-right">Bill</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {recentSales.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 pr-4 font-mono">#{s.id}</td>
                  <td className="py-2 pr-4">{s.customer_name || 'Walk-in'}</td>
                  <td className="py-2 pr-4">{s.payment_mode}</td>
                  <td className="py-2 pr-4 font-medium">₹{s.total_amount}</td>
                  <td className="py-2 pr-4 text-emerald-400">₹{s.amount_paid}</td>
                  <td className="py-2 pr-4 text-slate-400">{s.staff_name}</td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => setReceiptSaleId(s.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200 cursor-pointer"
                    >
                      <Printer className="w-3 h-3" />
                      Print
                    </button>
                  </td>
                </tr>
              ))}
              {recentSales.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-4 text-center text-slate-500">
                    No bills recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <BillReceiptModal saleId={receiptSaleId} onClose={() => setReceiptSaleId(null)} />
    </div>
  );
}
