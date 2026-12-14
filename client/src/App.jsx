import { useCallback, useEffect, useState } from 'react';
import { authApi, getStoredToken, setStoredToken } from './api/client.js';
import { Sidebar } from './components/layout/Sidebar.jsx';
import { Topbar } from './components/layout/Topbar.jsx';
import { ToastContainer } from './components/ui/ToastContainer.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { DashboardOverview } from './pages/DashboardOverview.jsx';
import { UsersPage } from './pages/UsersPage.jsx';
import { ProductsPage } from './pages/ProductsPage.jsx';
import { OrdersPage } from './pages/OrdersPage.jsx';
import { ReportsPage } from './pages/ReportsPage.jsx';
import { ActivityPage } from './pages/ActivityPage.jsx';

export function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('adminhub_theme') === 'dark');
  const [dbMode, setDbMode] = useState('mongodb');
  const [refreshKey, setRefreshKey] = useState(0);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('adminhub_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const addToast = useCallback((message, type = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    async function bootstrap() {
      try {
        const health = await authApi.health().catch(() => null);
        if (health?.dbMode) setDbMode(health.dbMode);

        const existingToken = getStoredToken();
        if (existingToken) {
          const meRes = await authApi.me();
          setUser(meRes.user);
        } else {
          // Auto-authenticate demo admin on first visit so dashboard opens immediately
          const demoRes = await authApi.demoLogin();
          setStoredToken(demoRes.token);
          setUser(demoRes.user);
        }
      } catch {
        setStoredToken(null);
        setUser(null);
      } finally {
        setAuthChecking(false);
      }
    }
    bootstrap();
  }, []);

  async function handleLogin(credentials) {
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await authApi.login(credentials);
      setStoredToken(res.token);
      setUser(res.user);
      addToast(`Welcome back, ${res.user.name}`);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleDemoLogin() {
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await authApi.demoLogin();
      setStoredToken(res.token);
      setUser(res.user);
      addToast(`Signed in as ${res.user.name}`);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setAuthError('');
  }

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-sm font-medium text-slate-500">Connecting to AdminHub API...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginPage
        onLogin={handleLogin}
        onDemoLogin={handleDemoLogin}
        loading={authLoading}
        error={authError}
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          activeTab={activeTab}
          user={user}
          dbMode={dbMode}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((d) => !d)}
          onRefresh={() => setRefreshKey((k) => k + 1)}
          onLogout={handleLogout}
        />

        <main className="flex-1 p-6">
          {activeTab === 'overview' && (
            <DashboardOverview onNavigate={setActiveTab} refreshKey={refreshKey} />
          )}
          {activeTab === 'users' && (
            <UsersPage currentUser={user} onToast={addToast} refreshKey={refreshKey} />
          )}
          {activeTab === 'products' && (
            <ProductsPage currentUser={user} onToast={addToast} refreshKey={refreshKey} />
          )}
          {activeTab === 'orders' && (
            <OrdersPage currentUser={user} onToast={addToast} refreshKey={refreshKey} />
          )}
          {activeTab === 'reports' && (
            <ReportsPage onToast={addToast} refreshKey={refreshKey} />
          )}
          {activeTab === 'activity' && (
            <ActivityPage onToast={addToast} refreshKey={refreshKey} />
          )}
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
