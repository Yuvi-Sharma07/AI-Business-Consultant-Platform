/** @type {import('tailwindcss').Config} */
// Editorial "board report" palette: paper surfaces, ink text, one ink-blue accent.
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f7f4ee",   // page background
        card: "#fdfbf7",    // raised surfaces
        raised: "#efe9df",  // active rows, inputs on cards
        ink: {
          DEFAULT: "#1f1b16", // primary text
          2: "#5e554a",       // secondary text
          3: "#736a5e",       // muted text and icons
        },
        line: {
          DEFAULT: "rgb(31 27 22 / 0.10)",
          strong: "rgb(31 27 22 / 0.18)",
        },
        accent: {
          DEFAULT: "#24408e",
          hover: "#1c3373",
          soft: "#e7ebf4",
        },
        positive: "#15803d",
        negative: "#b42318",
      },
      fontFamily: {
        sans: ['"Instrument Sans"', "system-ui", "sans-serif"],
        serif: ['"Newsreader"', "Georgia", "serif"],
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};
