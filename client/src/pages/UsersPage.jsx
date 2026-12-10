import { useEffect, useState } from 'react';
import { AlertTriangle, Pencil, Store, Trash2, UserCheck, UserPlus, UserX } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

const EMPTY_FORM = { name: '', email: '', password: '', role: 'STAFF' };

export default function UsersPage() {
  const { user: currentUser, updateSession, logout } = useAuth();
  const isDemoShop = currentUser?.shop_id === 1;
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState(null);

  const [shopForm, setShopForm] = useState({
    shop_name: currentUser?.shop_name || '',
    shop_phone: currentUser?.shop_phone || '',
    shop_address: currentUser?.shop_address || '',
  });
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingShop, setDeletingShop] = useState(false);

  async function loadUsers() {
    try {
      const res = await api.get('/auth/users');
      setUsers(res.data);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to load users' });
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  function startEdit(u) {
    setEditingId(u.id);
    setForm({ name: u.name, email: u.email, password: '', role: u.role });
    setMessage(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage(null);
    try {
      if (editingId) {
        await api.put(`/auth/users/${editingId}`, form);
        setMessage({ type: 'success', text: 'User updated successfully!' });
      } else {
        await api.post('/auth/register', form);
        setMessage({ type: 'success', text: 'User created successfully!' });
      }
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadUsers();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to save user' });
    }
  }

  async function handleToggleStatus(u) {
    setMessage(null);
    try {
      await api.patch(`/auth/users/${u.id}/status`, { is_active: !u.is_active });
      setMessage({
        type: 'success',
        text: `${u.name} ${u.is_active ? 'deactivated' : 'reactivated'}.`,
      });
      await loadUsers();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to update status' });
    }
  }

  async function handleDelete(id) {
    setMessage(null);
    try {
      await api.delete(`/auth/users/${id}`);
      if (editingId === id) cancelEdit();
      setMessage({ type: 'success', text: 'User deleted successfully!' });
      await loadUsers();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to delete user' });
    }
  }

  async function handleSaveShop(e) {
    e.preventDefault();
    setMessage(null);
    try {
      const res = await api.put('/auth/shop', shopForm);
      updateSession(res.data.token, res.data.user);
      setMessage({ type: 'success', text: 'Shop details updated!' });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to update shop' });
    }
  }

  async function handleDeleteShop(e) {
    e.preventDefault();
    setMessage(null);
    setDeletingShop(true);
    try {
      await api.delete('/auth/shop', { data: { password: deletePassword } });
      logout();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to delete shop' });
      setDeletingShop(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Shop Settings &amp; Team</h2>
        <p className="text-xs text-slate-400">
          Owner-only access to manage store profile, team logins, or close your shop account
        </p>
      </div>

      {isDemoShop && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          <strong>Demo Mode (Read-Only):</strong> Team members and shop settings are locked in the shared Demo Store so demo logins stay intact. Register your own shop to add staff or manage shop settings.
        </div>
      )}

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

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3"
      >
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {editingId ? `Editing User #${editingId}` : 'Add New Team Member'}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            required
            placeholder="Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            required={!editingId}
            type="password"
            placeholder={editingId ? 'New Password (optional)' : 'Password'}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          >
            <option value="STAFF">STAFF</option>
            <option value="OWNER">OWNER</option>
          </select>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={isDemoShop}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              {editingId ? 'Update' : 'Add User'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-lg border border-slate-700 hover:bg-slate-800 px-3 py-2 text-sm text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-3.5">ID</th>
              <th className="p-3.5">Name</th>
              <th className="p-3.5">Email</th>
              <th className="p-3.5">Role</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-800/30">
                <td className="p-3.5 font-mono text-slate-400">#{u.id}</td>
                <td className="p-3.5 font-medium">
                  {u.name} {u.id === currentUser?.id ? '(You)' : ''}
                </td>
                <td className="p-3.5 text-slate-300">{u.email}</td>
                <td className="p-3.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      u.role === 'OWNER'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-sky-500/20 text-sky-300'
                    }`}
                  >
                    {u.role}
                  </span>
                </td>
                <td className="p-3.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      u.is_active
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {u.is_active ? 'Active' : 'Deactivated'}
                  </span>
                </td>
                <td className="p-3.5 text-right space-x-2">
                  <button
                    type="button"
                    disabled={isDemoShop || u.id === currentUser?.id}
                    onClick={() => handleToggleStatus(u)}
                    title={u.is_active ? 'Deactivate user' : 'Reactivate user'}
                    className="p-1.5 rounded hover:bg-slate-800 text-amber-400 disabled:opacity-30 cursor-pointer"
                  >
                    {u.is_active ? (
                      <UserX className="w-3.5 h-3.5" />
                    ) : (
                      <UserCheck className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isDemoShop}
                    onClick={() => startEdit(u)}
                    title="Edit user"
                    className="p-1.5 rounded hover:bg-slate-800 text-sky-400 disabled:opacity-30 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isDemoShop || u.id === currentUser?.id}
                    onClick={() => handleDelete(u.id)}
                    title={u.id === currentUser?.id ? 'Cannot delete yourself' : 'Delete user'}
                    className="p-1.5 rounded hover:bg-slate-800 text-rose-400 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Shop Profile */}
      <form
        onSubmit={handleSaveShop}
        className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <Store className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Shop Details (Shown on Bills &amp; WhatsApp Reminders)
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            required
            placeholder="Shop Name"
            value={shopForm.shop_name}
            onChange={(e) => setShopForm({ ...shopForm, shop_name: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            placeholder="Shop Phone"
            value={shopForm.shop_phone}
            onChange={(e) => setShopForm({ ...shopForm, shop_phone: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            placeholder="Shop Address"
            value={shopForm.shop_address}
            onChange={(e) => setShopForm({ ...shopForm, shop_address: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={isDemoShop}
            className="rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            Save Shop Details
          </button>
        </div>
      </form>

      {/* Danger Zone: Delete Shop */}
      <form
        onSubmit={handleDeleteShop}
        className="rounded-2xl border border-rose-500/40 bg-rose-500/5 p-5 space-y-3"
      >
        <div className="flex items-center gap-2 text-rose-400">
          <AlertTriangle className="w-4 h-4" />
          <h3 className="text-xs font-semibold uppercase tracking-wider">
            Danger Zone — Delete Shop &amp; Owner Account
          </h3>
        </div>
        <p className="text-xs text-slate-400">
          Permanently deletes your shop, all team logins, products, customers, bills, and credit ledger records. This cannot be undone.
        </p>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            required
            type="password"
            placeholder="Enter your owner password to confirm"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            className="sm:w-72 rounded-lg border border-rose-500/40 bg-slate-950 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            disabled={isDemoShop || deletingShop}
            className="rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            {deletingShop ? 'Deleting Shop...' : 'Permanently Delete Shop'}
          </button>
        </div>
      </form>
    </div>
  );
}
