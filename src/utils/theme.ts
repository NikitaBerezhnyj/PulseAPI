import { getCurrentWindow } from "@tauri-apps/api/window";
import { log } from "../api/log.api";

export type Theme = "system" | "light" | "dark";

const KEY = "theme";
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

export const getTheme = (): Theme => {
  const stored = localStorage.getItem(KEY);
  return stored === "light" || stored === "dark" ? stored : "system";
};

export function applyTheme() {
  const theme = getTheme();
  const preferred = systemDark.matches ? "dark" : "light";
  const resolved = theme === "system" ? preferred : theme;
  document.documentElement.dataset.theme = resolved;
  // the native title bar does not follow CSS
  getCurrentWindow()
    .setTheme(theme === "system" ? null : theme)
    .catch(error => log(`Failed to set window theme: ${error}`, "error"));
}

export function setTheme(theme: Theme) {
  localStorage.setItem(KEY, theme);
  applyTheme();
}

systemDark.addEventListener("change", applyTheme);
