/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './admin/index.html', './admin/**/*.{js,ts,jsx,tsx}', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#00843D',
          deep: '#075B32',
          light: '#0A9E4B',
        },
        sage: {
          DEFAULT: '#00843D',
          soft: '#FFD34E',
          pale: '#FFF8E5',
        },
        ivory: {
          DEFAULT: '#FFF8E5',
          light: '#FFFFFF',
          muted: '#FFF0C2',
        },
        terracotta: {
          DEFAULT: '#FFD34E',
          dark: '#E6B82E',
          soft: '#FFE48A',
        },
        sand: {
          DEFAULT: '#FFD34E',
          light: '#FFE89E',
        },
        teal: {
          dusty: '#00843D',
        },
        earth: {
          DEFAULT: '#1E3A2A',
          dark: '#075B32',
          muted: '#335843',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', '"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Inter"', '"Manrope"', '"Noto Sans Tamil"', 'system-ui', 'sans-serif'],
        tamil: ['"Noto Sans Tamil"', '"Inter"', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.75rem',
      },
      boxShadow: {
        soft: '0 12px 32px -12px rgba(39, 93, 78, 0.12)',
        card: '0 8px 24px -8px rgba(90, 62, 54, 0.09)',
      },
    },
  },
  plugins: [],
};
