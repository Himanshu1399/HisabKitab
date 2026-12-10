import { useState } from 'react';
import { Lock, Mail, MapPin, Phone, ShieldCheck, Store, User, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login, registerShop } = useAuth();
  const [mode, setMode] = useState('login'); // 'login' | 'register'

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [shopForm, setShopForm] = useState({
    shop_name: '',
    shop_phone: '',
    shop_address: '',
    owner_name: '',
    email: '',
    password: '',
  });

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(targetEmail, targetPassword) {
    setError('');
    setSubmitting(true);
    try {
      await login(targetEmail, targetPassword);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Check server connection.');
    } finally {
      setSubmitting(false);
    }
  }

  async function onSubmitLogin(e) {
    e.preventDefault();
    handleLogin(email, password);
  }

  async function onSubmitRegister(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await registerShop(shopForm);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to register shop');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-7 shadow-2xl">
        <div className="flex items-center gap-3 mb-5">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400">
            <Store className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">HisabKitab</h1>
            <p className="text-xs text-slate-400">Smart Inventory, Credit Ledger &amp; Retail POS</p>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950 p-1 mb-5 border border-slate-800">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
              mode === 'login' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
              mode === 'register' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Register Your Shop
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <>
            <form onSubmit={onSubmitLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@hisabkitab.com"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
              >
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-800">
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-3">
                One-Click Demo Login
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleLogin('owner@hisabkitab.com', 'owner123')}
                  className="flex flex-col items-start gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 p-3 text-left transition cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <ShieldCheck className="w-4 h-4" />
                    Owner Demo
                  </span>
                  <span className="text-[11px] text-slate-400">Full access &amp; analytics</span>
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleLogin('staff@hisabkitab.com', 'staff123')}
                  className="flex flex-col items-start gap-1 rounded-xl border border-sky-500/30 bg-sky-500/10 hover:bg-sky-500/20 p-3 text-left transition cursor-pointer"
                >
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                    <UserCheck className="w-4 h-4" />
                    Staff Demo
                  </span>
                  <span className="text-[11px] text-slate-400">POS &amp; repayments only</span>
                </button>
              </div>
            </div>
          </>
        ) : (
          <form onSubmit={onSubmitRegister} className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Shop / Store Name *</label>
              <div className="relative">
                <Store className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  required
                  value={shopForm.shop_name}
                  onChange={(e) => setShopForm({ ...shopForm, shop_name: e.target.value })}
                  placeholder="e.g. Sharma Kirana & General Store"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Shop Phone</label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    value={shopForm.shop_phone}
                    onChange={(e) => setShopForm({ ...shopForm, shop_phone: e.target.value })}
                    placeholder="9876543210"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-2.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Owner Name *</label>
                <div className="relative">
                  <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    required
                    value={shopForm.owner_name}
                    onChange={(e) => setShopForm({ ...shopForm, owner_name: e.target.value })}
                    placeholder="Your Name"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-2.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Shop Address</label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={shopForm.shop_address}
                  onChange={(e) => setShopForm({ ...shopForm, shop_address: e.target.value })}
                  placeholder="Market Road, City"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Owner Email *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="email"
                  required
                  value={shopForm.email}
                  onChange={(e) => setShopForm({ ...shopForm, email: e.target.value })}
                  placeholder="you@yourshop.com"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Password *</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={shopForm.password}
                  onChange={(e) => setShopForm({ ...shopForm, password: e.target.value })}
                  placeholder="Min 6 characters"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-9 pr-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
            >
              {submitting ? 'Creating Shop...' : 'Create Shop & Start'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
