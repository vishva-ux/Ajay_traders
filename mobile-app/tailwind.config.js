/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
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
