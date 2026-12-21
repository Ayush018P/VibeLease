/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        serif: ['"Newsreader"', 'Georgia', 'serif'],
      },
      colors: {
        canvas: '#F7F8F5',
        surface: '#FFFFFF',
        sand: '#EFF2EE',
        border: '#E5E9E5',
        charcoal: '#17231F',
        muted: '#68736E',
        forest: {
          DEFAULT: '#17483D',
          dark: '#11362E',
          soft: '#E8F0ED',
        },
        terracotta: {
          DEFAULT: '#E98261',
          dark: '#D46B49',
          soft: '#FDF0EB',
        },
      },
    },
  },
  plugins: [],
};
