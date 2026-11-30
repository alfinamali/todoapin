'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, ButtonGroup, Card, Chip, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography,
} from '@mui/material';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';
import { addDays, dayjs, duration, fmtShort, fmtTime, todayIso } from '@/lib/date';
import { tones } from '@/lib/theme';

function StatCard({ label, value, tone }) {
  const t = tones[tone];
  return (
    <Box sx={{ bgcolor: t.block || t.soft, borderRadius: '14px', p: '16px 18px' }}>
      <Typography sx={{ fontSize: 14, color: tones.muted }}>{label}</Typography>
      <Typography sx={{ fontSize: 30, fontWeight: 800, color: tones.ink, lineHeight: 1.2, whiteSpace: 'nowrap' }}>{value}</Typography>
    </Box>
  );
}

const PRESETS = [
  { k: 'week', label: 'Minggu ini', range: () => { const d = dayjs(); const mon = d.subtract((d.day() + 6) % 7, 'day'); return [mon.format('YYYY-MM-DD'), mon.add(6, 'day').format('YYYY-MM-DD')]; } },
  { k: '7', label: '7 hari', range: () => [addDays(todayIso(), -6), todayIso()] },
  { k: 'month', label: 'Bulan ini', range: () => [dayjs().startOf('month').format('YYYY-MM-DD'), dayjs().endOf('month').format('YYYY-MM-DD')] },
  { k: '30', label: '30 hari', range: () => [addDays(todayIso(), -29), todayIso()] },
];

export default function TimeLogPage() {
  const [[start, end], setRange] = useState(PRESETS[0].range());
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    setData(null);
    api('/timelog/', { query: { start, end } }).then(setData).catch((e) => setErr(e.message));
  }, [start, end]);

  const byTask = useMemo(() => {
    const m = new Map();
    (data?.sessions || []).forEach((s) => {
      const r = m.get(s.task_id) || { title: s.title, seconds: 0, n: 0 };
      r.seconds += s.seconds; r.n += 1; m.set(s.task_id, r);
    });
    return [...m.values()].sort((a, b) => b.seconds - a.seconds);
  }, [data]);

  const activeDays = new Set((data?.sessions || []).map((s) => s.date)).size;
  const total = data?.total_seconds || 0;
  const max = byTask[0]?.seconds || 1;

  return (
    <AppShell>
      <Box sx={{ p: { xs: 2, md: '26px clamp(16px, 3.5vw, 48px) 48px' }, maxWidth: 1400, width: '100%', mx: 'auto' }}>
      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
      <Typography variant="h1" sx={{ mb: 2.5 }}>Log waktu</Typography>
      <Box sx={{ mb: 2, display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
        <ButtonGroup size="small" variant="outlined">
          {PRESETS.map((p, i) => {
            const [s, e] = p.range();
            const first = PRESETS.findIndex((q) => { const [a, b] = q.range(); return a === start && b === end; });
            const on = i === first;
            return <Button key={p.k} variant={on ? 'contained' : 'outlined'} onClick={() => setRange([s, e])}>{p.label}</Button>;
          })}
        </ButtonGroup>
        <TextField type="date" size="small" label="Dari" value={start} onChange={(e) => e.target.value && setRange([e.target.value, end])}
          slotProps={{ inputLabel: { shrink: true } }} />
        <TextField type="date" size="small" label="Sampai" value={end} onChange={(e) => e.target.value && setRange([start, e.target.value])}
          slotProps={{ inputLabel: { shrink: true } }} />
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', md: 'repeat(4, minmax(0,1fr))' }, mb: 2 }}>
        <StatCard label="Total waktu" value={data ? duration(total) : '–'} tone="blue" />
        <StatCard label="Jumlah sesi" value={data ? data.sessions.length : '–'} tone="lavender" />
        <StatCard label="Hari aktif" value={data ? activeDays : '–'} tone="blue" />
        <StatCard label="Rata-rata / hari aktif" value={data ? duration(activeDays ? total / activeDays : 0) : '–'} tone="lavender" />
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: '360px minmax(0,1fr)' }, alignItems: 'start' }}>
        <Card sx={{ p: 2.25 }}>
          <Typography variant="h3" sx={{ mb: 1.5 }}>Per tugas</Typography>
          {!data && <Skeleton variant="rounded" height={120} />}
          {data && byTask.length === 0 && <Typography variant="body2" color="text.secondary">Belum ada waktu tercatat di rentang ini.</Typography>}
          {byTask.map((t) => (
            <Box key={t.title + t.seconds} sx={{ mb: 1.5 }}>
              <Box sx={{ display: 'flex', gap: 1, mb: 0.5 }}>
                <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0 }}>{t.title}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{duration(t.seconds)}</Typography>
              </Box>
              <Box sx={{ height: 8, borderRadius: 4, bgcolor: tones.blue.soft }}>
                <Box sx={{ height: '100%', borderRadius: 4, width: `${(t.seconds / max) * 100}%`, bgcolor: tones.blue.main }} />
              </Box>
            </Box>
          ))}
        </Card>

        <Card>
          <Box sx={{ p: 2.25, pb: 1 }}>
            <Typography variant="h3">Sesi kerja</Typography>
            <Typography variant="body2" color="text.secondary">{fmtShort(start)} – {fmtShort(end)}</Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Tanggal</TableCell><TableCell>Waktu</TableCell><TableCell>Tugas</TableCell><TableCell align="right">Durasi</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data && [...data.sessions].reverse().map((s, i) => (
                  <TableRow key={s.id ?? `run-${i}`} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap', textTransform: 'capitalize' }}>{fmtShort(s.date)}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {fmtTime(s.started_at)}–{s.ended_at ? fmtTime(s.ended_at) : 'kini'}
                    </TableCell>
                    <TableCell>
                      {s.title}
                      {s.manual && <Chip size="small" label="manual" sx={{ ml: 1, height: 20, bgcolor: tones.lavender.soft, color: tones.lavender.ink }} />}
                      {s.running && <Chip size="small" label="berjalan" sx={{ ml: 1, height: 20, bgcolor: tones.blue.soft, color: tones.blue.ink }} />}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{duration(s.seconds)}</TableCell>
                  </TableRow>
                ))}
                {data && data.sessions.length === 0 && (
                  <TableRow><TableCell colSpan={4} sx={{ color: 'text.secondary', py: 3 }}>Tidak ada sesi.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Box>
          </Box>
    </AppShell>
  );
}
