'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Alert, Box, Button, IconButton, Skeleton, Snackbar, Typography } from '@mui/material';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import AppShell from '@/components/AppShell';
import MiniCalendar from '@/components/MiniCalendar';
import WeekLogCard from '@/components/WeekLogCard';
import TaskItem from '@/components/TaskItem';
import AddTaskForm from '@/components/AddTaskForm';
import RoutinesSection from '@/components/RoutinesSection';
import { api } from '@/lib/api';
import { addDays, dayjs, duration, elapsed, fmtLong, todayIso } from '@/lib/date';
import { useNow } from '@/lib/hooks';
import { tones } from '@/lib/theme';

const navBtn = { width: 44, height: 44, border: '1px solid', borderColor: 'divider', bgcolor: '#fff', '&:hover': { bgcolor: tones.soft } };

function AgendaPage() {
  const router = useRouter();
  const params = useSearchParams();
  const qd = params.get('date');
  const day = qd && /^\d{4}-\d{2}-\d{2}$/.test(qd) && dayjs(qd).isValid() ? qd : todayIso();
  const today = todayIso();
  const [month, setMonth] = useState(day.slice(0, 7));
  const [agenda, setAgenda] = useState(null);
  const [cal, setCal] = useState(null);
  const [week, setWeek] = useState(null);
  const [toast, setToast] = useState(null);

  const anyRunning = !!agenda?.items.some((i) => i.running_since) || !!week?.sessions.some((s) => s.running);
  const now = useNow(anyRunning);

  const go = useCallback((d) => router.push(d === todayIso() ? '/' : `/?date=${d}`), [router]);
  useEffect(() => { setMonth(day.slice(0, 7)); }, [day]);

  const err = useCallback((msg) => setToast({ sev: 'error', msg }), []);
  const loadDay = useCallback(async () => {
    const [a, w] = await Promise.all([api('/agenda/', { query: { date: day } }), api('/timelog/week/', { query: { date: day } })]);
    const t = Date.now();
    a.items.forEach((i) => { i._fetchedAt = t; });
    setAgenda(a);
    setWeek(w);
  }, [day]);
  const loadCal = useCallback(async () => setCal(await api('/calendar/', { query: { month } })), [month]);
  const reload = useCallback(() => Promise.all([loadDay(), loadCal()]).catch((e) => err(e.message)), [loadDay, loadCal, err]);

  useEffect(() => { loadDay().catch((e) => err(e.message)); }, [loadDay, err]);
  useEffect(() => { loadCal().catch((e) => err(e.message)); }, [loadCal, err]);
  useEffect(() => {
    window.addEventListener('data-change', reload);
    return () => window.removeEventListener('data-change', reload);
  }, [reload]);

  // Panah kiri/kanan untuk pindah hari (bila tidak sedang mengetik)
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest('input, textarea, select, [role="button"], li') || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft') go(addDays(day, -1));
      if (e.key === 'ArrowRight') go(addDays(day, 1));
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [day, go]);

  const s = agenda?.stats;
  const daySeconds = week ? week.sessions.reduce((a, x) => a + (x.running ? elapsed(x.started_at, now) : x.seconds), 0) : 0;

  return (
    <AppShell>
      <Box sx={{ flex: 1, display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,390px) minmax(0,1fr)' },
        gridTemplateAreas: { xs: '"cal" "sheet" "slip"', md: '"cal sheet" "slip sheet"' }, gridTemplateRows: { md: 'auto 1fr' } }}>
        <Box sx={{ gridArea: 'cal' }}>
          <MiniCalendar month={month} data={cal} selected={day} onSelect={go} onMonth={setMonth} />
        </Box>
        <Box sx={{ gridArea: 'slip', display: 'flex', flexDirection: 'column' }}>
          <WeekLogCard data={week} selected={day} onSelect={go} now={now} />
        </Box>

        <Box component="section" aria-label="Tugas hari ini" sx={{ gridArea: 'sheet', p: { xs: '24px 16px 40px', md: '26px clamp(16px, 3.5vw, 48px) 48px' },
          borderLeft: { md: '1px solid' }, borderColor: { md: 'divider' }, minWidth: 0 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '12px 16px', mb: 2.5 }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h1" sx={{ textWrap: 'balance', '&::first-letter': { textTransform: 'uppercase' } }}>
                {day === today ? 'Hari ini · ' : ''}{fmtLong(day)}
              </Typography>
              <Typography sx={{ mt: 0.75, color: 'text.secondary', fontSize: 15 }}>
                {s ? (s.total ? `${s.total} tugas · ${s.done} selesai · ${duration(daySeconds)} tercatat` : 'Belum ada tugas untuk hari ini') : 'Memuat…'}
              </Typography>
            </Box>
            <Box sx={{ ml: 'auto', display: 'flex', gap: 0.75 }}>
              <IconButton aria-label="Hari sebelumnya" onClick={() => go(addDays(day, -1))} sx={navBtn}><ChevronLeftRoundedIcon /></IconButton>
              <Button onClick={() => go(today)} disabled={day === today}
                sx={{ border: '1px solid', borderColor: 'divider', color: 'text.primary', bgcolor: '#fff', '&:hover': { bgcolor: tones.soft } }}>
                Hari ini
              </Button>
              <IconButton aria-label="Hari berikutnya" onClick={() => go(addDays(day, 1))} sx={navBtn}><ChevronRightRoundedIcon /></IconButton>
            </Box>
          </Box>

          <AddTaskForm day={day} onAdded={(msg) => { setToast({ sev: 'success', msg }); window.dispatchEvent(new Event('data-change')); }}
            onError={err} />

          <Box component="ul" sx={{ m: 0, p: 0, display: 'grid', gap: 1.25 }}>
            {!agenda && [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={66} sx={{ borderRadius: '14px' }} />)}
            {agenda && agenda.items.length === 0 && (
              <Box component="li" sx={{ listStyle: 'none', border: '1px dashed', borderColor: 'divider', borderRadius: '14px', p: 2.75,
                textAlign: 'center', color: 'text.secondary' }}>
                Tidak ada tugas di hari ini. Ketik di kolom di atas untuk mulai.
              </Box>
            )}
            {agenda?.items.map((it) => (
              <TaskItem key={it.key} item={it} day={day} now={now} onChanged={reload} onError={err} />
            ))}
          </Box>

          <RoutinesSection onChanged={reload} onError={err} onToast={(msg) => setToast({ sev: 'success', msg })} />
        </Box>
      </Box>

      <Snackbar open={!!toast} autoHideDuration={4000} onClose={() => setToast(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {toast ? <Alert severity={toast.sev} variant="filled" onClose={() => setToast(null)}
          sx={{ bgcolor: toast.sev === 'error' ? tones.rose.main : tones.ink }}>{toast.msg}</Alert> : <span />}
      </Snackbar>
    </AppShell>
  );
}

export default function Page() {
  return <Suspense><AgendaPage /></Suspense>;
}
