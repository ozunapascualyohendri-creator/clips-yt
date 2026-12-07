import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { brand: { DEFAULT: "#ff2d55", soft: "#ff6b81" } },
    },
  },
  plugins: [],
};
export default config;
