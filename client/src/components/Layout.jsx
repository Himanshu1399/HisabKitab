import {
  BarChart3,
  BookOpen,
  LogOut,
  Package,
  ShoppingCart,
  Store,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ activeTab, setActiveTab, children }) {
  const { user, logout } = useAuth();
  const isOwner = user?.role === 'OWNER';

  const navItems = [
    { id: 'pos', label: 'POS Billing', icon: ShoppingCart, ownerOnly: false },
    { id: 'inventory', label: 'Inventory', icon: Package, ownerOnly: false },
    { id: 'ledger', label: 'Credit Ledger', icon: BookOpen, ownerOnly: false },
    { id: 'analytics', label: 'Analytics', icon: BarChart3, ownerOnly: true },
    { id: 'users', label: 'Shop & Team', icon: Users, ownerOnly: true },
  ].filter((item) => !item.ownerOnly || isOwner);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-800 bg-slate-900/70 flex flex-col justify-between p-4">
        <div>
          <div className="flex items-center gap-2.5 px-2 pb-5 border-b border-slate-800">
            <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400">
              <Store className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base leading-tight truncate">
                {user?.shop_name || 'HisabKitab'}
              </h1>
              <span className="text-[11px] text-slate-400">Powered by HisabKitab</span>
            </div>
          </div>

          <nav className="mt-4 flex md:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{user?.name}</p>
            <span
              className={`inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                isOwner
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-sky-500/20 text-sky-300'
              }`}
            >
              {user?.role}
            </span>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-6 overflow-y-auto">{children}</main>
    </div>
  );
}
