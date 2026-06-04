// Stride42 design tokens — premium fitness aesthetic (Strava + Nike Run Club inspired)

export const colors = {
  // Backgrounds
  bg: "#0A0A0B",
  bgElevated: "#141417",
  surface: "#1A1A1F",
  surfaceHi: "#23232A",

  // Brand
  orange: "#FF5A1F",       // primary accent
  orangeBright: "#FF7A45",
  orangeDim: "#3D1F10",

  // Text
  text: "#FFFFFF",
  textMuted: "#A0A0AB",
  textDim: "#6B6B75",

  // Semantic
  success: "#00D26A",
  warning: "#FFB020",
  danger: "#FF4D4F",
  info: "#3E9DFF",

  // Borders
  border: "#26262E",
  borderHi: "#34343D",

  // Charts
  chart1: "#FF5A1F",
  chart2: "#FFB020",
  chart3: "#3E9DFF",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const typography = {
  display: { fontSize: 40, fontWeight: "800" as const, letterSpacing: -1 },
  h1: { fontSize: 32, fontWeight: "800" as const, letterSpacing: -0.5 },
  h2: { fontSize: 24, fontWeight: "700" as const },
  h3: { fontSize: 20, fontWeight: "700" as const },
  body: { fontSize: 16, fontWeight: "500" as const },
  bodyBold: { fontSize: 16, fontWeight: "700" as const },
  caption: { fontSize: 13, fontWeight: "500" as const },
  micro: { fontSize: 11, fontWeight: "600" as const, letterSpacing: 0.5 },
};
