import '@fontsource-variable/schibsted-grotesk';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v16-appRouter';
import Providers from './providers';

export const metadata = {
  title: 'TODO Apin',
  description: 'To-do list kalender dengan rutinitas, subtugas, carry-over, dan log waktu',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>
        <AppRouterCacheProvider>
          <Providers>{children}</Providers>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
