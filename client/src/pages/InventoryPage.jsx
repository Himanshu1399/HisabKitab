import { useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

const EMPTY_FORM = {
  sku: '',
  name: '',
  category: '',
  cost_price: '',
  selling_price: '',
  stock_qty: '',
  reorder_level: '5',
};

export default function InventoryPage() {
  const { user } = useAuth();
  const isOwner = user?.role === 'OWNER';

  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');

  async function loadProducts() {
    try {
      const res = await api.get('/products');
      setProducts(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load inventory');
    }
  }

  useEffect(() => {
    loadProducts();
  }, []);

  function startEdit(product) {
    setEditingId(product.id);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      cost_price: product.cost_price,
      selling_price: product.selling_price,
      stock_qty: String(product.stock_qty),
      reorder_level: String(product.reorder_level),
    });
    setShowForm(true);
    setError('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await api.put(`/products/${editingId}`, form);
      } else {
        await api.post('/products', form);
      }
      setForm(EMPTY_FORM);
      setEditingId(null);
      setShowForm(false);
      await loadProducts();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save product');
    }
  }

  async function handleDelete(id) {
    setError('');
    try {
      await api.delete(`/products/${id}`);
      await loadProducts();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete product');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Inventory</h2>
          <p className="text-xs text-slate-400">
            {isOwner
              ? 'Manage SKUs, cost prices, margins, and stock levels'
              : 'Read-only stock view (cost prices hidden for Staff)'}
          </p>
        </div>

        {isOwner && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(EMPTY_FORM);
              setShowForm(!showForm);
            }}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Close Form' : 'Add Product'}
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-300">
          {error}
        </div>
      )}

      {isOwner && showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-4"
        >
          <h3 className="text-sm font-semibold text-slate-200">
            {editingId ? `Editing: ${form.name || form.sku}` : 'Add New Product'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">SKU</label>
              <input
                required
                placeholder="e.g. SKU-1007"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Product Name</label>
              <input
                required
                placeholder="Product Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Category</label>
              <input
                required
                placeholder="e.g. Grains"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Cost Price (₹)</label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={form.cost_price}
                onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Selling Price (₹)</label>
              <input
                required
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Stock Quantity</label>
              <input
                required
                type="number"
                min="0"
                placeholder="0"
                value={form.stock_qty}
                onChange={(e) => setForm({ ...form, stock_qty: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Reorder Alert Level</label>
              <input
                required
                type="number"
                min="0"
                placeholder="5"
                value={form.reorder_level}
                onChange={(e) => setForm({ ...form, reorder_level: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex items-end gap-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                {editingId ? 'Update Product' : 'Save Product'}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                    setShowForm(false);
                  }}
                  className="rounded-lg border border-slate-700 hover:bg-slate-800 px-3 py-2 text-sm text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-3.5">SKU</th>
              <th className="p-3.5">Name</th>
              <th className="p-3.5">Category</th>
              {isOwner && <th className="p-3.5">Cost Price</th>}
              <th className="p-3.5">Selling Price</th>
              <th className="p-3.5">Stock</th>
              {isOwner && <th className="p-3.5 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {products.map((p) => {
              const isLow = p.stock_qty <= p.reorder_level;
              return (
                <tr key={p.id} className="hover:bg-slate-800/30">
                  <td className="p-3.5 font-mono text-slate-300">{p.sku}</td>
                  <td className="p-3.5 font-medium">{p.name}</td>
                  <td className="p-3.5 text-slate-400">{p.category}</td>
                  {isOwner && <td className="p-3.5 text-slate-300">₹{p.cost_price}</td>}
                  <td className="p-3.5 font-semibold text-emerald-400">₹{p.selling_price}</td>
                  <td className="p-3.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                        isLow
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {p.stock_qty} {isLow ? '(Low)' : ''}
                    </span>
                  </td>
                  {isOwner && (
                    <td className="p-3.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => startEdit(p)}
                        className="p-1.5 rounded hover:bg-slate-800 text-sky-400 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id)}
                        className="p-1.5 rounded hover:bg-slate-800 text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
