/** @type {import('tailwindcss').Config} */
// The design tokens live as CSS variables in app/globals.css; these only point
// Tailwind's utilities at them, so a utility class can never drift from the CSS.
const config = {
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
    './lib/**/*.js',
  ],
  theme: {
    extend: {
      colors: {
        base: 'var(--bg-base)',
        surface: 'var(--bg-surface)',
        ink: 'var(--text-primary)',
        muted: 'var(--text-secondary)',
        faint: 'var(--text-tertiary)',
        accent: 'var(--accent)',
        rule: 'var(--rule)',
      },
      fontFamily: {
        display: ['var(--font-display)'],
        body: ['var(--font-body)'],
        mono: ['var(--font-mono)'],
      },
    },
  },
};

export default config;
