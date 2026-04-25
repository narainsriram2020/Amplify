import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ['Georgia', 'Cambria', 'Times New Roman', 'serif'],
      },
      colors: {
        ink: "#1a1a1a",
        paper: "#F4F1EA",
        accent: {
          DEFAULT: "#B8532A",
          light: "#D4845F",
        },
      },
    },
  },
  plugins: [],
};
export default config;
