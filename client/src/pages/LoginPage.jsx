import React, { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/useAuth.js';

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(8)
});

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, user, fetchMe } = useAuthStore();

  const defaultEmail = useMemo(() => import.meta.env.VITE_SEED_ADMIN_EMAIL || 'admin@demo.com', []);
  const defaultUserEmail = useMemo(() => import.meta.env.VITE_SEED_USER_EMAIL || 'user@demo.com', []);

  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' }
  });

  const onSubmit = async (values) => {
    try {
      await login(values);
      const role = (useAuthStore.getState().user?.role || '').toUpperCase();
      toast.success('Login successful');
      navigate(role === 'ADMIN' ? '/admin' : '/dashboard');
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Login failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 shadow-xl rounded-2xl p-6">
        <div className="text-center">
          <h1 className="text-2xl font-bold">Digital Consent Management</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1 text-sm">
            Role-based consent lifecycle and analytics.
          </p>
        </div>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
          <div>
            <label className="text-sm font-semibold">Email</label>
            <input
              {...register('email')}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="name@company.com"
            />
            {errors.email && <div className="text-rose-600 text-xs mt-1">{errors.email.message}</div>}
          </div>

          <div>
            <label className="text-sm font-semibold">Password</label>
            <input
              type="password"
              {...register('password')}
              className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter your password"
            />
            {errors.password && <div className="text-rose-600 text-xs mt-1">{errors.password.message}</div>}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              className="flex-1 rounded-xl border border-blue-500 text-blue-600 dark:text-blue-300 px-3 py-2 hover:bg-blue-50 dark:hover:bg-blue-950 transition"
              onClick={() => {
                setValue('email', defaultEmail);
                setValue('password', import.meta.env.VITE_SEED_ADMIN_PASSWORD || 'Admin@12345');
              }}
            >
              Login as Admin
            </button>
            <button
              type="button"
              className="flex-1 rounded-xl border border-indigo-500 text-indigo-600 dark:text-indigo-300 px-3 py-2 hover:bg-indigo-50 dark:hover:bg-indigo-950 transition"
              onClick={() => {
                setValue('email', defaultUserEmail);
                setValue('password', import.meta.env.VITE_SEED_USER_PASSWORD || 'User@12345');
              }}
            >
              Login as User
            </button>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-blue-600 text-white font-semibold px-4 py-2 hover:bg-blue-700 transition disabled:opacity-60"
          >
            {isSubmitting ? 'Signing in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}

