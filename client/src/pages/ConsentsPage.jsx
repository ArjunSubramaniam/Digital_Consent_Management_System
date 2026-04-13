import React, { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import StatusBadge from '../components/common/StatusBadge.jsx';
import { useAuthStore } from '../stores/useAuth.js';
import { motion } from 'framer-motion';
import DashboardLayout from '../components/layout/DashboardLayout.jsx';

function toDateInput(v) {
  if (!v) return '';
  const d = new Date(v);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export default function ConsentsPage({ embedded = false }) {
  const { user, loading } = useAuthStore();
  const role = user?.role;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(Number(params.get('page') || 1));
  const [pageSize, setPageSize] = useState(Number(params.get('pageSize') || 10));
  const [searching, setSearching] = useState(false);

  const [q, setQ] = useState(params.get('q') || '');
  const [debouncedQ, setDebouncedQ] = useState(params.get('q') || '');
  const [status, setStatus] = useState(params.get('status') || '');
  const [purpose, setPurpose] = useState(params.get('purpose') || '');
  const [from, setFrom] = useState(params.get('from') || '');
  const [to, setTo] = useState(params.get('to') || '');

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 350);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (!role || loading) return;
    const sp = new URLSearchParams();
    if (debouncedQ) sp.set('q', debouncedQ);
    if (status) sp.set('status', status);
    if (purpose) sp.set('purpose', purpose);
    if (from) sp.set('from', from);
    if (to) sp.set('to', to);
    sp.set('page', String(page));
    sp.set('pageSize', String(pageSize));

    setParams(sp, { replace: true });
  }, [debouncedQ, status, purpose, from, to, page, pageSize, loading, role, setParams]);

  useEffect(() => {
    if (!role || loading) return;
    const run = async () => {
      try {
        setSearching(true);
        const sp = new URLSearchParams();
        if (debouncedQ) sp.set('q', debouncedQ);
        if (status) sp.set('status', status);
        if (purpose) sp.set('purpose', purpose);
        if (from) sp.set('from', from);
        if (to) sp.set('to', to);
        sp.set('page', String(page));
        sp.set('pageSize', String(pageSize));

        const res = await api.get('/consents?' + sp.toString());
        setItems(res.data.items || []);
        setTotal(res.data.total || 0);
      } catch (e) {
        toast.error('Failed to load consents');
      } finally {
        setSearching(false);
      }
    };
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, loading, page, pageSize, debouncedQ, status, purpose, from, to]);

  const canCreate = role === 'USER';

  const revoke = async (id) => {
    try {
      await api.post(`/consents/${id}/revoke`);
      toast.success('Consent revoked');
      const nextPage = 1;
      setPage(nextPage);
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Revoke failed');
    }
  };

  const del = async (id) => {
    try {
      await api.delete(`/consents/${id}`);
      toast.success('Consent deleted');
      setPage(1);
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Delete failed');
    }
  };

  const exportPdf = async (id) => {
    try {
      const res = await api.get(`/consents/${id}/export/pdf`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `consent_${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('PDF exported');
    } catch (e) {
      toast.error('PDF export failed');
    }
  };

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / pageSize)), [total, pageSize]);

  const content = (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Consent Management</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">Search, filter, paginate and manage consent lifecycle.</p>
        </div>
        {canCreate && (
          <button
            type="button"
            onClick={() => navigate('/consents/new')}
            className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition"
          >
            Give Consent
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4">
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3">
          <div className="md:col-span-2">
            <label className="text-sm font-semibold">Search</label>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none"
              placeholder="Name, organization, signature..."
            />
          </div>
          <div>
            <label className="text-sm font-semibold">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none"
            >
              <option value="">All</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="REVOKED">REVOKED</option>
              <option value="EXPIRED">EXPIRED</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-semibold">Purpose</label>
            <select
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none"
            >
              <option value="">All</option>
              <option value="MARKETING">MARKETING</option>
              <option value="ANALYTICS">ANALYTICS</option>
              <option value="RESEARCH">RESEARCH</option>
              <option value="MEDICAL">MEDICAL</option>
              <option value="EDUCATIONAL">EDUCATIONAL</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-semibold">From</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none"
            />
          </div>
          <div>
            <label className="text-sm font-semibold">To</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => setPage(1)}
              className="w-full px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white hover:bg-black transition"
            >
              Apply
            </button>
          </div>
        </div>
        <div className="mt-4 flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
          <div className="text-sm text-slate-600 dark:text-slate-300">
            Total: <span className="font-semibold">{total}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-600 dark:text-slate-300">Rows</span>
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none"
            >
              {[10, 20, 30].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-0 overflow-hidden">
        {searching ? (
          <div className="p-6 text-slate-600 dark:text-slate-300">Loading...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                <tr>
                  <th className="px-4 py-3 font-semibold">Given At</th>
                  <th className="px-4 py-3 font-semibold">Purpose</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Expiry</th>
                  <th className="px-4 py-3 font-semibold">Signature</th>
                  <th className="px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-slate-600 dark:text-slate-300">No records found.</td>
                  </tr>
                ) : (
                  items.map((c) => (
                    <tr key={c.id} className="border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 whitespace-nowrap">{new Date(c.givenAt).toLocaleString()}</td>
                      <td className="px-4 py-3">{c.purpose}</td>
                      <td className="px-4 py-3"><StatusBadge status={c.effectiveStatus || c.status} /></td>
                      <td className="px-4 py-3 whitespace-nowrap">{c.expiryDate ? toDateInput(c.expiryDate) : '—'}</td>
                      <td className="px-4 py-3 max-w-xs truncate">{c.signature}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => exportPdf(c.id)}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          >
                            Export PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(role === 'ADMIN' ? `/consents/${c.id}/edit` : `/consents/${c.id}/edit`)}
                            disabled={c.status === 'REVOKED'}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => revoke(c.id)}
                            disabled={(c.effectiveStatus || c.status) !== 'ACTIVE'}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white hover:bg-rose-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Revoke
                          </button>
                          <button
                            type="button"
                            onClick={() => del(c.id)}
                            disabled={role !== 'ADMIN' && (c.userId !== user?.id)}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-50"
        >
          Prev
        </button>
        <div className="text-sm text-slate-600 dark:text-slate-300">
          Page <span className="font-semibold">{page}</span> of <span className="font-semibold">{totalPages}</span>
        </div>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 disabled:opacity-50"
        >
          Next
        </button>
      </div>
      </motion.div>
  );

  if (embedded) return content;

  return (
    <DashboardLayout role={role} title="Consent Management">
      {content}
    </DashboardLayout>
  );
}

