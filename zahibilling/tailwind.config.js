/** @type {import('tailwindcss').Config} */
export default {
  // Enables toggling dark mode manually with a class
  darkMode: 'class', 
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Your company color: #1d4299
        brand: {
          DEFAULT: '#1d4299',
          hover: '#15337a', // Slightly darker for hover states
          light: '#e8efff', // Very light version for backgrounds
        },
      },
      // Original Software Style: Segoe UI is the native Windows font
      fontFamily: {
        sans: ['"Segoe UI"', 'Tahoma', 'Geneva', 'Verdana', 'sans-serif'],
      },
    },
  },
  plugins: [],
}