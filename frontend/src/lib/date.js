import dayjs from 'dayjs';
import 'dayjs/locale/id';

dayjs.locale('id');

export { dayjs };
export const ISO = 'YYYY-MM-DD';
export const todayIso = () => dayjs().format(ISO);
export const addDays = (iso, n) => dayjs(iso).add(n, 'day').format(ISO);
export const fmtLong = (iso) => dayjs(iso).format('dddd, D MMMM YYYY');
export const fmtShort = (iso) => dayjs(iso).format('ddd, D MMM');
export const fmtTime = (ts) => dayjs(ts).format('HH.mm');

// Hari dalam format weekday Python (Senin=0 … Minggu=6)
export const WEEKDAYS = [
  { v: 0, label: 'Sen' }, { v: 1, label: 'Sel' }, { v: 2, label: 'Rab' }, { v: 3, label: 'Kam' },
  { v: 4, label: 'Jum' }, { v: 5, label: 'Sab' }, { v: 6, label: 'Min' },
];

export function duration(sec) {
  sec = Math.max(0, Math.round(sec || 0));
  if (sec < 60) return `${sec} dtk`;
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} mnt`;
  return `${Math.floor(m / 60)} j${m % 60 ? ` ${m % 60} m` : ''}`;
}

export function clock(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const p = (n) => String(n).padStart(2, '0');
  return `${Math.floor(sec / 3600)}:${p(Math.floor(sec / 60) % 60)}:${p(sec % 60)}`;
}

// Detik berjalan sejak `since` (ISO), dihitung di sisi klien
export const elapsed = (since, now = Date.now()) => (since ? Math.max(0, (now - new Date(since).getTime()) / 1000) : 0);
