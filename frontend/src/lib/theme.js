'use client';
import { createTheme } from '@mui/material/styles';

/*
 * Konsep tampilan: "kotak planner meja" — blok kalender biru pastel, slip log waktu
 * lavender pastel, dan lembar hari berwarna putih. Satu warna utama (biru), satu
 * pendamping (lavender), dan aksen tajam (rose) untuk yang terlewat.
 */
export const tones = {
  ink: '#1B2740',
  muted: '#62708A',
  line: '#E2E8F3',
  soft: '#F3F6FD',
  blue: { main: '#4F80E1', soft: '#E4EDFC', ink: '#2F5FC0', block: '#DCE7FB', cell: 'rgba(255,255,255,.62)' },
  lavender: { main: '#8572E0', soft: '#ECE8FC', ink: '#4B3BA6', block: '#E9E5FB', bar: '#B3A7EE' },
  mint: { main: '#36A880', soft: '#DFF5EC', ink: '#1F7A5B' },
  peach: { main: '#E8954A', soft: '#FDEEDD', ink: '#A35A16' },
  rose: { main: '#E0677A', soft: '#FCE6EA', ink: '#B23A50' },
  navy: '#22345C',
};

const font = '"Schibsted Grotesk Variable", "Schibsted Grotesk", system-ui, sans-serif';

const theme = createTheme({
  cssVariables: true,
  palette: {
    mode: 'light',
    primary: { main: tones.blue.main, dark: tones.blue.ink, contrastText: '#fff' },
    secondary: { main: tones.lavender.main },
    success: { main: tones.mint.main, contrastText: '#fff' },
    warning: { main: tones.peach.main },
    error: { main: tones.rose.main },
    background: { default: '#FFFFFF', paper: '#FFFFFF' },
    text: { primary: tones.ink, secondary: tones.muted },
    divider: tones.line,
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: font,
    fontSize: 15,
    h1: { fontWeight: 800, fontSize: 'clamp(30px, 4vw, 44px)', lineHeight: 1.05, letterSpacing: '-.02em' },
    h2: { fontWeight: 800, fontSize: 22, lineHeight: 1.15 },
    h3: { fontWeight: 800, fontSize: 20, lineHeight: 1.2 },
    subtitle2: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600, fontSize: 15 },
  },
  components: {
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: { root: { borderColor: tones.line, borderRadius: 14 } },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 10, minHeight: 44, paddingInline: 16 } },
    },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 10 } } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { backgroundColor: '#fff', borderRadius: 10, '& fieldset': { borderColor: tones.line } },
        input: { fontSize: 16 },
      },
    },
    MuiChip: { styleOverrides: { root: { fontWeight: 500, borderRadius: 6 } } },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          textTransform: 'none', borderColor: tones.line, color: tones.muted, minWidth: 44, fontWeight: 500,
          '&.Mui-selected': { backgroundColor: tones.blue.main, color: '#fff', borderColor: tones.blue.main },
          '&.Mui-selected:hover': { backgroundColor: tones.blue.ink },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: tones.line },
        head: { fontSize: 13, fontWeight: 600, color: tones.muted },
      },
    },
  },
});

export default theme;
