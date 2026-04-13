import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';
import { api } from '../lib/api.js';
import { useAuthStore } from '../stores/useAuth.js';
import { Bar, Pie, Line } from 'react-chartjs-2';
import ConsentsPage from './ConsentsPage.jsx';

export default function AdminDashboard() {
  const { user } = useAuthStore();

  const [kpis, setKpis] = useState(null);
  const [users, setUsers] = useState([]);
  const [audit, setAudit] = useState([]);

  useEffect(() => {
    const run = async () => {
      try {
        const [k, u, a] = await Promise.all([
          api.get('/admin/kpis'),
          api.get('/admin/users'),
          api.get('/admin/audit?limit=30')
        ]);
        setKpis(k.data);
        setUsers(u.data.users || []);
        setAudit(a.data.items || []);
      } catch (e) {
        toast.error('Failed to load admin dashboard');
      }
    };
    run();
  }, []);

  const purposeChart = useMemo(() => {
    const purposes = kpis?.charts?.purposes || {};
    const labels = Object.keys(purposes);
    const values = labels.map((l) => purposes[l]);
    return {
      labels,
      datasets: [
        {
          label: 'Consents by purpose',
          data: values,
          backgroundColor: ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6']
        }
      ]
    };
  }, [kpis]);

  const statusPie = useMemo(() => {
    const active = kpis?.charts?.activeVsRevoked?.active || 0;
    const revoked = kpis?.charts?.activeVsRevoked?.revoked || 0;
    return {
      labels: ['Active', 'Revoked'],
      datasets: [
        {
          data: [active, revoked],
          backgroundColor: ['#22c55e', '#ef4444']
        }
      ]
    };
  }, [kpis]);

  const trendLine = useMemo(() => {
    const points = kpis?.charts?.monthlyTrends || [];
    const labels = points.map((p) => p.month);
    const values = points.map((p) => p.consents);
    return {
      labels,
      datasets: [
        {
          label: 'Monthly consents',
          data: values,
          borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.15)'
        }
      ]
    };
  }, [kpis]);

  const exportCsv = async () => {
    try {
      const res = await api.get('/admin/consents/export/csv', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'consents.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('CSV exported');
    } catch (e) {
      toast.error('CSV export failed');
    }
  };

  const updateRole = async (id, nextRole) => {
    try {
      await api.put(`/admin/users/${id}`, { role: nextRole });
      toast.success('User updated');
      const res = await api.get('/admin/users');
      setUsers(res.data.users || []);
    } catch (e) {
      toast.error('Failed to update user');
    }
  };

  const deleteUser = async (id) => {
    try {
      await api.delete(`/admin/users/${id}`);
      toast.success('User deleted');
      const res = await api.get('/admin/users');
      setUsers(res.data.users || []);
    } catch (e) {
      toast.error('Failed to delete user');
    }
  };

  return (
    <DashboardLayout role="ADMIN" title="Admin Dashboard">
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="text-sm text-slate-500 dark:text-slate-400 font-semibold">Total Users</div>
            <div className="text-3xl font-bold mt-2">{kpis?.totalUsers ?? 0}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="text-sm text-slate-500 dark:text-slate-400 font-semibold">Active Consents</div>
            <div className="text-3xl font-bold mt-2">{kpis?.activeConsents ?? 0}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="text-sm text-slate-500 dark:text-slate-400 font-semibold">Revoked Consents</div>
            <div className="text-3xl font-bold mt-2">{kpis?.revokedConsents ?? 0}</div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="text-sm text-slate-500 dark:text-slate-400 font-semibold">Expired Consents</div>
            <div className="text-3xl font-bold mt-2">{kpis?.expiredConsents ?? 0}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div className="font-semibold">Consents by Purpose</div>
            </div>
            <div className="mt-4 h-80">
              <Bar
                data={purposeChart}
                options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }}
              />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="font-semibold">Active vs Revoked</div>
            <div className="mt-4 h-80">
              <Pie
                data={statusPie}
                options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }}
              />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 lg:col-span-2">
            <div className="font-semibold">Monthly Trends</div>
            <div className="mt-4 h-80">
              <Line
                data={trendLine}
                options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Full Consent Management</h2>
          <button
            type="button"
            onClick={exportCsv}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition"
          >
            Export CSV
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
          <ConsentsPage embedded />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">User Management</h2>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                  <tr>
                    <th className="px-3 py-3 font-semibold">Email</th>
                    <th className="px-3 py-3 font-semibold">Role</th>
                    <th className="px-3 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="px-3 py-3">{u.email}</td>
                      <td className="px-3 py-3">
                        <select
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                          value={u.role}
                          onChange={(e) => updateRole(u.id, e.target.value)}
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="USER">USER</option>
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => deleteUser(u.id)}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition"
                          disabled={u.email === user?.email}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-3 py-5 text-slate-600 dark:text-slate-300">
                        No users found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
            <div className="font-semibold">Audit Logs</div>
            <div className="mt-4 space-y-2">
              {audit.map((a) => (
                <div key={a.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                  <div className="text-sm font-semibold">{a.action}</div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {a.timestamp ? new Date(a.timestamp).toLocaleString() : ''}
                  </div>
                </div>
              ))}
              {audit.length === 0 && (
                <div className="text-sm text-slate-600 dark:text-slate-300">No audit logs.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

