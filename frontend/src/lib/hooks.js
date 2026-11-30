'use client';
import { useEffect, useState } from 'react';

// Detak jam setiap detik saat `active` true — untuk timer yang berjalan.
export function useNow(active = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [active]);
  return now;
}
