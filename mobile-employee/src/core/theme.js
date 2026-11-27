// Super Tracker guide palette (ERPNext scheme), shared by every screen
export const C = {
  brand: "#2490EF", brandDark: "#1A7AD6", brandLight: "#EAF4FE",
  ink: "#1F272E", muted: "#6C7680", line: "#D1D8DD", canvas: "#F0F3F5", white: "#FFFFFF",
  green: "#28A745", greenLight: "#E8F6EC", amber: "#F5A623", amberLight: "#FEF5E6",
  red: "#E24C4C", redLight: "#FDECEC", purple: "#7B61FF",
};

const PALETTE = ["#2490EF", "#28A745", "#7B61FF", "#E24C4C", "#F5A623", "#13A8A8", "#D9488F", "#5B6B7A"];
export const avatarColor = (id) => PALETTE[Math.abs(Number(id) || 0) % PALETTE.length];
export const initials = (name) => (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join("").toUpperCase();
