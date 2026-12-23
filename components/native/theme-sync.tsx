"use client";

import { useEffect } from "react";
import { applyTheme, getTheme } from "@/lib/theme";

/** Applies the saved appearance on first paint (#14). */
export function ThemeSync() {
  useEffect(() => {
    applyTheme(getTheme());
  }, []);
  return null;
}
