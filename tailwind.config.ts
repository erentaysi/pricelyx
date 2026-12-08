import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Logodaki mavi ve turuncu
        primary: { DEFAULT: '#1463D9', dark: '#0F4FB0' },
        accent: { DEFAULT: '#F25C05', dark: '#C94A02' },
        dark: {
          DEFAULT: '#1a1a1a',
          bg: '#121212',
          surface: '#1e1e1e',
          border: '#333333'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif']
      }
    },
  },
  plugins: [],
};
export default config;
