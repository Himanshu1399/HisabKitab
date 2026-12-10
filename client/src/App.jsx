import { useState } from 'react';
import Layout from './components/Layout';
import { AuthProvider, useAuth } from './context/AuthContext';
import AnalyticsPage from './pages/AnalyticsPage';
import InventoryPage from './pages/InventoryPage';
import LedgerPage from './pages/LedgerPage';
import LoginPage from './pages/LoginPage';
import PosPage from './pages/PosPage';
import UsersPage from './pages/UsersPage';

function AppShell() {
  const { user, loading } = useAuth();
  const [activeTab, setActiveTab] = useState('pos');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center text-sm">
        Loading HisabKitab...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
      {activeTab === 'pos' && <PosPage />}
      {activeTab === 'inventory' && <InventoryPage />}
      {activeTab === 'ledger' && <LedgerPage />}
      {activeTab === 'analytics' && user.role === 'OWNER' && <AnalyticsPage />}
      {activeTab === 'users' && user.role === 'OWNER' && <UsersPage />}
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppShell />
    </AuthProvider>
  );
}
