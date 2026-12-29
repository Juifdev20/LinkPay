/** Charte ScanLinkPay (CDC §3) : mêmes couleurs que l'application. */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,ts,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    container: { center: true, padding: '1rem', screens: { '2xl': '1200px' } },
    extend: {
      colors: {
        navy: '#0a1270',
        brand: '#1230f8',
        sky: '#38b6ff',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        soft: 'rgb(var(--soft) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
      },
      fontFamily: { sans: ['Poppins', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      backgroundImage: {
        'brand-gradient': 'linear-gradient(135deg, #0a1270 0%, #0f24c9 55%, #1230f8 100%)',
      },
      boxShadow: {
        card: '0 1px 2px rgba(10,18,112,.05), 0 8px 24px rgba(10,18,112,.06)',
        pop: '0 20px 60px rgba(10,18,112,.28)',
      },
      screens: { md: '760px', lg: '1100px' },
    },
  },
  plugins: [],
};
