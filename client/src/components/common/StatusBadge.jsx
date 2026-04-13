import React from 'react';

export default function StatusBadge({ status }) {
  const s = String(status || '').toUpperCase();
  const map = {
    ACTIVE: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    REVOKED: 'bg-rose-100 text-rose-800 border-rose-200',
    EXPIRED: 'bg-amber-100 text-amber-900 border-amber-200'
  };
  const cls = map[s] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded border text-xs font-semibold ${cls}`}>
      {s || 'UNKNOWN'}
    </span>
  );
}

