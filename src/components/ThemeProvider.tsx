"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type ThemeColor = "blue" | "violet" | "emerald" | "amber";

interface ThemeContextType {
  isDark: boolean;
  themeColor: ThemeColor;
  setDark: (dark: boolean) => void;
  setThemeColor: (color: ThemeColor) => void;
  toggleDark: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = useState<boolean>(false);
  const [themeColor, setThemeColor] = useState<ThemeColor>("blue");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      setIsDark(localStorage.getItem("theme-dark") === "true");
      setThemeColor((localStorage.getItem("theme-color") as ThemeColor) || "blue");
    } catch {
      // Storage unavailable: keep defaults
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    
    const root = window.document.documentElement;
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem("theme-dark", String(isDark));
    } catch {}
  }, [isDark, mounted]);

  useEffect(() => {
    if (!mounted) return;
    
    const root = window.document.documentElement;
    root.classList.remove("theme-blue", "theme-violet", "theme-emerald", "theme-amber");
    root.classList.add(`theme-${themeColor}`);
    try {
      localStorage.setItem("theme-color", themeColor);
    } catch {}
  }, [themeColor, mounted]);

  // Stable references so consumers can safely use these in effect dependencies
  const toggleDark = useCallback(() => setIsDark((prev) => !prev), []);
  const setDark = useCallback((dark: boolean) => setIsDark(dark), []);

  // The initial classes are applied before paint by the inline script in the root layout,
  // so the page no longer has to stay hidden until hydration
  return (
    <ThemeContext.Provider value={{ isDark, themeColor, setDark, setThemeColor, toggleDark }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
