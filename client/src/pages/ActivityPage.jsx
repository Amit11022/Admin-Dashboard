import { useEffect, useState } from 'react';
import { Activity } from 'lucide-react';
import { reportsApi } from '../api/client.js';
import { Badge } from '../components/ui/Badge.jsx';
import { formatDateTime } from '../utils/formatters.js';

export function ActivityPage({ onToast, refreshKey }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    reportsApi
      .activity(50)
      .then((res) => {
        if (active) setLogs(res.items || []);
      })
      .catch((err) => {
        if (active) onToast(err.message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey, onToast]);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center gap-2.5 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <Activity className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
        <div>
          <h2 className="text-base font-semibold">Audit Trail</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Recorded automatically across all CRUD operations, logins, and report exports
          </p>
        </div>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">Loading activity...</div>
        ) : logs.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">No activity recorded.</div>
        ) : (
          logs.map((log) => (
            <div key={log._id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {log.summary}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {log.actorName} ({log.actorEmail}) · {formatDateTime(log.createdAt)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge value={log.resource} />
                <Badge value={log.action} />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
