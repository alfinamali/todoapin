'use client';
import { Box, ButtonBase, Typography } from '@mui/material';
import { dayjs, duration, elapsed, fmtLong, fmtShort, fmtTime } from '@/lib/date';
import { tones } from '@/lib/theme';

// "Slip" log waktu (lavender pastel): jam per hari dalam minggu + sesi di hari terpilih
export default function WeekLogCard({ data, selected, onSelect, now }) {
  const live = (s) => (s.running ? elapsed(s.started_at, now) : s.seconds);
  const days = (data?.days || []).map((d) => ({
    ...d,
    seconds: d.seconds + (data.sessions || []).filter((s) => s.running && s.date === d.date).reduce((a, s) => a + live(s) - s.seconds, 0),
  }));
  const max = Math.max(3600, ...days.map((d) => d.seconds));
  const weekTotal = days.reduce((a, d) => a + d.seconds, 0);
  const sessions = data?.sessions || [];
  const dayTotal = sessions.reduce((a, s) => a + live(s), 0);
  const c = tones.lavender;

  return (
    <Box component="section" aria-label="Log waktu" sx={{ bgcolor: c.block, color: tones.ink, p: '22px 20px 28px', flex: 1 }}>
      <Typography variant="h3">Log waktu</Typography>
      <Typography sx={{ fontSize: 14, color: tones.muted, mb: 1.75 }}>
        {data ? `Minggu ${fmtShort(data.start)} – ${fmtShort(data.end)}: ${duration(weekTotal)}` : 'Memuat…'}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: '6px', alignItems: 'end', height: 120, mb: 0.75 }}>
        {days.map((d) => {
          const sel = d.date === selected;
          return (
            <ButtonBase key={d.date} onClick={() => onSelect(d.date)} aria-label={`${fmtLong(d.date)}: ${duration(d.seconds)}`}
              sx={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'stretch', gap: 0.5 }}>
              <Typography sx={{ fontSize: 12, textAlign: 'center', whiteSpace: 'nowrap', minHeight: 14 }}>
                {d.seconds >= 180 ? `${(d.seconds / 3600).toFixed(1)}j` : ''}
              </Typography>
              <Box sx={{ minHeight: 3, height: `${Math.round((d.seconds / max) * 100)}%`, borderRadius: '5px 5px 2px 2px',
                bgcolor: sel ? tones.blue.main : c.bar, transition: 'height .3s' }} />
            </ButtonBase>
          );
        })}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: '6px', mb: 2.25 }}>
        {days.map((d) => (
          <Typography key={d.date} align="center" sx={{ fontSize: 12, textTransform: 'capitalize',
            fontWeight: d.date === selected ? 700 : 400, color: d.date === selected ? tones.blue.ink : tones.muted }}>
            {dayjs(d.date).format('ddd')}
          </Typography>
        ))}
      </Box>
      <Typography sx={{ fontWeight: 800, fontSize: 16, mb: 1, textTransform: 'capitalize' }}>Sesi {fmtShort(selected)}</Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, borderTop: `1px solid ${c.bar}` }}>
        {sessions.length === 0 && (
          <Box component="li" sx={{ fontSize: 14, color: tones.muted, py: 1.25 }}>Belum ada waktu tercatat di hari ini.</Box>
        )}
        {sessions.map((s, i) => (
          <Box component="li" key={s.id ?? `run-${i}`} sx={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto', gap: 1.25,
            py: 1.1, borderBottom: `1px solid ${c.bar}`, fontSize: 14, alignItems: 'baseline' }}>
            <Box component="time" sx={{ whiteSpace: 'nowrap' }}>
              {fmtTime(s.started_at)}–{s.ended_at ? fmtTime(s.ended_at) : 'kini'}
            </Box>
            <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.title}</Box>
            <Box sx={{ fontWeight: 600, whiteSpace: 'nowrap', color: s.running ? tones.blue.ink : 'inherit' }}>
              {s.running ? 'berjalan' : duration(s.seconds)}
            </Box>
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, pt: 1.25, fontSize: 15 }}>
        <span>Total hari ini</span><span>{duration(dayTotal)}</span>
      </Box>
    </Box>
  );
}
