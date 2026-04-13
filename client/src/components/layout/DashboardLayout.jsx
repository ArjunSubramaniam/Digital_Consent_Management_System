import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { useAuthStore } from '../../stores/useAuth.js';

export default function DashboardLayout({ role, title, children }) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();

  const onLogout = async () => {
    try {
      await logout();
      navigate('/');
      toast.success('Logged out');
    } catch (e) {
      toast.error('Logout failed');
    }
  };

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.contains('dark');
    if (isDark) {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('dcm_theme', 'light');
    } else {
      document.documentElement.classList.add('dark');
      localStorage.setItem('dcm_theme', 'dark');
    }
  };

  const isAdmin = role === 'ADMIN';

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      <aside className="hidden md:block w-72 shrink-0 bg-slate-900 dark:bg-slate-900 text-slate-100 shadow-lg">
        <div className="px-6 py-5 border-b border-white/10">
          <div className="text-lg font-semibold">Consent SaaS</div>
          <div className="text-xs text-white/60">Digital Consent Management</div>
        </div>
        <nav className="p-3 space-y-1">
          <Link
            to={isAdmin ? '/admin' : '/dashboard'}
            className="block px-3 py-2 rounded hover:bg-white/10"
          >
            Dashboard
          </Link>
          <Link
            to="/consents"
            className="block px-3 py-2 rounded hover:bg-white/10"
          >
            Consents
          </Link>
          <button
            type="button"
            onClick={onLogout}
            className="w-full text-left block px-3 py-2 rounded hover:bg-white/10"
          >
            Logout
          </button>
        </nav>
      </aside>

      <main className="flex-1 flex flex-col min-w-0">
        <header className="bg-white dark:bg-slate-900 shadow-sm border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <motion.h1 className="text-xl font-semibold truncate">{title}</motion.h1>
            <div className="text-sm text-slate-500 dark:text-slate-400 truncate">
              {user?.email || '—'}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="md:hidden flex items-center gap-2">
              <Link
                to={isAdmin ? '/admin' : '/dashboard'}
                className="px-3 py-2 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm"
              >
                Dashboard
              </Link>
              <Link
                to="/consents"
                className="px-3 py-2 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm"
              >
                Consents
              </Link>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="px-3 py-2 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
            >
              Toggle Theme
            </button>
          </div>
        </header>
        <div className="p-4 md:p-6 flex-1 overflow-auto">{children}</div>
      </main>
    </div>
  );
}

