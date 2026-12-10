import { useEffect, useRef, useState } from 'react';
import { Search, UserPlus, X } from 'lucide-react';
import api from '../api/client';

export default function CustomerPicker({
  customers,
  selectedId,
  onSelect,
  onCustomerCreated,
  isRequired,
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [newCust, setNewCust] = useState({ name: '', phone: '', credit_limit: '5000' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedCustomer = customers.find((c) => String(c.id) === String(selectedId));

  const filtered = customers
    .filter(
      (c) =>
        c.name.toLowerCase().includes(query.toLowerCase()) ||
        String(c.phone).includes(query.trim())
    )
    .slice(0, 6);

  async function handleQuickCreate() {
    setError('');
    if (!newCust.name.trim() || !newCust.phone.trim()) {
      setError('Name and phone are required');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post('/customers', newCust);
      onCustomerCreated(res.data);
      onSelect(String(res.data.id));
      setNewCust({ name: '', phone: '', credit_limit: '5000' });
      setShowQuickAdd(false);
      setQuery('');
      setOpen(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add customer');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs text-slate-400">
          Customer {isRequired ? '(Required for Credit)' : '(Optional)'}
        </label>
        <button
          type="button"
          onClick={() => {
            setShowQuickAdd(!showQuickAdd);
            setError('');
          }}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400 hover:text-emerald-300 cursor-pointer"
        >
          <UserPlus className="w-3 h-3" />
          {showQuickAdd ? 'Cancel' : '+ New Customer'}
        </button>
      </div>

      {/* Inline Quick-Add Form */}
      {showQuickAdd && (
        <div className="rounded-xl border border-emerald-500/30 bg-slate-950/90 p-3 space-y-2">
          {error && <p className="text-[11px] text-rose-400">{error}</p>}
          <input
            type="text"
            placeholder="Customer / Shop Name"
            value={newCust.name}
            onChange={(e) => setNewCust({ ...newCust, name: e.target.value })}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Phone Number"
              value={newCust.phone}
              onChange={(e) => setNewCust({ ...newCust, phone: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs"
            />
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Credit Limit (₹)"
              value={newCust.credit_limit}
              onChange={(e) => setNewCust({ ...newCust, credit_limit: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs"
            />
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleQuickCreate}
            className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save & Select Customer'}
          </button>
        </div>
      )}

      {/* Selected Customer Badge or Search Input */}
      {selectedCustomer ? (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-emerald-300 truncate">{selectedCustomer.name}</p>
            <p className="text-[11px] text-slate-400">
              {selectedCustomer.phone} · Bal: ₹{selectedCustomer.current_balance} / Limit: ₹
              {selectedCustomer.credit_limit}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelect('');
              setQuery('');
            }}
            title="Clear customer"
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div ref={containerRef} className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder="Search customer by name or phone (or leave Walk-in)..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-8 py-2 text-xs focus:border-emerald-500 focus:outline-none"
          />
          {open && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              title="Close list"
              className="absolute right-2 top-2 p-0.5 text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {open && (
            <div className="absolute z-20 mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 shadow-xl max-h-48 overflow-y-auto">
              {filtered.length === 0 ? (
                <p className="px-3 py-2 text-xs text-slate-400">
                  No matching customer. Click &quot;+ New Customer&quot; above to add.
                </p>
              ) : (
                filtered.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelect(String(c.id));
                      setOpen(false);
                      setQuery('');
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-slate-800 border-b border-slate-800 last:border-0 cursor-pointer"
                  >
                    <p className="text-xs font-medium text-slate-100">{c.name}</p>
                    <p className="text-[11px] text-slate-400">
                      {c.phone} · Bal: ₹{c.current_balance} / Limit: ₹{c.credit_limit}
                    </p>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
