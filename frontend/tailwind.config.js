/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        emerald: {
          600: '#059669',
        },
        sky: {
          600: '#0284c7',
        },
        amber: {
          600: '#d97706',
        },
      },
    },
  },
  plugins: [],
};

