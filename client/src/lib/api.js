import axios from 'axios';

// If VITE_API_BASE_URL is unset, use same-origin requests (Vite proxy for local dev).
const apiBaseURL = import.meta.env.VITE_API_BASE_URL || '';

export const api = axios.create({
  baseURL: apiBaseURL,
  withCredentials: true
});

