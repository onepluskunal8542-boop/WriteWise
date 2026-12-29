/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Deep navy — navigation, headings, primary text accents.
        navy: {
          50: "#eef1f8",
          100: "#d9e0f0",
          200: "#b3c0e1",
          300: "#8d9fd2",
          400: "#6780c2",
          500: "#465fa8",
          600: "#344a8c",
          700: "#26386a",
          800: "#1a2950",
          900: "#0f1b3a",
          950: "#0a1228",
        },
        // Warm peach — primary actions / CTAs.
        peach: {
          50: "#fff6ef",
          100: "#feebd9",
          200: "#fdd8be",
          300: "#fbc09a",
          400: "#f6a877",
          500: "#f2905b",
          600: "#e2773f",
          700: "#c25a2c",
          800: "#9c451f",
          900: "#7a3518",
        },
        // Cream / off-white — page backgrounds.
        cream: {
          DEFAULT: "#fbf7f0",
          50: "#fdfbf7",
          100: "#f7f3ec",
          200: "#efe9dd",
        },
        // Subtle lavender + blue accents.
        lavender: {
          50: "#f3f1fe",
          100: "#e7e3fc",
          200: "#d3ccf9",
          300: "#b9b0f2",
          400: "#9d92ea",
          500: "#7f72df",
        },
        blue: {
          50: "#eef3ff",
          100: "#dbe5ff",
          200: "#b9caff",
          300: "#8fa9ff",
          400: "#6e8bff",
          500: "#4c6ef5",
          600: "#3b56d6",
          700: "#2f45b3",
          800: "#25368a",
          900: "#1b2867",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        // Approved typography: Plus Jakarta Sans for headings, navigation
        // headings and section titles (font-display); Inter for body text,
        // forms, tables, editor content and supporting text (font-sans).
        display: [
          "Plus Jakarta Sans",
          "Inter",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      borderRadius: {
        xl: "0.875rem",
        "2xl": "1.25rem",
        "3xl": "1.75rem",
      },
      boxShadow: {
        card: "0 1px 2px rgba(15,27,58,0.04), 0 10px 30px rgba(15,27,58,0.06)",
        "card-hover": "0 2px 4px rgba(15,27,58,0.06), 0 18px 45px rgba(15,27,58,0.10)",
        nav: "0 1px 0 rgba(15,27,58,0.04)",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.4s ease-out both",
      },
    },
  },
  plugins: [],
};
