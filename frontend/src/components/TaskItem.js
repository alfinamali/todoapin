'use client';
import { useState } from 'react';
import {
  Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, LinearProgress, TextField, Typography,
} from '@mui/material';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { ensureTask, taskApi } from '@/lib/api';
import { clock, duration, elapsed, fmtShort, fmtTime, todayIso } from '@/lib/date';
import { tones } from '@/lib/theme';

const Tag = ({ tone, children }) => (
  <Box component="span" sx={{ borderRadius: '6px', px: 0.75, bgcolor: tones[tone].soft, color: tones[tone].ink }}>{children}</Box>
);

const smallBtn = {
  minHeight: 40, borderRadius: '9px', border: '1px solid', borderColor: 'divider', bgcolor: '#fff', color: 'text.primary',
  px: 1.5, fontSize: 14, fontWeight: 500, '&:hover': { bgcolor: tones.soft, borderColor: 'divider' },
};

export default function TaskItem({ item, day, now, onChanged, onError }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(item.title);
  const [sub, setSub] = useState('');
  const [mins, setMins] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = async (fn, timer = false) => {
    setBusy(true);
    try {
      const task = await ensureTask(item);
      await fn(task);
      if (timer) window.dispatchEvent(new Event('timer-change'));
      await onChanged();
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const st = item.status;
  const running = !!item.running_since;
  const live = running ? elapsed(item.running_since, now) : 0;
  // Angka dari server dihitung saat data diambil; tambahkan selisih sejak itu agar timer jalan mulus.
  const drift = running ? Math.max(0, (now - (item._fetchedAt || now)) / 1000) : 0;
  const todaySec = item.today_seconds + (day === todayIso() ? drift : 0);
  const totalSec = item.total_seconds + drift;
  const subDone = item.subtasks.filter((s) => s.done).length;
  const isDone = st === 'done';

  const saveTitle = () => {
    setEditing(false);
    const v = title.trim();
    if (v && v !== item.title) run((t) => taskApi.update(t.id, { title: v }));
    else setTitle(item.title);
  };

  return (
    <Box component="li" sx={{ listStyle: 'none', border: '1px solid', borderColor: running ? tones.blue.main : 'divider',
      borderRadius: '14px', overflow: 'hidden', bgcolor: '#fff', opacity: st === 'skipped' ? 0.6 : 1,
      boxShadow: running ? `0 0 0 1px ${tones.blue.main}` : 'none' }}>
      {busy && <LinearProgress sx={{ height: 2 }} />}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, p: '10px 10px 10px 12px' }}>
        <ButtonBase onClick={() => run((t) => taskApi.toggle(t.id, day), true)} disabled={busy || st === 'skipped'}
          aria-pressed={isDone} aria-label={isDone ? 'Batal selesai' : 'Tandai selesai'}
          sx={{ flex: 'none', width: 30, height: 30, borderRadius: '9px', border: '2px solid',
            borderStyle: st === 'carried' ? 'dashed' : 'solid',
            borderColor: isDone ? tones.blue.main : st === 'carried' ? tones.rose.main : '#A7B3C7',
            bgcolor: isDone ? tones.blue.main : 'transparent', color: '#fff' }}>
          {isDone && <CheckRoundedIcon sx={{ fontSize: 18 }} />}
        </ButtonBase>

        <Box role="button" tabIndex={0} aria-expanded={open} onClick={() => !editing && setOpen(!open)}
          onKeyDown={(e) => { if (!editing && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setOpen(!open); } }}
          sx={{ flex: 1, minWidth: 0, minHeight: 44, display: 'flex', flexDirection: 'column', justifyContent: 'center', cursor: 'pointer',
            '&:focus-visible': { outline: `3px solid ${tones.blue.main}`, outlineOffset: 2, borderRadius: 1 } }}>
          {editing ? (
            <TextField size="small" fullWidth autoFocus value={title} onChange={(e) => setTitle(e.target.value)}
              onClick={(e) => e.stopPropagation()} onBlur={saveTitle}
              onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') saveTitle(); if (e.key === 'Escape') { setTitle(item.title); setEditing(false); } }}
              slotProps={{ htmlInput: { maxLength: 200, 'aria-label': 'Ubah judul' } }} />
          ) : (
            <Typography sx={{ fontWeight: 600, fontSize: 16, overflowWrap: 'anywhere',
              textDecoration: isDone || st === 'skipped' ? 'line-through' : 'none', color: isDone ? 'text.secondary' : 'text.primary' }}>
              {item.title}
            </Typography>
          )}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: '4px 10px', fontSize: 13, color: 'text.secondary', mt: 0.25 }}>
            {item.routine_id && <Tag tone="lavender">Rutin</Tag>}
            {item.carried_from && <Tag tone="rose">Lanjutan dari {fmtShort(item.carried_from)} · hari ke-{item.day_number}</Tag>}
            {st === 'carried' && <span>{item.done ? `Selesai ${fmtShort(item.done_date)}` : 'Dilanjutkan ke hari berikutnya'}</span>}
            {st === 'skipped' && <span>Dilewati</span>}
            {item.subtasks.length > 0 && <span>{subDone}/{item.subtasks.length} subtugas</span>}
            {totalSec > 0 && <span>total {duration(totalSec)}</span>}
          </Box>
        </Box>

        <ButtonBase onClick={() => run((t) => (running ? taskApi.stop(t.id) : taskApi.start(t.id)), true)}
          disabled={busy || st === 'skipped'} aria-label={running ? 'Hentikan timer' : 'Mulai timer'}
          sx={{ flex: 'none', minHeight: 44, px: { xs: 1.25, sm: 1.5 }, gap: 1, borderRadius: '10px', border: '1px solid',
            borderColor: running ? tones.blue.main : 'divider', bgcolor: running ? tones.blue.main : '#fff', color: running ? '#fff' : 'text.primary',
            fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap',
            '&:hover': { bgcolor: running ? tones.blue.ink : tones.soft },
            '@media (prefers-reduced-motion: no-preference)': running ? { '& svg': { animation: 'akPulse 1.6s ease-in-out infinite' } } : {},
            '@keyframes akPulse': { '50%': { opacity: 0.35 } } }}>
          {running ? <StopRoundedIcon fontSize="small" /> : <PlayArrowRoundedIcon fontSize="small" />}
          {running ? clock(day === todayIso() ? todaySec : live)
            : todaySec > 0 ? clock(todaySec) : <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Mulai</Box>}
        </ButtonBase>
      </Box>

      {open && (
        <Box sx={{ borderTop: '1px solid', borderColor: 'divider', bgcolor: tones.soft, p: { xs: '12px 14px 14px', sm: '12px 14px 14px 54px' },
          display: 'grid', gap: 1.75 }}>
          <Box>
            <Typography sx={{ fontSize: 13, fontWeight: 600, color: 'text.secondary', mb: 0.5 }}>Subtugas</Typography>
            {item.subtasks.map((s, i) => (
              <Box key={s.id ?? i} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ButtonBase aria-pressed={s.done} disabled={busy}
                  onClick={() => run((t) => taskApi.updateSubtask(t.subtasks[i].id, { done: !s.done }))}
                  sx={{ flex: 1, minHeight: 40, justifyContent: 'flex-start', gap: 1.25, textAlign: 'left', fontSize: 15,
                    color: s.done ? 'text.secondary' : 'text.primary', textDecoration: s.done ? 'line-through' : 'none' }}>
                  <Box sx={{ flex: 'none', width: 18, height: 18, borderRadius: '5px', border: '2px solid',
                    borderColor: s.done ? tones.blue.main : '#A7B3C7', bgcolor: s.done ? tones.blue.main : 'transparent',
                    display: 'grid', placeItems: 'center', color: '#fff' }}>
                    {s.done && <CheckRoundedIcon sx={{ fontSize: 13 }} />}
                  </Box>
                  <span>{s.title}</span>
                </ButtonBase>
                <IconButton size="small" aria-label="Hapus subtugas" disabled={busy}
                  onClick={() => run((t) => taskApi.removeSubtask(t.subtasks[i].id))} sx={{ color: 'text.secondary', '&:hover': { color: tones.rose.main } }}>
                  <CloseRoundedIcon fontSize="small" />
                </IconButton>
              </Box>
            ))}
            <Box component="form" sx={{ display: 'flex', gap: 0.75, mt: 0.5 }}
              onSubmit={(e) => { e.preventDefault(); const v = sub.trim(); if (!v) return; setSub(''); run((t) => taskApi.addSubtask(t.id, v)); }}>
              <TextField size="small" fullWidth placeholder="Tambah subtugas…" value={sub} onChange={(e) => setSub(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 200, 'aria-label': 'Subtugas baru' } }} />
              <Button type="submit" disabled={busy} sx={smallBtn}>Tambah</Button>
            </Box>
          </Box>

          <Box>
            <Typography sx={{ fontSize: 13, fontWeight: 600, color: 'text.secondary', mb: 0.5 }}>
              Log pengerjaan · hari ini {duration(todaySec)} · total {duration(totalSec)}
            </Typography>
            {running && <LogRow label={`${fmtShort(item.running_since)} ${fmtTime(item.running_since)}–sekarang`} value={clock(live)} />}
            {[...item.logs].reverse().map((l) => (
              <LogRow key={l.id} label={`${fmtShort(l.started_at)} ${fmtTime(l.started_at)}–${fmtTime(l.ended_at)}${l.manual ? ' · manual' : ''}`}
                value={duration(l.seconds)} onDelete={() => run(() => taskApi.removeLog(l.id))} />
            ))}
            {!running && item.logs.length === 0 && (
              <Typography sx={{ fontSize: 14, color: 'text.secondary', py: 0.5 }}>Belum ada log. Tekan Mulai untuk menghitung waktu.</Typography>
            )}
            <Box component="form" sx={{ display: 'flex', gap: 0.75, mt: 0.5 }}
              onSubmit={(e) => { e.preventDefault(); const m = Math.round(+mins); if (!m) return; setMins(''); run((t) => taskApi.addLog(t.id, m, day)); }}>
              <TextField size="small" type="number" placeholder="menit" value={mins} onChange={(e) => setMins(e.target.value)}
                sx={{ width: 100 }} slotProps={{ htmlInput: { min: 1, max: 1440, 'aria-label': 'Menit' } }} />
              <Button type="submit" disabled={busy} sx={smallBtn}>Catat manual</Button>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}>
            <Button sx={smallBtn} onClick={() => { setTitle(item.title); setEditing(true); }}>Ubah judul</Button>
            {item.routine_id ? (
              <Button sx={smallBtn} disabled={busy} onClick={() => run((t) => taskApi.skip(t.id), true)}>
                {item.skipped ? 'Batal lewati' : 'Lewati hari ini'}
              </Button>
            ) : (
              <>
                <Button sx={smallBtn} disabled={busy} aria-pressed={item.carry_over}
                  onClick={() => run((t) => taskApi.update(t.id, { carry_over: !item.carry_over }))}>
                  Lanjut otomatis: {item.carry_over ? 'aktif' : 'mati'}
                </Button>
                <Box component="label" sx={{ ...smallBtn, display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
                  Pindah ke
                  <Box component="input" type="date" value={item.date}
                    onChange={(e) => e.target.value && run((t) => taskApi.update(t.id, { date: e.target.value }))}
                    sx={{ border: 0, bgcolor: 'transparent', font: 'inherit', fontSize: 14, minHeight: 36, color: 'inherit' }} />
                </Box>
                <Button sx={{ ...smallBtn, color: tones.rose.ink }} onClick={() => setConfirm(true)}>Hapus</Button>
              </>
            )}
          </Box>
        </Box>
      )}

      <Dialog open={confirm} onClose={() => setConfirm(false)}>
        <DialogTitle sx={{ fontWeight: 800 }}>Hapus tugas?</DialogTitle>
        <DialogContent>
          <Typography>“{item.title}” beserta subtugas dan log waktunya akan dihapus permanen.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(false)}>Batal</Button>
          <Button color="error" variant="contained" onClick={() => { setConfirm(false); run((t) => taskApi.remove(t.id), true); }}>Hapus</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function LogRow({ label, value, onDelete }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minHeight: 36, fontSize: 14 }}>
      <Box sx={{ flex: 1, color: 'text.secondary' }}>{label}</Box>
      <Box sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{value}</Box>
      {onDelete ? (
        <IconButton size="small" aria-label="Hapus log" onClick={onDelete} sx={{ color: 'text.secondary', '&:hover': { color: tones.rose.main } }}>
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      ) : <Box sx={{ width: 34 }} />}
    </Box>
  );
}
