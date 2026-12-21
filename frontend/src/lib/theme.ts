/**
 * Colour themes. Every colour lives in CSS variables (src/index.css): one set
 * for "brainbow" (dark) and one for "forest" (light). Anything styled by CSS
 * switches instantly; canvases, WebGL and Plotly read the values with tok()
 * and redraw when useTheme() changes.
 */
import { create } from "zustand";

export type Theme = "brainbow" | "forest";
export type ThemeMode = "auto" | Theme;

const KEY = "neurasim.theme";
const media = window.matchMedia("(prefers-color-scheme: light)");

function readMode(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "brainbow" || v === "forest" || v === "auto") return v;
  } catch {
    /* storage unavailable: follow the device */
  }
  return "auto";
}

const resolve = (mode: ThemeMode): Theme => (mode === "auto" ? (media.matches ? "forest" : "brainbow") : mode);

function apply(theme: Theme) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme === "forest" ? "light" : "dark";
}

interface ThemeState {
  mode: ThemeMode;
  theme: Theme;
  setMode: (mode: ThemeMode) => void;
  /** Cycle device → forest → brainbow → device. */
  cycle: () => void;
}

const initialMode = readMode();
apply(resolve(initialMode));

export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: initialMode,
  theme: resolve(initialMode),
  setMode(mode) {
    try {
      localStorage.setItem(KEY, mode);
    } catch {
      /* not remembered, but still applied */
    }
    const theme = resolve(mode);
    apply(theme);
    set({ mode, theme });
  },
  cycle() {
    const order: ThemeMode[] = ["auto", "forest", "brainbow"];
    get().setMode(order[(order.indexOf(get().mode) + 1) % order.length]);
  },
}));

media.addEventListener("change", () => {
  const { mode } = useThemeStore.getState();
  if (mode !== "auto") return;
  const theme = resolve("auto");
  apply(theme);
  useThemeStore.setState({ theme });
});

export const useTheme = () => useThemeStore((s) => s.theme);

export const MODE_LABELS: Record<ThemeMode, string> = { auto: "Match device", forest: "Light forest", brainbow: "Dark brainbow" };

/** A theme colour as #rrggbb, read from its CSS variable (stored as "r g b"). */
export function tok(name: string): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  const parts = raw.split(/[\s,]+/).map(Number);
  if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) return "#888888";
  return "#" + parts.slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
}

/** CSS colour string for inline styles and SVG; switches with the theme without a re-render. */
export const cssVar = (name: string, alpha?: number) => (alpha === undefined ? `rgb(var(--${name}))` : `rgb(var(--${name}) / ${alpha})`);
