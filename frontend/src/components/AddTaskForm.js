'use client';
import { useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, MenuItem, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { routineApi, taskApi } from '@/lib/api';
import { WEEKDAYS, dayjs, fmtShort, todayIso } from '@/lib/date';
import { tones } from '@/lib/theme';

const REPEAT = { wk: [0, 1, 2, 3, 4], all: [0, 1, 2, 3, 4, 5, 6] };

export default function AddTaskForm({ day, onAdded, onError }) {
  const [text, setText] = useState('');
  const [repeat, setRepeat] = useState('');
  const [days, setDays] = useState([0, 1, 2, 3, 4]);
  const [carry, setCarry] = useState(true);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    let title = text.trim();
    if (!title) return;
    let subs = [];
    const ci = title.indexOf(':');
    if (ci > 0) {
      subs = title.slice(ci + 1).split(',').map((s) => s.trim()).filter(Boolean);
      title = title.slice(0, ci).trim();
    }
    setBusy(true);
    try {
      if (repeat) {
        const weekdays = REPEAT[repeat] || days;
        if (!weekdays.length) throw new Error('Pilih minimal satu hari.');
        await routineApi.create({ title, weekdays, start_date: day, subtask_template: subs });
        onAdded(`Rutinitas dibuat: ${weekdays.map((d) => WEEKDAYS[d].label).join(', ')}`);
      } else {
        await taskApi.create({ title, date: day, carry_over: carry, subtasks: subs });
        onAdded('Tugas ditambahkan');
      }
      setText('');
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const label = day === todayIso() ? 'hari ini' : fmtShort(day);
  const weekdayOfDay = (dayjs(day).day() + 6) % 7;

  return (
    <Box component="form" onSubmit={submit} autoComplete="off" sx={{ bgcolor: tones.soft, borderRadius: '14px', p: 1.5, mb: 2.75 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <TextField value={text} onChange={(e) => setText(e.target.value)} placeholder={`Tambah tugas untuk ${label}…`}
          sx={{ flex: '1 1 240px', '& .MuiOutlinedInput-root': { minHeight: 46 } }}
          slotProps={{ htmlInput: { maxLength: 400, 'aria-label': 'Judul tugas', style: { paddingBlock: 11 } } }} />
        <TextField select value={repeat} onChange={(e) => setRepeat(e.target.value)} sx={{ flex: '0 1 230px', minWidth: 180 }}
          slotProps={{ select: { displayEmpty: true, SelectDisplayProps: { style: { paddingBlock: 11 } } }, htmlInput: { 'aria-label': 'Pengulangan' } }}>
          <MenuItem value="">Sekali</MenuItem>
          <MenuItem value="wk">Tiap hari kerja (Sen–Jum)</MenuItem>
          <MenuItem value="all">Tiap hari</MenuItem>
          <MenuItem value="cus">Pilih hari…</MenuItem>
        </TextField>
        <Button type="submit" disabled={busy || !text.trim()}
          sx={{ minHeight: 46, px: 2.25, bgcolor: tones.ink, color: '#fff', '&:hover': { bgcolor: tones.navy },
            '&.Mui-disabled': { bgcolor: '#C9D2E1', color: '#fff' } }}>
          Tambah
        </Button>
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px', mt: 1.25, fontSize: 14, color: 'text.secondary' }}>
        {repeat === 'cus' && (
          <ToggleButtonGroup size="small" value={days} onChange={(_, v) => setDays(v)} aria-label="Hari rutinitas"
            sx={{ flexWrap: 'wrap', gap: 0.75, '& .MuiToggleButton-root': { borderRadius: '99px !important', border: '1px solid !important',
              borderColor: `${tones.line} !important`, bgcolor: '#fff', minHeight: 36, px: 1.5 },
              '& .MuiToggleButton-root.Mui-selected': { bgcolor: tones.blue.main, color: '#fff', borderColor: `${tones.blue.main} !important` } }}>
            {WEEKDAYS.map((w) => <ToggleButton key={w.v} value={w.v}>{w.label}</ToggleButton>)}
          </ToggleButtonGroup>
        )}
        {!repeat && (
          <FormControlLabel sx={{ m: 0, gap: 0.5 }}
            label={<Typography sx={{ fontSize: 14, color: 'text.secondary' }}>Lanjut ke hari berikutnya bila belum selesai</Typography>}
            control={<Checkbox size="small" checked={carry} onChange={(e) => setCarry(e.target.checked)} sx={{ p: 0.5 }} />} />
        )}
        {repeat && !(REPEAT[repeat] || days).includes(weekdayOfDay) && (
          <span style={{ color: tones.rose.ink }}>Rutinitas tidak muncul di {label} karena harinya tidak dipilih.</span>
        )}
        <span>Subtugas bisa ditulis setelah tanda “:” dipisah koma — mis. <i>Laporan: data, grafik, kirim</i></span>
      </Box>
    </Box>
  );
}
