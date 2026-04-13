import { create } from 'zustand';
import { api } from '../lib/api.js';

export const useAuthStore = create((set, get) => ({
  user: null,
  loading: true,
  isAdmin: false,

  fetchMe: async () => {
    set({ loading: true });
    try {
      const res = await api.get('/auth/me');
      set({ user: res.data.user, isAdmin: res.data.user?.role === 'ADMIN', loading: false });
      return res.data.user;
    } catch (e) {
      set({ user: null, isAdmin: false, loading: false });
      throw e;
    }
  },

  login: async ({ email, password }) => {
    const res = await api.post('/auth/login', { email, password });
    set({ user: res.data.user, isAdmin: res.data.user?.role === 'ADMIN' });
    return res.data.user;
  },

  logout: async () => {
    await api.post('/auth/logout');
    set({ user: null, isAdmin: false });
  }
}));

