export default {
  content: ["./index.html","./src/**/*.{ts,tsx}"],
  theme: { extend: { colors: {
    gold: "#C9963D", navy: "#0D1F3C",
    // Admin console palette from the Super Tracker guide (ERPNext scheme)
    brand: { DEFAULT: "#2490EF", dark: "#1A7AD6", light: "#EAF4FE" },
    line: "#D1D8DD", canvas: "#F0F3F5", ink: "#1F272E", muted: "#6C7680",
  } } },
  plugins: [],
}
