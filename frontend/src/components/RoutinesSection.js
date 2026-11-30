'use client';
import { useCallback, useEffect, useState } from 'react';
import { Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, TextField, Typography } from '@mui/material';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { routineApi } from '@/lib/api';
import { WEEKDAYS, fmtShort, todayIso } from '@/lib/date';
import { tones } from '@/lib/theme';

const chip = (on) => ({
  minHeight: 36, minWidth: 44, px: 1.5, borderRadius: 99, fontSize: 14, border: '1px solid',
  borderColor: on ? tones.blue.main : 'divider', bgcolor: on ? tones.blue.main : '#fff', color: on ? '#fff' : 'text.primary',
});
const btn = {
  minHeight: 40, borderRadius: '9px', border: '1px solid', borderColor: 'divider', bgcolor: '#fff', color: 'text.primary',
  px: 1.5, fontSize: 14, fontWeight: 500, '&:hover': { bgcolor: tones.soft },
};

// Daftar rutinitas yang bisa dilipat, di bawah lembar hari (seperti prototipe)
export default function RoutinesSection({ onChanged, onError, onToast }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(null);
  const [del, setDel] = useState(null);

  const load = useCallback(() => routineApi.list().then(setList).catch((e) => onError(e.message)), [onError]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    window.addEventListener('data-change', load);
    return () => window.removeEventListener('data-change', load);
  }, [load]);

  const act = async (fn, msg) => {
    try { await fn(); if (msg) onToast(msg); await load(); await onChanged(); }
    catch (e) { onError(e.message); }
  };
  const today = todayIso();

  return (
    <Box sx={{ mt: 4.25 }}>
      <ButtonBase onClick={() => setOpen(!open)} aria-expanded={open}
        sx={{ fontSize: 20, fontWeight: 800, gap: 1, minHeight: 44, color: 'text.primary' }}>
        <ChevronRightRoundedIcon sx={{ transition: 'transform .2s', transform: open ? 'rotate(90deg)' : 'none' }} />
        Rutinitas
        {list?.length ? <Typography component="span" sx={{ fontSize: 14, color: 'text.secondary' }}>({list.length})</Typography> : null}
      </ButtonBase>
      {open && (
        <Box component="ul" sx={{ listStyle: 'none', m: '8px 0 0', p: 0, display: 'grid', gap: 1.25 }}>
          {list?.length === 0 && (
            <Typography component="li" sx={{ color: 'text.secondary', fontSize: 14 }}>
              Belum ada rutinitas. Pilih “Tiap hari kerja” saat menambah tugas.
            </Typography>
          )}
          {list?.map((r) => {
            const ended = r.end_date && r.end_date < today;
            return (
              <Box component="li" key={r.id} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: '14px', p: '12px 14px',
                display: 'grid', gap: 1.25, opacity: ended ? 0.65 : 1 }}>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '6px 12px', alignItems: 'baseline' }}>
                  <Typography sx={{ fontWeight: 700, fontSize: 16 }}>{r.title}</Typography>
                  <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
                    mulai {fmtShort(r.start_date)}{r.end_date ? ` · berakhir ${fmtShort(r.end_date)}` : ''}
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                  {WEEKDAYS.map((w) => {
                    const on = r.weekdays.includes(w.v);
                    return (
                      <ButtonBase key={w.v} aria-pressed={on} sx={chip(on)}
                        onClick={() => {
                          const next = on ? r.weekdays.filter((x) => x !== w.v) : [...r.weekdays, w.v];
                          if (next.length) act(() => routineApi.update(r.id, { weekdays: next }));
                        }}>
                        {w.label}
                      </ButtonBase>
                    );
                  })}
                </Box>
                {r.subtask_template.length > 0 && (
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                    {r.subtask_template.map((s, i) => (
                      <Box key={i} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, border: '1px solid', borderColor: 'divider',
                        borderRadius: 99, pl: 1.5, pr: 0.25, minHeight: 36, fontSize: 14 }}>
                        {s}
                        <IconButton size="small" aria-label={`Hapus subtugas templat ${s}`}
                          onClick={() => act(() => routineApi.update(r.id, { subtask_template: r.subtask_template.filter((_, k) => k !== i) }))}>
                          <CloseRoundedIcon sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Box>
                    ))}
                  </Box>
                )}
                <SubAdder onAdd={(v) => act(() => routineApi.update(r.id, { subtask_template: [...r.subtask_template, v] }))} />
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                  {r.end_date
                    ? <Button sx={btn} onClick={() => act(() => routineApi.resume(r.id), 'Rutinitas aktif lagi')}>Aktifkan lagi</Button>
                    : <Button sx={btn} onClick={() => act(() => routineApi.end(r.id), 'Rutinitas tidak muncul lagi mulai hari ini')}>Akhiri mulai hari ini</Button>}
                  <Button sx={{ ...btn, color: tones.rose.ink }} onClick={() => setDel(r)}>Hapus rutinitas</Button>
                </Box>
              </Box>
            );
          })}
        </Box>
      )}

      <Dialog open={!!del} onClose={() => setDel(null)}>
        <DialogTitle sx={{ fontWeight: 800 }}>Hapus rutinitas?</DialogTitle>
        <DialogContent>
          <Typography>“{del?.title}” tidak akan muncul lagi. Hari yang sudah dikerjakan (subtugas & log waktu) tetap tersimpan.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDel(null)}>Batal</Button>
          <Button color="error" variant="contained" onClick={() => { const r = del; setDel(null); act(() => routineApi.remove(r.id), 'Rutinitas dihapus'); }}>
            Hapus
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function SubAdder({ onAdd }) {
  const [v, setV] = useState('');
  return (
    <Box component="form" sx={{ display: 'flex', gap: 0.75 }} onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onAdd(v.trim()); setV(''); } }}>
      <TextField size="small" fullWidth value={v} onChange={(e) => setV(e.target.value)}
        placeholder="Subtugas templat (berlaku untuk hari yang belum dimulai)…"
        slotProps={{ htmlInput: { maxLength: 200, 'aria-label': 'Subtugas templat baru' } }} />
      <Button type="submit" sx={btn}>Tambah</Button>
    </Box>
  );
}
