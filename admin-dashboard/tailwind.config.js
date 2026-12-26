/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#142B55",
        royal: "#2563EB",
        bgLight: "#F5F7FB",
      },
    },
  },
  plugins: [],
};
