'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Avatar, Box, Button, ButtonBase, CircularProgress, Menu, MenuItem, Typography } from '@mui/material';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import { useAuth } from '@/lib/auth';
import { api, taskApi } from '@/lib/api';
import { clock, elapsed } from '@/lib/date';
import { useNow } from '@/lib/hooks';
import { tones } from '@/lib/theme';

const NAV = [
  { href: '/', label: 'Agenda' },
  { href: '/kalender', label: 'Kalender' },
  { href: '/log-waktu', label: 'Log waktu' },
];

function RunningPill() {
  const [run, setRun] = useState(null);
  const now = useNow(!!run);
  useEffect(() => {
    const load = () => api('/running/').then(setRun).catch(() => {});
    load();
    window.addEventListener('timer-change', load);
    window.addEventListener('data-change', load);
    return () => { window.removeEventListener('timer-change', load); window.removeEventListener('data-change', load); };
  }, []);
  if (!run) return null;
  const stop = async () => {
    await taskApi.stop(run.id);
    setRun(null);
    window.dispatchEvent(new Event('data-change'));
  };
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, bgcolor: tones.navy, color: '#fff', borderRadius: 99,
      pl: 2, pr: 0.75, py: 0.75, minWidth: 0, maxWidth: { xs: 'none', md: 420 } }}>
      <Typography noWrap sx={{ fontSize: 14, minWidth: 0, display: { xs: 'none', sm: 'block' } }}>{run.title}</Typography>
      <Typography sx={{ fontSize: 14, fontWeight: 700, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>
        {clock(elapsed(run.running_since, now))}
      </Typography>
      <Button onClick={stop} variant="contained" aria-label={`Hentikan ${run.title}`}
        sx={{ minHeight: 34, minWidth: 0, borderRadius: 99, px: { xs: 1, sm: 1.5 }, gap: 0.5, fontSize: 14 }}>
        <StopRoundedIcon fontSize="small" />
        <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>Berhenti</Box>
      </Button>
    </Box>
  );
}

export default function AppShell({ children }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [menuEl, setMenuEl] = useState(null);

  useEffect(() => { if (!loading && !user) router.replace('/login'); }, [loading, user, router]);

  if (loading || !user) {
    return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>;
  }
  const name = user.first_name || user.username;

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Box component="header" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: { xs: 1, sm: 2.5 },
        px: 'max(3vw, 16px)', py: 1.5, borderBottom: '1px solid', borderColor: 'divider', bgcolor: '#fff' }}>
        <Typography component={Link} href="/" sx={{ fontWeight: 800, fontSize: 20, color: 'text.primary', textDecoration: 'none',
          letterSpacing: '-.01em', mr: { sm: 1 } }}>
          TODO Apin
        </Typography>
        <Box component="nav" sx={{ display: 'flex', gap: 0.5, order: { xs: 3, sm: 0 }, width: { xs: '100%', sm: 'auto' } }}>
          {NAV.map((n) => {
            const on = pathname === n.href;
            return (
              <ButtonBase key={n.href} component={Link} href={n.href} aria-current={on ? 'page' : undefined}
                sx={{ px: 1.75, minHeight: 40, borderRadius: 99, fontSize: 15, fontWeight: on ? 700 : 500,
                  color: on ? tones.blue.ink : 'text.secondary', bgcolor: on ? tones.blue.soft : 'transparent',
                  '&:hover': { bgcolor: on ? tones.blue.soft : tones.soft } }}>
                {n.label}
              </ButtonBase>
            );
          })}
        </Box>
        <Box sx={{ ml: 'auto', display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
          <RunningPill />
          <ButtonBase onClick={(e) => setMenuEl(e.currentTarget)} aria-label="Menu akun" sx={{ borderRadius: 99 }}>
            <Avatar sx={{ width: 38, height: 38, bgcolor: tones.lavender.soft, color: tones.lavender.ink, fontWeight: 800, fontSize: 16 }}>
              {name[0]?.toUpperCase()}
            </Avatar>
          </ButtonBase>
          <Menu anchorEl={menuEl} open={!!menuEl} onClose={() => setMenuEl(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
            <MenuItem disabled sx={{ opacity: '1 !important' }}>
              <Box><Typography sx={{ fontWeight: 600 }}>{name}</Typography>
                <Typography variant="body2" color="text.secondary">{user.email || user.username}</Typography></Box>
            </MenuItem>
            <MenuItem onClick={async () => { setMenuEl(null); await logout(); router.replace('/login'); }}>Keluar</MenuItem>
          </Menu>
        </Box>
      </Box>
      <Box component="main" sx={{ flex: 1, display: 'flex', flexDirection: 'column' }}>{children}</Box>
    </Box>
  );
}
