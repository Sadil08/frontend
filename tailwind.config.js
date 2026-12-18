/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/ui/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      // Token-backed utilities for new screens (values live in src/styles/tokens.css).
      // Existing pages keep using primary/secondary/etc. above.
      colors: {
        surface: { DEFAULT: 'rgb(var(--c-surface) / <alpha-value>)', raised: 'rgb(var(--c-surface-raised) / <alpha-value>)', sunken: 'rgb(var(--c-surface-sunken) / <alpha-value>)' },
        ink: { DEFAULT: 'rgb(var(--c-ink) / <alpha-value>)', soft: 'rgb(var(--c-ink-soft) / <alpha-value>)', faint: 'rgb(var(--c-ink-faint) / <alpha-value>)' },
        line: { DEFAULT: 'rgb(var(--c-line) / <alpha-value>)', strong: 'rgb(var(--c-line-strong) / <alpha-value>)' },
        accent: { DEFAULT: 'rgb(var(--c-accent) / <alpha-value>)', strong: 'rgb(var(--c-accent-strong) / <alpha-value>)', soft: 'rgb(var(--c-accent-soft) / <alpha-value>)', on: 'rgb(var(--c-on-accent) / <alpha-value>)' },
        positive: { DEFAULT: 'rgb(var(--c-positive) / <alpha-value>)', soft: 'rgb(var(--c-positive-soft) / <alpha-value>)' },
        caution: { DEFAULT: 'rgb(var(--c-caution) / <alpha-value>)', soft: 'rgb(var(--c-caution-soft) / <alpha-value>)' },
        negative: { DEFAULT: 'rgb(var(--c-negative) / <alpha-value>)', soft: 'rgb(var(--c-negative-soft) / <alpha-value>)' },
        focus: 'rgb(var(--c-focus) / <alpha-value>)',
        // v2 (examiner's pen): one hue per job. pen = corrected/lost, review = a human is in the loop.
        pen: { DEFAULT: 'rgb(var(--c-pen) / <alpha-value>)', soft: 'rgb(var(--c-pen-soft) / <alpha-value>)' },
        review: { DEFAULT: 'rgb(var(--c-review) / <alpha-value>)', soft: 'rgb(var(--c-review-soft) / <alpha-value>)' },
        student: 'rgb(var(--c-student-ink) / <alpha-value>)',
        paper: 'rgb(var(--c-paper) / <alpha-value>)',
        // the mystery boxes in animations: the same bright amber in both themes, with its own face colours
        toy: { DEFAULT: 'rgb(var(--c-toy) / <alpha-value>)', ink: 'rgb(var(--c-toy-ink) / <alpha-value>)', face: 'rgb(var(--c-toy-face) / <alpha-value>)' },
        primary: {
          50: '#eef2ff',
          100: '#e0e7ff',
          200: '#c7d2fe',
          300: '#a5b4fc',
          400: '#818cf8',
          500: '#6366f1', // Indigo-500
          600: '#4f46e5', // Indigo-600 (Main)
          700: '#4338ca',
          800: '#3730a3',
          900: '#312e81',
          950: '#1e1b4b',
        },
        secondary: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',
          500: '#64748b',
          600: '#475569', // Slate-600 (Text)
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a', // Slate-900 (Headings)
          950: '#020617',
        },
        success: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
        },
        warning: {
          50: '#fffbeb',
          100: '#fef3c7',
          500: '#f59e0b',
          600: '#d97706',
        },
        danger: {
          50: '#fef2f2',
          100: '#fee2e2',
          500: '#ef4444',
          600: '#dc2626',
        },
      },
      fontFamily: {
        sans: ['Instrument Sans', 'sans-serif'],
        body: 'var(--font-sans)',
        code: 'var(--font-mono)',
        serif: 'var(--font-serif)',
      },
      fontSize: {
        'step--1': ['var(--step--1)', 'var(--leading-body)'],
        'step-0': ['var(--step-0)', 'var(--leading-body)'],
        'step-1': ['var(--step-1)', 'var(--leading-body)'],
        'step-2': ['var(--step-2)', 'var(--leading-tight)'],
        'step-3': ['var(--step-3)', 'var(--leading-tight)'],
        'step-4': ['var(--step-4)', 'var(--leading-tight)'],
      },
      spacing: {
        't-2xs': 'var(--space-2xs)', 't-xs': 'var(--space-xs)', 't-sm': 'var(--space-sm)', 't-md': 'var(--space-md)',
        't-lg': 'var(--space-lg)', 't-xl': 'var(--space-xl)', 't-2xl': 'var(--space-2xl)',
      },
      borderRadius: { 't-sm': 'var(--radius-sm)', 't-md': 'var(--radius-md)', 't-lg': 'var(--radius-lg)', 't-xl': 'var(--radius-xl)', 't-pill': 'var(--radius-pill)' },
      boxShadow: {
        't-sm': 'var(--shadow-sm)', 't-md': 'var(--shadow-md)', 't-lg': 'var(--shadow-lg)', 't-1': 'var(--shadow-1)', 't-2': 'var(--shadow-2)',
        'soft': '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
        'card': '0 0 0 1px rgba(0,0,0,0.05), 0 2px 8px rgba(0,0,0,0.1)',
        'card-hover': '0 0 0 1px rgba(0,0,0,0.05), 0 8px 16px rgba(0,0,0,0.1)',
      },
    },
  },
  plugins: [],
}