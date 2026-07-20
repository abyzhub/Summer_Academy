"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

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
    const savedDark = localStorage.getItem("theme-dark") === "true";
    const savedColor = (localStorage.getItem("theme-color") as ThemeColor) || "blue";
    
    setIsDark(savedDark);
    setThemeColor(savedColor);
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
    localStorage.setItem("theme-dark", String(isDark));
  }, [isDark, mounted]);

  useEffect(() => {
    if (!mounted) return;
    
    const root = window.document.documentElement;
    root.classList.remove("theme-blue", "theme-violet", "theme-emerald", "theme-amber");
    root.classList.add(`theme-${themeColor}`);
    localStorage.setItem("theme-color", themeColor);
  }, [themeColor, mounted]);

  const toggleDark = () => setIsDark((prev) => !prev);
  const setDark = (dark: boolean) => setIsDark(dark);

  return (
    <ThemeContext.Provider value={{ isDark, themeColor, setDark, setThemeColor, toggleDark }}>
      <div style={mounted ? undefined : { visibility: "hidden" }}>
        {children}
      </div>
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
