import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuthStore } from '../stores/useAuth.js';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { Bar, Pie, Line } from 'react-chartjs-2';
import Chart from 'chart.js/auto';
import { motion } from 'framer-motion';
import ConsentsPage from './ConsentsPage.jsx';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';

export default function UserDashboard() {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const [activeConsent, setActiveConsent] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [chartData, setChartData] = useState({ labels: [], values: [] });
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true);
        const [activeRes, lastRes, listRes, notifRes] = await Promise.all([
          api.get('/consents?status=ACTIVE&page=1&pageSize=5'),
          api.get('/consents?page=1&pageSize=1'),
          api.get('/consents?page=1&pageSize=200'),
          api.get('/audit?limit=6')
        ]);

        const activeItems = activeRes.data.items || [];
        setActiveConsent(activeItems[0] || null);
        setLastUpdate(lastRes.data.items?.[0] ? new Date(lastRes.data.items[0].givenAt) : null);
        setNotifications(notifRes.data.items || []);

        const mine = listRes.data.items || [];
        const now = new Date();
        const labels = [];
        const values = [];
        for (let i = 6; i >= 0; i--) {
          const d = new Date(now);
          d.setDate(d.getDate() - i);
          const dayKey = d.toISOString().slice(0, 10);
          const count = mine.filter((c) => (String(c.givenAt).slice(0, 10) === dayKey)).length;
          labels.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
          values.push(count);
        }
        setChartData({ labels, values });
      } catch (e) {
        toast.error('Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, []);

  const revokeActive = async () => {
    if (!activeConsent) {
      toast('No active consent to revoke');
      return;
    }
    try {
      await api.post(`/consents/${activeConsent.id}/revoke`);
      toast.success('Consent revoked');
      navigate('/dashboard', { replace: true });
      // Hard refresh of view state
      window.location.reload();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Revoke failed');
    }
  };

  const activityChart = useMemo(() => ({
    labels: chartData.labels,
    datasets: [
      {
        label: 'Consents given',
        data: chartData.values,
        backgroundColor: 'rgba(59, 130, 246, 0.6)',
        borderColor: 'rgb(59, 130, 246)',
        borderWidth: 1
      }
    ]
  }), [chartData]);

  return (
    <DashboardLayout role="USER" title="User Dashboard">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="text-sm text-slate-600 dark:text-slate-300 font-semibold">Consent Status</div>
          <div className="mt-2 flex items-center gap-3">
            <StatusBadge status={activeConsent?.effectiveStatus || activeConsent?.status || (loading ? 'ACTIVE' : 'REVOKED')} />
            <div className="text-sm text-slate-600 dark:text-slate-300">
              {activeConsent ? 'Active consent available' : 'No active consent'}
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm md:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm text-slate-600 dark:text-slate-300 font-semibold">Last Update</div>
              <div className="mt-2 text-lg font-semibold">
                {lastUpdate ? lastUpdate.toLocaleString() : '—'}
              </div>
            </div>
            <div className="flex gap-2 flex-wrap justify-end">
              <button
                type="button"
                onClick={() => navigate('/consents/new')}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition"
              >
                Give Consent
              </button>
              <button
                type="button"
                onClick={revokeActive}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold hover:bg-rose-700 transition disabled:opacity-50"
                disabled={!activeConsent}
              >
                Revoke Consent
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 lg:col-span-2">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold">Consent Activity</h3>
            <span className="text-sm text-slate-600 dark:text-slate-300">Last 7 days</span>
          </div>
          <div className="mt-4 h-72">
            <Bar
              data={activityChart}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true } }
              }}
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <h3 className="font-semibold">Notification Center</h3>
          <div className="mt-3 space-y-3">
            {notifications.length === 0 ? (
              <div className="text-sm text-slate-600 dark:text-slate-300">No recent activity.</div>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="text-sm font-semibold">{n.action}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {n.timestamp ? new Date(n.timestamp).toLocaleString() : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-semibold">Consent History</h3>
          <button
            type="button"
            onClick={() => navigate('/consents')}
            className="text-sm px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Open full management
          </button>
        </div>
        <div className="mt-4">
          <ConsentsPage embedded />
        </div>
      </div>
      </motion.div>
    </DashboardLayout>
  );
}

