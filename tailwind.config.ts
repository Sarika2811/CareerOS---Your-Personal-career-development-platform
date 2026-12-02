import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: "var(--paper)",
        "paper-deep": "var(--paper-deep)",
        ink: "var(--ink)",
        "ink-soft": "var(--ink-soft)",
        vermilion: "var(--vermilion)",
        moss: "var(--moss)",
        ochre: "var(--ochre)",
        "ochre-text": "var(--ochre-text)",
        lake: "var(--lake)",
        stone: "var(--stone)",
      },
      fontFamily: {
        display: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-hanken)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        hard: "4px 4px 0px 0px var(--ink)",
        "hard-sm": "2px 2px 0px 0px var(--ink)",
      },
    },
  },
  plugins: [],
};

export default config;
