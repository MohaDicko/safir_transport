import type { Config } from 'tailwindcss';

const jakartaStack = ['"Plus Jakarta Sans"', '"Segoe UI"', 'system-ui', 'sans-serif'];

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: jakartaStack,
        // Tandem renders all KPIs, codes, badges and prices in Plus Jakarta Sans (tabular-nums), never a coding monospace font
        mono: jakartaStack,
      },
      colors: {
        tdm: {
          navy: '#0A1F44',
          navyLight: '#0C2350',
          navyDark: '#081833',
          blue: '#1260EC',
          blueHover: '#0A4BD0',
          orange: '#F7931E',
          orangeSoft: '#FFF4E5',
        },
        saphir: {
          50: '#EEF3FB',
          100: '#D8E5FA',
          200: '#B3CCF5',
          600: '#1260EC',
          700: '#0A4BD0',
          800: '#0C2350',
          900: '#0F1B33',
          950: '#081833',
        },
        or: {
          50: '#FFF4E5',
          100: '#FFE4C2',
          500: '#F7931E',
          600: '#E07D0B',
          700: '#B55E00',
        },
        emeraude: {
          50: '#EAFBF4',
          100: '#C9F3E2',
          600: '#0D9468',
          700: '#087450',
        },
      },
    },
  },
  plugins: [],
};

export default config;
