import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 900: '#0A1F26' }, teal: { 700: '#12414A', 500: '#2C7A7B' }, mist: { 100: '#DCE9E8' },
        'white-50': '#F6F8F8', footer: '#F6F8F7', slate: { 500: '#566B6E' }, signal: { 500: '#F2C230' },
        'waste-infectious': '#C8372D', 'waste-sharps': '#D9661F', 'waste-pathological': '#6B48A1',
        'waste-pharmaceutical': '#2B6CB0', 'waste-chemical': '#1F7A8C', 'waste-general': '#6B7280',
        // TODO: replace with doc 18.3
        'status-scheduled': '#566B6E', // TODO: replace with doc 18.3
        'status-assigned': '#12414A', // TODO: replace with doc 18.3
        'status-accepted': '#2C7A7B', // TODO: replace with doc 18.3
        'status-ontheway': '#2B6CB0', // TODO: replace with doc 18.3
        'status-arrived': '#1F7A8C', // TODO: replace with doc 18.3
        'status-collected': '#6B48A1', // TODO: replace with doc 18.3
        'status-delivered': '#154C79', // TODO: replace with doc 18.3
        'status-completed': '#315A3A', // TODO: replace with doc 18.3
        'status-cancelled': '#6B7280', // TODO: replace with doc 18.3
        'status-missed': '#C8372D', // TODO: replace with doc 18.3
        'status-rescheduled': '#7A3E12', // TODO: replace with doc 18.3
        // Text-only AA variants; base status colors remain unchanged for dots and tinted backgrounds.
        'status-accepted-text': '#2A7474',
        'status-ontheway-text': '#2B6BAF',
        'status-cancelled-text': '#646A78',
        'status-missed-text': '#C0352B',
        'status-stock-out-text': '#686E7C',
      },
      fontFamily: { display: ['Fraunces', 'serif'], sans: ['Manrope', 'sans-serif'], mono: ['IBM Plex Mono', 'monospace'] },
    },
  },
  plugins: [],
} satisfies Config;
