"use client";

/**
 * App appearance (#14): dark (default) or light "paper" mode. The dashboard
 * colours are CSS variables, so switching is one attribute on <html>.
 */
export type AppTheme = "dark" | "light";

const THEME_KEY = "moonship:theme-v1";

export function getTheme(): AppTheme {
  try {
    return window.localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyTheme(theme: AppTheme): void {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.theme = theme;
  }
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage disabled: the theme still applies for this session.
  }
  window.dispatchEvent(new CustomEvent("moonship:theme-change", { detail: theme }));
}

export function toggleTheme(): AppTheme {
  const next: AppTheme = getTheme() === "dark" ? "light" : "dark";
  applyTheme(next);
  return next;
}
