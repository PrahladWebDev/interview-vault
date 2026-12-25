const c = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Values are in index.css, once for light and once for dark
      colors: {
        desk: c('desk'), card: c('card'), ink: c('ink'), soft: c('soft'), rule: c('rule'), pen: c('pen'), onpen: c('onpen'),
        mark: c('mark'), red: c('red'), green: c('green'), amber: c('amber'), well: c('well'),
      },
      fontFamily: {
        display: ['"Bricolage Grotesque Variable"', 'system-ui', 'sans-serif'],
        sans: ['"Atkinson Hyperlegible Next Variable"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono Variable"', 'ui-monospace', 'monospace'],
      },
      borderRadius: { card: '6px' },
    },
  },
  plugins: [],
};
