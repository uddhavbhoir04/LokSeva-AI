/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/app/**/*.{js,jsx}",
    "./src/components/**/*.{js,jsx}",
    "./src/context/**/*.{js,jsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          teal: "#0F766E",
          "teal-dark": "#115E59",
          "teal-light": "#14B8A6",
          mint: "#ECFDF5",
          "mint-soft": "#F0FDFA",
          saffron: "#F59E0B",
          "saffron-dark": "#D97706",
          cream: "#FFFBEB",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-devanagari)",
          "var(--font-inter)",
          "system-ui",
          "sans-serif",
        ],
        en: ["var(--font-inter)", "system-ui", "sans-serif"],
        mr: ["var(--font-devanagari)", "var(--font-inter)", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px rgba(15, 118, 110, 0.06), 0 8px 24px -12px rgba(15, 23, 42, 0.08)",
        "card-hover":
          "0 4px 12px rgba(15, 118, 110, 0.10), 0 12px 28px -12px rgba(15, 23, 42, 0.12)",
      },
    },
  },
  plugins: [],
};
