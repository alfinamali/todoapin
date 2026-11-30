'use client';
import { Box, ButtonBase, IconButton, Typography } from '@mui/material';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { dayjs, fmtLong } from '@/lib/date';
import { tones } from '@/lib/theme';

const HEAD = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

// Blok kalender bulanan (biru pastel) — angka "selesai/total" dan bar progres per hari
export default function MiniCalendar({ month, data, selected, onSelect, onMonth }) {
  const m = dayjs(`${month}-01`);
  return (
    <Box component="section" aria-label="Kalender" sx={{ bgcolor: tones.blue.block, color: tones.ink, p: '22px 20px 24px' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1.75 }}>
        <Typography variant="h2" sx={{ flex: 1, textTransform: 'capitalize' }}>{m.format('MMMM YYYY')}</Typography>
        {[[-1, 'Bulan sebelumnya', <ChevronLeftRoundedIcon key="l" />], [1, 'Bulan berikutnya', <ChevronRightRoundedIcon key="r" />]].map(([d, label, icon]) => (
          <IconButton key={label} aria-label={label} onClick={() => onMonth(m.add(d, 'month').format('YYYY-MM'))}
            sx={{ width: 44, height: 44, bgcolor: 'rgba(255,255,255,.6)', color: tones.ink, '&:hover': { bgcolor: '#fff' } }}>
            {icon}
          </IconButton>
        ))}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', gap: '4px' }}>
        {HEAD.map((h) => (
          <Typography key={h} align="center" sx={{ fontSize: 13, color: tones.muted, pb: 0.5 }}>{h}</Typography>
        ))}
        {(data?.days || []).map((d, i) => {
          const sel = d.date === selected;
          const isToday = d.date === data.today;
          const weekend = i % 7 >= 5;
          const pct = d.total ? Math.round((d.done / d.total) * 100) : 0;
          return (
            <ButtonBase key={d.date} onClick={() => onSelect(d.date)} aria-current={sel ? 'date' : undefined}
              aria-label={`${fmtLong(d.date)}, ${d.done} dari ${d.total} selesai`}
              sx={{ position: 'relative', aspectRatio: '1 / 1', minHeight: 44, borderRadius: '9px', overflow: 'hidden',
                display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', p: '5px 6px',
                opacity: d.in_month ? 1 : 0.45,
                bgcolor: sel ? tones.blue.main : weekend ? 'rgba(255,255,255,.32)' : tones.blue.cell,
                color: sel ? '#fff' : tones.ink,
                boxShadow: isToday && !sel ? `inset 0 0 0 2px ${tones.blue.main}` : 'none',
                '&:hover': { bgcolor: sel ? tones.blue.main : '#fff' } }}>
              <Typography sx={{ fontWeight: 600, fontSize: 15, lineHeight: 1 }}>{dayjs(d.date).date()}</Typography>
              <Typography sx={{ fontSize: 12, lineHeight: 1, opacity: 0.85 }}>
                {d.total ? `${d.done}/${d.total}` : ''}
              </Typography>
              {d.total > 0 && (
                <Box sx={{ position: 'absolute', left: 0, bottom: 0, height: 4, width: `${pct}%`, borderRadius: '0 3px 0 0',
                  bgcolor: sel ? '#fff' : tones.blue.main }} />
              )}
              {d.missed && (
                <Box sx={{ position: 'absolute', top: 6, right: 6, width: 7, height: 7, borderRadius: '50%', bgcolor: tones.rose.main }} />
              )}
            </ButtonBase>
          );
        })}
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', mt: 1.75, fontSize: 13, color: tones.muted }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: tones.rose.main }} />ada tugas belum selesai
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Box sx={{ width: 14, height: 4, borderRadius: 2, bgcolor: tones.blue.main }} />progres hari itu
        </Box>
      </Box>
    </Box>
  );
}
