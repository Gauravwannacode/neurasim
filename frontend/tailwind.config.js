/** @type {import('tailwindcss').Config} */
// Colours come from CSS variables so the dark (brainbow) and light (forest) themes switch at runtime.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { 950: v("ink-950"), 900: v("ink-900"), 800: v("ink-800"), 700: v("ink-700"), 600: v("ink-600") },
        slate: { 100: v("slate-100"), 200: v("slate-200"), 300: v("slate-300"), 400: v("slate-400"), 500: v("slate-500"), 600: v("slate-600") },
        sky: { 300: v("sky-300"), 400: v("sky-400"), 500: v("sky-500") },
        violet: { 300: v("violet-300"), 400: v("violet-400"), 500: v("violet-500") },
        teal: { 300: v("teal-300"), 400: v("teal-400") },
        amber: { 200: v("amber-200"), 300: v("amber-300"), 400: v("amber-400"), 500: v("amber-500") },
        rose: { 200: v("rose-200"), 300: v("rose-300"), 400: v("rose-400"), 500: v("rose-500") },
        emerald: { 300: v("emerald-300") },
        fuchsia: { 300: v("fuchsia-300") },
        bone: v("bone"),
        gold: v("gold"),
        rosy: v("rosy"),
        azure: v("azure"),
        coral: v("coral"),
        lime: v("lime"),
        white: v("white"),
      },
      fontFamily: {
        display: ["Anybody", "Instrument Sans", "system-ui", "sans-serif"],
        sans: ["Instrument Sans", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
