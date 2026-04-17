export const THEMES = [
  {
    id: "modern-klinik",
    name: "Modern Klinik",
    description: "Temiz, mavi-beyaz, kurumsal",
    swatch: ["#1e3a8a", "#3b82f6", "#dbeafe", "#ffffff"],
  },
  {
    id: "sicak-dogal",
    name: "Sıcak & Doğal",
    description: "Toprak tonları, yumuşak, samimi",
    swatch: ["#9a4423", "#d4842a", "#e8c07a", "#fdf8f3"],
  },
  {
    id: "minimal-editorial",
    name: "Minimal Editorial",
    description: "Bol beyaz alan, serif, premium",
    swatch: ["#0a0a0a", "#404040", "#e5e5e5", "#fafaf9"],
  },
  {
    id: "vibrant-wellness",
    name: "Vibrant Wellness",
    description: "Canlı yeşil/mercan, genç kitle",
    swatch: ["#16a34a", "#fb7185", "#bbf7d0", "#f0fdf4"],
  },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];

export function applyTheme(themeId: string) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", themeId);
}
