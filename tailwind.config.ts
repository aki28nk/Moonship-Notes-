import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--canvas)",
        surface: "var(--surface)",
        hairline: "var(--hairline)",
        chalk: "var(--chalk)",
        muted: "var(--muted)",
        tabline: "var(--tabline)",
        card: {
          coral: "var(--card-coral)",
          solar: "var(--card-solar)",
          cream: "var(--card-cream)",
          sage: "var(--card-sage)",
          sky: "var(--card-sky)",
        },
        ink: {
          DEFAULT: "var(--ink)",
          soft: "var(--ink-soft)",
          done: "var(--ink-done)",
          solar: "var(--ink-solar)",
        },
        highlight: "var(--highlight)",
        keyboard: "var(--keyboard)",
        keycap: "var(--keycap)",
        toolbar: "var(--toolbar)",
      },
      fontFamily: {
        sans: ["Plus Jakarta Sans", "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        serif: ["ui-serif", "Georgia", "Cambria", "serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      borderRadius: {
        card: "28px",
        sheet: "32px",
      },
      boxShadow: {
        dock: "0 18px 44px -12px rgba(0, 0, 0, 0.65)",
        card: "0 12px 28px -18px rgba(0, 0, 0, 0.45)",
        sheet: "0 -18px 60px -20px rgba(0, 0, 0, 0.7)",
      },
      letterSpacing: {
        display: "-0.03em",
      },
    },
  },
  plugins: [],
};

export default config;
