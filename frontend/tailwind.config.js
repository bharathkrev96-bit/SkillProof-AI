/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        ink: {
          950: '#070B18',
          900: '#0A0F20',
          850: '#0D1428',
          800: '#111A33',
          700: '#182342',
          600: '#23315A',
        },
        brand: {
          200: '#DDD6FE',
          300: '#C4B5FD',
          400: '#A78BFA',
          500: '#8B5CF6',
          600: '#7C3AED',
          700: '#6D28D9',
        },
      },
      boxShadow: {
        glow: '0 0 45px -12px rgba(139, 92, 246, 0.45)',
        card: '0 18px 45px -22px rgba(0, 0, 0, 0.75)',
      },
      backgroundImage: {
        'hero-glow':
          'radial-gradient(ellipse 70% 55% at 50% -10%, rgba(124, 58, 237, 0.32), transparent 65%), radial-gradient(ellipse 40% 40% at 90% 20%, rgba(56, 189, 248, 0.10), transparent 70%)',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
