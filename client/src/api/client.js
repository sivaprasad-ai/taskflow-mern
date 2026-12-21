import axios from 'axios';

const TOKEN_KEY = 'taskflow_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Turn any API/network failure into an Error with a readable message
export function errorMessage(err) {
  const data = err.response?.data;
  if (data?.details?.length) return data.details.map((d) => d.message).join('. ');
  return data?.message || (err.request ? 'Cannot reach the server' : err.message);
}

export default api;
