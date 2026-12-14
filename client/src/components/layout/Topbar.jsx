import { Database, LogOut, Moon, RefreshCw, Sun } from 'lucide-react';
import { getInitials } from '../../utils/formatters.js';

const TAB_TITLES = {
  overview: { title: 'Dashboard Overview', subtitle: 'Real-time statistics, revenue trends, and operational KPIs' },
  users: { title: 'User Management', subtitle: 'Manage team members, roles, account status, and bulk actions' },
  products: { title: 'Product Catalog CRUD', subtitle: 'Create, update, and track inventory across product lines' },
  orders: { title: 'Orders & Fulfillment CRUD', subtitle: 'Create orders, manage fulfillment status, and track payments' },
  reports: { title: 'Charts & Reports', subtitle: 'Deep-dive analytics and downloadable CSV / JSON exports' },
  activity: { title: 'Audit & Activity Log', subtitle: 'Chronological ledger of administrative actions and exports' },
};

export function Topbar({
  activeTab,
  user,
  dbMode,
  darkMode,
  onToggleDark,
  onRefresh,
  onLogout,
}) {
  const meta = TAB_TITLES[activeTab] || TAB_TITLES.overview;

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
          {meta.title}
        </h1>
        <p className="hidden text-xs text-slate-500 sm:block dark:text-slate-400">{meta.subtitle}</p>
      </div>

      <div className="flex items-center gap-2.5">
        <span
          className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 md:inline-flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
          title="Active database connection mode"
        >
          <Database className="h-3.5 w-3.5 text-emerald-500" />
          {dbMode === 'memory' ? 'MongoDB (In-Memory)' : 'MongoDB Connected'}
        </span>

        <button
          type="button"
          onClick={onRefresh}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          title="Refresh current view"
        >
          <RefreshCw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleDark}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          title="Toggle color theme"
        >
          {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="mx-1 h-6 w-px bg-slate-200 dark:bg-slate-800" />

        <div className="flex items-center gap-2.5">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
            style={{ backgroundColor: user?.avatarColor || '#4f46e5' }}
          >
            {getInitials(user?.name || 'Admin')}
          </div>
          <div className="hidden text-left lg:block">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {user?.name}
            </div>
            <div className="text-[11px] capitalize text-slate-500 dark:text-slate-400">
              {user?.role} · {user?.department}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="ml-1 rounded-lg p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
            title="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
