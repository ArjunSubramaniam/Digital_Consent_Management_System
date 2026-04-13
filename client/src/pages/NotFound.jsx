import React from 'react';
import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-6">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 max-w-md text-center">
        <div className="text-2xl font-bold">404</div>
        <div className="text-slate-600 dark:text-slate-300 mt-2">Page not found.</div>
        <Link to="/" className="inline-block mt-4 px-4 py-2 rounded-xl bg-blue-600 text-white hover:bg-blue-700 transition">
          Go to Login
        </Link>
      </div>
    </div>
  );
}

