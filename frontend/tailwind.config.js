/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        /* ---------------------------------------------------------------
         * Premium Editorial Productivity palette (redesign Stage 1).
         * Exact foundational values: Forest #315C4C, Dark Forest #203E32,
         * Paper #F7F7F3, Ink #222722, Stone #E8E9E1, Sage #D7E4D9.
         * Scales below are derived tints/shades around those anchors.
         * --------------------------------------------------------------- */
        paper: {
          DEFAULT: "#F7F7F3",
          50: "#FBFBF8",
          100: "#F1F1EA",
          200: "#E8E9E1",
        },
        ink: {
          DEFAULT: "#222722",
          50: "#F7F7F3",
          100: "#E8E9E1",
          300: "#9BA196",
          400: "#767C72",
          500: "#565D54",
          600: "#3E443C",
          700: "#2E332D",
          800: "#262B25",
          900: "#222722",
        },
        forest: {
          50: "#EFF4F0",
          100: "#D7E4D9", // Sage
          200: "#B9D2BF",
          300: "#8FB69C",
          400: "#5C8570",
          500: "#315C4C",
          600: "#2A4F40",
          700: "#203E32", // Dark Forest
          800: "#1A3329",
          900: "#14271F",
        },
        sage: {
          DEFAULT: "#D7E4D9",
          light: "#E9F1EB",
          dark: "#A9C3AE",
        },
        stone: {
          50: "#F6F6F1",
          100: "#E8E9E1",
          200: "#D8DACD",
          300: "#BEC0AF",
          400: "#A3A58F",
        },

        /* ---------------------------------------------------------------
         * LEGACY palette (navy/peach/cream/lavender/blue) — deprecated by
         * the redesign. Retained temporarily so screens not yet migrated
         * keep rendering; each screen stage replaces its classes, and
         * these tokens are removed at the final consistency stage (Stage 8).
         * --------------------------------------------------------------- */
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
        cream: {
          DEFAULT: "#fbf7f0",
          50: "#fdfbf7",
          100: "#f7f3ec",
          200: "#efe9dd",
        },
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
        // UI/body: Inter (unchanged — legibility at small sizes).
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
        // Display/headings: Fraunces (editorial serif).
        display: [
          "Fraunces",
          "Georgia",
          "ui-serif",
          "Times New Roman",
          "serif",
        ],
        // Long-form/editorial reading text (document editor surface).
        editor: [
          "Newsreader",
          "Georgia",
          "ui-serif",
          "Times New Roman",
          "serif",
        ],
      },
      // Deliberate, restrained radii (replaces the previous oversized scale).
      borderRadius: {
        sm: "4px",
        DEFAULT: "6px",
        md: "8px",
        lg: "10px",
        xl: "12px",
        "2xl": "14px",
        "3xl": "16px",
      },
      // Hairline-first elevation: borders do the work, one soft lift shadow
      // is reserved for menus/modals/popovers.
      boxShadow: {
        card: "0 1px 2px rgba(34,39,34,0.05)",
        "card-hover": "0 2px 6px rgba(34,39,34,0.06), 0 12px 32px rgba(34,39,34,0.08)",
        nav: "0 1px 0 rgba(34,39,34,0.06)",
        lift: "0 12px 40px rgba(34,39,34,0.14)",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in-left": {
          "0%": { opacity: "0", transform: "translateX(-16px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.4s ease-out both",
        "slide-in-left": "slide-in-left 0.18s ease-out both",
      },
    },
  },
  plugins: [],
};
