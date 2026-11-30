'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Box, Button, ButtonBase, IconButton, Skeleton, Stack, Typography } from '@mui/material';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';
import { dayjs, fmtLong } from '@/lib/date';
import { tones } from '@/lib/theme';

const HEAD = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const STATUS = {
  done: { bg: '#EEF1F6', fg: tones.muted },
  carried: { bg: tones.rose.soft, fg: tones.rose.ink },
  open: { bg: tones.blue.soft, fg: tones.blue.ink },
};

export default function CalendarPage() {
  const router = useRouter();
  const [month, setMonth] = useState(dayjs().format('YYYY-MM'));
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    setData(null);
    api('/calendar/', { query: { month } }).then(setData).catch((e) => setErr(e.message));
  }, [month]);

  const m = dayjs(`${month}-01`);
  const days = data?.days || [];
  const inMonth = days.filter((d) => d.in_month);
  const total = inMonth.reduce((a, d) => a + d.total, 0);
  const done = inMonth.reduce((a, d) => a + d.done, 0);

  return (
    <AppShell>
      <Box sx={{ p: { xs: 2, md: '26px clamp(16px, 3.5vw, 48px) 48px' }, maxWidth: 1400, width: '100%', mx: 'auto' }}>
      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}
      <Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 2 }}>
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <Typography variant="h1" sx={{ textTransform: 'capitalize' }}>{m.format('MMMM YYYY')}</Typography>
            <Typography sx={{ mt: 0.75, color: 'text.secondary' }}>{done} dari {total} item tugas selesai bulan ini</Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <IconButton aria-label="Bulan sebelumnya" onClick={() => setMonth(m.subtract(1, 'month').format('YYYY-MM'))}
              sx={{ border: '1px solid', borderColor: 'divider' }}><ChevronLeftRoundedIcon /></IconButton>
            <Button variant="outlined" onClick={() => setMonth(dayjs().format('YYYY-MM'))}>Bulan ini</Button>
            <IconButton aria-label="Bulan berikutnya" onClick={() => setMonth(m.add(1, 'month').format('YYYY-MM'))}
              sx={{ border: '1px solid', borderColor: 'divider' }}><ChevronRightRoundedIcon /></IconButton>
          </Stack>
        </Box>

        <Box sx={{ overflowX: 'auto' }}>
          <Box sx={{ minWidth: 720, display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))',
            border: '1px solid', borderColor: 'divider', borderRadius: '14px', overflow: 'hidden' }}>
            {HEAD.map((h, i) => (
              <Typography key={h} variant="caption" sx={{ p: 1, fontSize: 13, fontWeight: 600, color: tones.ink,
                bgcolor: tones.blue.block, borderBottom: '1px solid', borderColor: 'divider' }}>{h}</Typography>
            ))}
            {!data && Array.from({ length: 35 }).map((_, i) => (
              <Box key={i} sx={{ p: 1, minHeight: 118, borderTop: '1px solid', borderColor: 'divider' }}>
                <Skeleton width={20} /><Skeleton /><Skeleton width="70%" />
              </Box>
            ))}
            {days.map((d, i) => {
              const isToday = d.date === data.today;
              return (
                <ButtonBase key={d.date} onClick={() => router.push(`/?date=${d.date}`)} aria-label={fmtLong(d.date)}
                  sx={{ display: 'flex', flexDirection: 'column', alignItems: 'stretch', justifyContent: 'flex-start', textAlign: 'left', p: 1, minHeight: 118, minWidth: 0, opacity: d.in_month ? 1 : 0.45,
                    borderTop: i >= 7 ? '1px solid' : 0, borderLeft: i % 7 ? '1px solid' : 0, borderColor: 'divider',
                    bgcolor: i % 7 >= 5 ? tones.soft : 'background.paper', '&:hover': { bgcolor: tones.blue.soft } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.75 }}>
                    <Box sx={{ width: 26, height: 26, borderRadius: '50%', display: 'grid', placeItems: 'center',
                      bgcolor: isToday ? tones.blue.main : 'transparent', color: isToday ? '#fff' : 'text.primary',
                      fontWeight: 600, fontSize: 13 }}>{dayjs(d.date).date()}</Box>
                    {d.total > 0 && (
                      <Typography variant="caption" sx={{ ml: 'auto', color: d.missed ? tones.rose.ink : 'text.secondary',
                        fontWeight: 600 }}>{d.done}/{d.total}</Typography>
                    )}
                  </Box>
                  <Stack spacing={0.5}>
                    {d.items.slice(0, 3).map((it, k) => (
                      <Typography key={k} noWrap sx={{ fontSize: 12, px: 0.75, py: 0.25, borderRadius: 1,
                        bgcolor: STATUS[it.status].bg, color: STATUS[it.status].fg,
                        textDecoration: it.status === 'done' ? 'line-through' : 'none',
                        borderLeft: it.routine ? `3px solid ${tones.lavender.main}` : 'none' }}>{it.title}</Typography>
                    ))}
                    {d.items.length > 3 && (
                      <Typography sx={{ fontSize: 12, color: 'text.secondary', px: 0.75 }}>+{d.items.length - 3} lainnya</Typography>
                    )}
                  </Stack>
                </ButtonBase>
              );
            })}
          </Box>
        </Box>
        <Stack direction="row" spacing={2} useFlexGap sx={{ mt: 1.5, flexWrap: 'wrap' }}>
          {[['open', 'Terbuka'], ['carried', 'Dilanjutkan'], ['done', 'Selesai']].map(([k, l]) => (
            <Box key={k} sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Box sx={{ width: 12, height: 12, borderRadius: 0.75, bgcolor: STATUS[k].bg, border: `1px solid ${STATUS[k].fg}33` }} />
              <Typography variant="caption" color="text.secondary">{l}</Typography>
            </Box>
          ))}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
            <Box sx={{ width: 3, height: 12, bgcolor: tones.lavender.main }} />
            <Typography variant="caption" color="text.secondary">Rutinitas</Typography>
          </Box>
        </Stack>
      </Box>
          </Box>
    </AppShell>
  );
}
