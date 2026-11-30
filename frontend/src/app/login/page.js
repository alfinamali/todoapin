'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Box, Button, Card, Link, TextField, Typography } from '@mui/material';
import EventNoteRoundedIcon from '@mui/icons-material/EventNoteRounded';
import { useAuth } from '@/lib/auth';
import { tones } from '@/lib/theme';

export default function LoginPage() {
  const { user, login, register } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ username: '', password: '', first_name: '', email: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) router.replace('/'); }, [user, router]);

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      if (mode === 'login') await login(f.username, f.password);
      else await register(f);
      router.replace('/');
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2,
      background: `radial-gradient(circle at 20% 10%, ${tones.blue.soft}, transparent 45%), radial-gradient(circle at 85% 90%, ${tones.lavender.soft}, transparent 45%), #F4F7FD` }}>
      <Card sx={{ width: '100%', maxWidth: 400, p: { xs: 3, sm: 4 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
          <Box sx={{ width: 44, height: 44, borderRadius: 2.5, display: 'grid', placeItems: 'center', color: '#fff',
            background: `linear-gradient(135deg, ${tones.blue.main}, ${tones.lavender.main})` }}>
            <EventNoteRoundedIcon />
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 700, fontSize: 18 }}>Agenda Kerja</Typography>
            <Typography variant="body2" color="text.secondary">{mode === 'login' ? 'Masuk ke akun Anda' : 'Buat akun baru'}</Typography>
          </Box>
        </Box>
        <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
          {err && <Alert severity="error">{err}</Alert>}
          {mode === 'register' && <TextField label="Nama" value={f.first_name} onChange={set('first_name')} />}
          <TextField label="Username" value={f.username} onChange={set('username')} autoComplete="username" required autoFocus />
          {mode === 'register' && <TextField label="Email" type="email" value={f.email} onChange={set('email')} />}
          <TextField label="Password" type="password" value={f.password} onChange={set('password')} required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            helperText={mode === 'register' ? 'Minimal 8 karakter' : ' '} />
          <Button type="submit" variant="contained" size="large" disabled={busy}>{mode === 'login' ? 'Masuk' : 'Daftar'}</Button>
          <Typography variant="body2" color="text.secondary" align="center">
            {mode === 'login' ? 'Belum punya akun? ' : 'Sudah punya akun? '}
            <Link component="button" type="button" onClick={() => { setErr(''); setMode(mode === 'login' ? 'register' : 'login'); }}>
              {mode === 'login' ? 'Daftar' : 'Masuk'}
            </Link>
          </Typography>
        </Box>
      </Card>
    </Box>
  );
}
