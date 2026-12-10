import { useEffect, useState } from 'react';
import { Download, Printer, Share2, X } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { generateBillPngBlob } from '../utils/billImage';

export default function BillReceiptModal({ saleId, onClose }) {
  const { user } = useAuth();
  const [bill, setBill] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!saleId) return;
    setBill(null);
    setError('');

    api
      .get(`/sales/${saleId}`)
      .then((res) => setBill(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load bill'));
  }, [saleId]);

  if (!saleId) return null;

  const balanceDue = bill
    ? (Number(bill.total_amount) - Number(bill.amount_paid)).toFixed(2)
    : '0.00';

  async function handleDownloadPng() {
    if (!bill) return;
    const blob = await generateBillPngBlob(bill, user);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HisabKitab-Bill-${bill.id}.png`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleShareImage() {
    if (!bill) return;
    const blob = await generateBillPngBlob(bill, user);
    const file = new File([blob], `HisabKitab-Bill-${bill.id}.png`, { type: 'image/png' });

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: `HisabKitab Bill #${bill.id}`,
        text: `Bill #${bill.id} — Total ₹${bill.total_amount}, Paid ₹${bill.amount_paid}`,
        files: [file],
      });
    } else {
      await handleDownloadPng();
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        id="printable-bill"
        className="w-full max-w-lg rounded-2xl bg-white text-slate-900 shadow-2xl overflow-hidden"
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print flex items-center justify-between px-5 py-3 bg-slate-100 border-b border-slate-200">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Invoice / Bill Preview
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!bill}
              onClick={handleDownloadPng}
              className="flex items-center gap-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              PNG
            </button>
            <button
              type="button"
              disabled={!bill}
              onClick={handleShareImage}
              className="flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>
            <button
              type="button"
              disabled={!bill}
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Receipt Body */}
        <div className="p-6 space-y-5">
          {error && <p className="text-sm text-rose-600">{error}</p>}
          {!bill && !error && <p className="text-sm text-slate-500">Loading bill...</p>}

          {bill && (
            <>
              <div className="flex justify-between items-start border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900">
                    {user?.shop_name || 'HisabKitab'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {user?.shop_address || 'Retail & Wholesale Cash Memo'}
                  </p>
                  {user?.shop_phone && (
                    <p className="text-[11px] text-slate-500">Ph: {user.shop_phone}</p>
                  )}
                </div>
                <div className="text-right text-xs">
                  <p className="font-bold text-slate-900 text-sm">Bill #{bill.id}</p>
                  <p className="text-slate-500">
                    {new Date(bill.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 rounded-lg p-3 border border-slate-200">
                <div>
                  <span className="text-slate-500 block">Billed To</span>
                  <span className="font-semibold text-slate-900">
                    {bill.customer_name || 'Walk-in Customer'}
                  </span>
                  {bill.customer_phone && (
                    <span className="block text-slate-500">{bill.customer_phone}</span>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block">Payment Mode</span>
                  <span className="font-semibold text-slate-900">{bill.payment_mode}</span>
                  <span className="block text-slate-500">Staff: {bill.staff_name}</span>
                </div>
              </div>

              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600">
                    <th className="py-2">Item</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Rate</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {bill.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2">
                        <p className="font-medium text-slate-900">{item.product_name}</p>
                        <p className="text-[10px] font-mono text-slate-500">{item.sku}</p>
                      </td>
                      <td className="py-2 text-right">{item.quantity}</td>
                      <td className="py-2 text-right">₹{item.unit_price}</td>
                      <td className="py-2 text-right font-semibold">₹{item.line_total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border-t border-slate-300 pt-3 space-y-1.5 text-xs">
                <div className="flex justify-between font-bold text-sm text-slate-900">
                  <span>Grand Total</span>
                  <span>₹{bill.total_amount}</span>
                </div>
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Amount Paid</span>
                  <span>₹{bill.amount_paid}</span>
                </div>
                {Number(balanceDue) > 0 && (
                  <div className="flex justify-between text-amber-700 font-semibold">
                    <span>Udhaar / Balance Added</span>
                    <span>₹{balanceDue}</span>
                  </div>
                )}
              </div>

              <p className="text-center text-[11px] text-slate-400 pt-2 border-t border-slate-200">
                Thank you for your business!
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
