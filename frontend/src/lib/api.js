const BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';
const TOKEN_KEY = 'agenda_token';

export const getToken = () => (typeof window === 'undefined' ? null : localStorage.getItem(TOKEN_KEY));
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export async function api(path, { method = 'GET', body, query } = {}) {
  const url = new URL(BASE.replace(/\/$/, '') + path);
  if (query) Object.entries(query).forEach(([k, v]) => v != null && url.searchParams.set(k, v));
  const token = getToken();
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Token ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) {
    setToken(null);
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) window.location.href = '/login';
    throw new Error('Sesi berakhir, silakan masuk lagi.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data?.detail || (data && Object.values(data).flat().join(' ')) || 'Terjadi kesalahan.';
    throw new Error(msg);
  }
  return data;
}

/* ---- aksi tugas ---- */
// Rutinitas tampil sebagai item "virtual" sampai pertama kali dikerjakan.
export async function ensureTask(item) {
  if (!item.virtual) return item;
  return api(`/routines/${item.routine_id}/instantiate/`, { method: 'POST', body: { date: item.date } });
}

export const taskApi = {
  create: (body) => api('/tasks/', { method: 'POST', body }),
  update: (id, body) => api(`/tasks/${id}/`, { method: 'PATCH', body }),
  remove: (id) => api(`/tasks/${id}/`, { method: 'DELETE' }),
  toggle: (id, date) => api(`/tasks/${id}/toggle/`, { method: 'POST', body: { date } }),
  start: (id) => api(`/tasks/${id}/start/`, { method: 'POST' }),
  stop: (id) => api(`/tasks/${id}/stop/`, { method: 'POST' }),
  skip: (id) => api(`/tasks/${id}/skip/`, { method: 'POST' }),
  addSubtask: (id, title) => api(`/tasks/${id}/subtasks/`, { method: 'POST', body: { title } }),
  updateSubtask: (id, body) => api(`/subtasks/${id}/`, { method: 'PATCH', body }),
  removeSubtask: (id) => api(`/subtasks/${id}/`, { method: 'DELETE' }),
  addLog: (id, minutes, date) => api(`/tasks/${id}/logs/`, { method: 'POST', body: { minutes, date } }),
  removeLog: (id) => api(`/logs/${id}/`, { method: 'DELETE' }),
};

export const routineApi = {
  list: () => api('/routines/'),
  create: (body) => api('/routines/', { method: 'POST', body }),
  update: (id, body) => api(`/routines/${id}/`, { method: 'PATCH', body }),
  remove: (id) => api(`/routines/${id}/`, { method: 'DELETE' }),
  end: (id) => api(`/routines/${id}/end/`, { method: 'POST' }),
  resume: (id) => api(`/routines/${id}/resume/`, { method: 'POST' }),
};
