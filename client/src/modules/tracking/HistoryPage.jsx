import { useEffect, useMemo, useState } from 'react';
import YearlyHeatmap from './YearlyHeatmap.jsx';
import StatusBadge from './StatusBadge.jsx';
import { buildPreviewDays } from './heatmapUtils.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { useLanguage } from '../i18n/LanguageContext.jsx';

const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const STATUSES = ['on_time', 'late', 'qada', 'excused', 'missed', 'pending', 'not_due'];

export default function HistoryPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [historyState, setHistoryState] = useState(() => ({
    days: buildPreviewDays(),
    isPreview: true,
    accountCreatedDate: null,
  }));
  const [prayerFilter, setPrayerFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    fetch('/api/tracking/history', { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.days)) {
          setHistoryState({
            days: data.days,
            isPreview: false,
            accountCreatedDate: data.accountCreatedDate || null,
          });
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [user]);

  const rows = useMemo(() => {
    const recentDays = [...historyState.days].reverse().slice(0, 30);
    const items = [];
    for (const day of recentDays) {
      for (const prayer of PRAYERS) {
        const status = day.prayers[prayer] || 'pending';
        if (status === 'before_join') continue;
        if (prayerFilter !== 'all' && prayer !== prayerFilter) continue;
        if (statusFilter !== 'all' && status !== statusFilter) continue;
        items.push({ date: day.date, prayer, status });
      }
    }
    return items.slice(0, 100);
  }, [historyState.days, prayerFilter, statusFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">{t.history.title}</h1>
        <p className="mt-1 text-sm nt-secondary">{t.history.subtitle}</p>
      </div>

      <div className="flex justify-center">
        <YearlyHeatmap
          days={historyState.days}
          isPreview={historyState.isPreview}
          startedAt={historyState.accountCreatedDate}
        />
      </div>

      <section className="nt-card p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="hist-prayer" className="text-xs nt-muted">
              {t.history.filterPrayer}
            </label>
            <select
              id="hist-prayer"
              value={prayerFilter}
              onChange={(e) => setPrayerFilter(e.target.value)}
              className="nt-input px-2.5 py-1.5 text-xs"
            >
              <option value="all">{t.history.all}</option>
              {PRAYERS.map((p) => (
                <option key={p} value={p}>{t.prayers[p]}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="hist-status" className="text-xs nt-muted">
              {t.history.filterStatus}
            </label>
            <select
              id="hist-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="nt-input px-2.5 py-1.5 text-xs"
            >
              <option value="all">{t.history.all}</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{t.statuses[s]}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-start">
            <thead className="border-b text-xs nt-muted" style={{ borderColor: 'var(--border-subtle)' }}>
              <tr>
                <th className="py-2.5 px-3 text-start">{t.history.date}</th>
                <th className="py-2.5 px-3 text-start">{t.history.prayer}</th>
                <th className="py-2.5 px-3 text-start">{t.history.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={3} className="py-6 text-center text-xs nt-muted">
                    {t.history.noRecords}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={`${row.date}-${row.prayer}`}>
                    <td className="py-2.5 px-3 font-mono text-xs">{row.date}</td>
                    <td className="py-2.5 px-3">{t.prayers[row.prayer]}</td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={row.status} />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
