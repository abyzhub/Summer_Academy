"use client";

import React, { useState } from "react";

export type StudentTabKey = "todo" | "done" | "progress";

interface TabDef {
  key: StudentTabKey;
  label: string;
  icon: string;
  count?: number;
}

interface StudentTabsProps {
  tabs: TabDef[];
  initialTab: StudentTabKey;
  /** Panels are rendered on the server and only shown/hidden here, so switching is instant. */
  panels: Record<StudentTabKey, React.ReactNode>;
}

export function StudentTabs({ tabs, initialTab, panels }: StudentTabsProps) {
  const [active, setActive] = useState<StudentTabKey>(initialTab);

  const select = (key: StudentTabKey) => {
    setActive(key);
    // Keep the URL shareable / refresh-safe without triggering a server round trip
    const url = new URL(window.location.href);
    url.searchParams.set("tab", key);
    window.history.replaceState(null, "", url);
  };

  return (
    <div className="space-y-8">
      <div role="tablist" aria-label="Student sections" className="flex gap-1 rounded-2xl bg-secondary/80 p-1.5 border border-border/60">
        {tabs.map((t) => {
          const selected = active === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              id={`tab-${t.key}`}
              aria-selected={selected}
              aria-controls={`panel-${t.key}`}
              onClick={() => select(t.key)}
              className={`flex-1 min-w-0 flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-extrabold transition-all cursor-pointer ${
                selected ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span aria-hidden>{t.icon}</span>
              <span className="truncate">{t.label}</span>
              {t.count !== undefined && (
                <span
                  className={`text-[11px] rounded-full px-2 py-0.5 ${
                    t.key === "todo" && t.count > 0 ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tabs.map((t) => (
        <div key={t.key} role="tabpanel" id={`panel-${t.key}`} aria-labelledby={`tab-${t.key}`} hidden={active !== t.key}>
          {panels[t.key]}
        </div>
      ))}
    </div>
  );
}
