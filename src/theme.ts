import { computed, ref } from "vue";

export type ThemeId = "default" | "claude" | "github" | "trae";
export type ColorMode = "system" | "light" | "dark";

export interface ThemeSwatch {
  bg: string;
  sidebar: string;
  text: string;
  muted: string;
  accent: string;
}

export interface ThemeMeta {
  id: ThemeId;
  light: ThemeSwatch;
  dark: ThemeSwatch;
}

export const THEMES: ThemeMeta[] = [
  {
    id: "default",
    light: { bg: "#fbfbfc", sidebar: "#f0f2f6", text: "#14181f", muted: "#687280", accent: "#2563eb" },
    dark: { bg: "#111318", sidebar: "#171b23", text: "#eceff4", muted: "#838fa1", accent: "#6d9cff" },
  },
  {
    id: "claude",
    light: { bg: "#f5f4ef", sidebar: "#eae7dd", text: "#1f1e1b", muted: "#706b60", accent: "#c96442" },
    dark: { bg: "#262624", sidebar: "#1e1d1c", text: "#eeede7", muted: "#928e84", accent: "#d97757" },
  },
  {
    id: "github",
    light: { bg: "#ffffff", sidebar: "#f3f6f9", text: "#1f2328", muted: "#656d76", accent: "#0969da" },
    dark: { bg: "#0d1117", sidebar: "#010409", text: "#e6edf3", muted: "#848d97", accent: "#4493f8" },
  },
  {
    id: "trae",
    light: { bg: "#f8faf9", sidebar: "#ebf1ef", text: "#101916", muted: "#62726d", accent: "#0d9469" },
    dark: { bg: "#0f1116", sidebar: "#0a0c10", text: "#eef1f6", muted: "#818a9e", accent: "#1cd697" },
  },
];

const THEME_KEY = "wp.theme";
const MODE_KEY = "wp.mode";
const VALID_THEMES: ThemeId[] = ["default", "claude", "github", "trae"];
const VALID_MODES: ColorMode[] = ["system", "light", "dark"];

const media =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

function readTheme(): ThemeId {
  const saved = localStorage.getItem(THEME_KEY);
  return VALID_THEMES.includes(saved as ThemeId) ? (saved as ThemeId) : "default";
}

function readMode(): ColorMode {
  const saved = localStorage.getItem(MODE_KEY);
  return VALID_MODES.includes(saved as ColorMode) ? (saved as ColorMode) : "system";
}

export const themeId = ref<ThemeId>(readTheme());
export const colorMode = ref<ColorMode>(readMode());
const systemDark = ref<boolean>(media ? media.matches : false);

export const resolvedMode = computed<"light" | "dark">(() => {
  if (colorMode.value === "system") return systemDark.value ? "dark" : "light";
  return colorMode.value;
});

function applyToDom(suppressTransitions: boolean) {
  const root = document.documentElement;
  if (suppressTransitions) {
    root.setAttribute("data-theme-switching", "true");
  }
  root.setAttribute("data-theme", themeId.value);
  root.setAttribute("data-mode", resolvedMode.value);
  root.style.colorScheme = resolvedMode.value;
  if (suppressTransitions) {
    // Force reflow so themed surfaces snap cleanly in one frame without animated drift
    void root.offsetHeight;
    window.requestAnimationFrame(() => {
      root.removeAttribute("data-theme-switching");
    });
  }
}

export function setTheme(next: ThemeId) {
  if (!VALID_THEMES.includes(next)) return;
  themeId.value = next;
  localStorage.setItem(THEME_KEY, next);
  applyToDom(true);
}

export function setColorMode(next: ColorMode) {
  if (!VALID_MODES.includes(next)) return;
  colorMode.value = next;
  localStorage.setItem(MODE_KEY, next);
  applyToDom(true);
}

export function initTheme() {
  applyToDom(false);
  media?.addEventListener("change", (ev) => {
    systemDark.value = ev.matches;
    if (colorMode.value === "system") applyToDom(true);
  });
}
