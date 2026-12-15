"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme, ThemeColor } from "@/components/ThemeProvider";
import { 
  Sun, 
  Moon, 
  Home, 
  Lock, 
  Sparkles, 
  ChevronDown, 
  RefreshCw,
  Compass
} from "lucide-react";

interface StudentTheme {
  primaryColor: string;
  isDark: boolean;
  fontPreference: string;
}

interface Student {
  id: string;
  name: string;
  grade: string;
  totalXP: number;
  theme?: StudentTheme | null;
}

export function Navbar({ systemName }: { systemName: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isDark, toggleDark, setDark, themeColor, setThemeColor } = useTheme();
  const [activeStudent, setActiveStudent] = useState<Student | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [showColorDropdown, setShowColorDropdown] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);

  // Extract student ID from path if present (e.g. /student/cldx123...)
  const pathParts = pathname.split("/");
  const studentIdFromPath = pathParts[1] === "student" ? pathParts[2] : null;

  useEffect(() => {
    // Fetch all students for the profile switcher
    const fetchStudents = async () => {
      try {
        const res = await fetch("/api/students");
        if (res.ok) {
          const data = await res.json();
          setStudents(data);
        }
      } catch (err) {
        console.error("Failed to load students in navbar:", err);
      }
    };
    fetchStudents();
  }, [pathname]);

  // Apply the student's saved theme only when switching student, not on every XP refresh
  const themedStudentIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!studentIdFromPath) {
      setActiveStudent(null);
      return;
    }

    const fetchActiveStudent = async () => {
      try {
        const res = await fetch(`/api/students/${studentIdFromPath}`);
        if (res.ok) {
          const data = await res.json();
          setActiveStudent(data);

          // Sync theme with student preference
          if (themedStudentIdRef.current !== data.id) {
            if (data.theme?.primaryColor) setThemeColor(data.theme.primaryColor as ThemeColor);
            if (typeof data.theme?.isDark === "boolean") setDark(data.theme.isDark);
            themedStudentIdRef.current = data.id;
          }
        }
      } catch (err) {
        console.error("Failed to load active student:", err);
      }
    };
    fetchActiveStudent();

    // Refresh XP/level after a worksheet is submitted without needing a full reload
    window.addEventListener("student-progress-updated", fetchActiveStudent);
    return () => window.removeEventListener("student-progress-updated", fetchActiveStudent);
    // pathname: refetch on every navigation so XP is current after finishing a worksheet
  }, [studentIdFromPath, pathname, setThemeColor, setDark]);

  // Level & XP math
  const XP_PER_LEVEL = 100;
  const currentXP = activeStudent?.totalXP || 0;
  const level = Math.floor(currentXP / XP_PER_LEVEL) + 1;
  const xpInLevel = currentXP % XP_PER_LEVEL;
  const progressPercent = Math.min(100, Math.floor((xpInLevel / XP_PER_LEVEL) * 100));

  const colors: { name: string; value: "blue" | "violet" | "emerald" | "amber"; bg: string }[] = [
    { name: "Ocean Blue", value: "blue", bg: "bg-blue-500" },
    { name: "Galaxy Purple", value: "violet", bg: "bg-violet-500" },
    { name: "Forest Emerald", value: "emerald", bg: "bg-emerald-500" },
    { name: "Summer Amber", value: "amber", bg: "bg-amber-500" },
  ];

  const handleColorChange = async (colorValue: "blue" | "violet" | "emerald" | "amber") => {
    setThemeColor(colorValue);
    setShowColorDropdown(false);

    if (activeStudent) {
      try {
        await fetch(`/api/students/${activeStudent.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            primaryColor: colorValue,
            isDark: isDark,
            fontPreference: activeStudent.theme?.fontPreference || "Inter",
          }),
        });
      } catch (err) {
        console.error("Failed to save student theme:", err);
      }
    }
  };

  const handleDarkToggle = async () => {
    const nextDark = !isDark;
    toggleDark();
    
    if (activeStudent) {
      try {
        await fetch(`/api/students/${activeStudent.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            primaryColor: themeColor,
            isDark: nextDark,
            fontPreference: activeStudent.theme?.fontPreference || "Inter",
          }),
        });
      } catch (err) {
        console.error("Failed to save student theme:", err);
      }
    }
  };

  return (
    <nav className="print:hidden sticky top-0 z-50 w-full border-b border-border/80 bg-background/95 backdrop-blur-md transition-all">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          {/* Left: Brand & Links */}
          <div className="flex items-center gap-6">
            <Link href="/" className="flex items-center gap-2 font-title text-xl font-bold tracking-tight text-primary">
              <Compass className="h-6 w-6 animate-pulse-slow" />
              <span className="hidden sm:inline">{systemName}</span>
              {/* Phones: drop a leading possessive ("Dad's Winter Academy" -> "Winter Academy") to save space */}
              <span className="sm:hidden">{systemName.replace(/^.*?['’]s\s+/i, "")}</span>
            </Link>
            
            <div className="hidden md:flex items-center gap-4">
              <Link
                href="/"
                className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <Home className="h-4 w-4" />
                Home
              </Link>
            </div>
          </div>

          {/* Center: Student Progress info if active */}
          {activeStudent && (
            <div className="hidden md:flex flex-1 max-w-md mx-8 items-center gap-4">
              <div className="flex items-center gap-2 shrink-0">
                <div className={`flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary font-bold border border-primary/20`}>
                  {activeStudent.name[0]}
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold leading-none">{activeStudent.name}</span>
                  <span className="text-[10px] text-muted-foreground">{activeStudent.grade}</span>
                </div>
              </div>
              <div className="flex-grow flex flex-col">
                <div className="flex justify-between text-[11px] font-bold mb-1">
                  <span>Level {level}</span>
                  <span className="text-muted-foreground">{xpInLevel}/{XP_PER_LEVEL} XP</span>
                </div>
                <div className="h-2 w-full rounded-full bg-secondary overflow-hidden border border-border/50">
                  <div 
                    className="h-full rounded-full bg-primary transition-all duration-500 ease-out" 
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Right: Actions (Theme, Switcher, Parent) */}
          <div className="flex items-center gap-2">
            {/* Active Student mobile summary badge */}
            {activeStudent && (
              <div className="flex md:hidden items-center gap-1.5 bg-secondary/80 rounded-full py-1 px-2.5 border border-border">
                <span className="text-[11px] font-bold text-primary">Lv.{level}</span>
                <div className="h-1.5 w-8 rounded-full bg-background overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${progressPercent}%` }} />
                </div>
              </div>
            )}

            {/* Student Switcher Dropdown */}
            {students.length > 0 && activeStudent && (
              <div className="relative">
                <button
                  onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                  className="flex items-center gap-1.5 rounded-full bg-secondary/80 hover:bg-secondary border border-border py-1.5 px-3 text-xs font-bold transition-all"
                >
                  <RefreshCw className="h-3 w-3 text-muted-foreground" />
                  <span className="max-w-[80px] truncate">{activeStudent.name}</span>
                  <ChevronDown className="h-3 w-3 text-muted-foreground" />
                </button>

                {showProfileDropdown && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setShowProfileDropdown(false)} />
                    <div className="absolute right-0 mt-2 z-20 w-48 origin-top-right rounded-lg border border-border bg-card p-1 shadow-lg">
                      <div className="px-3 py-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                        Switch Student
                      </div>
                      {students.map((student) => (
                        <button
                          key={student.id}
                          onClick={() => {
                            setShowProfileDropdown(false);
                            router.push(`/student/${student.id}`);
                          }}
                          className={`w-full flex items-center justify-between rounded-md px-3 py-2 text-left text-xs font-bold transition-all ${
                            student.id === activeStudent.id
                              ? "bg-primary/10 text-primary"
                              : "hover:bg-muted text-foreground"
                          }`}
                        >
                          <span>{student.name}</span>
                          <span className="text-[10px] text-muted-foreground font-normal">{student.grade}</span>
                        </button>
                      ))}
                      <div className="border-t border-border my-1" />
                      <Link
                        href="/"
                        className="w-full flex items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-bold hover:bg-muted text-foreground"
                        onClick={() => setShowProfileDropdown(false)}
                      >
                        <Home className="h-3 w-3 text-muted-foreground" />
                        Exit to Home
                      </Link>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Custom Theme Color Picker */}
            <div className="relative">
              <button
                onClick={() => setShowColorDropdown(!showColorDropdown)}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground transition-all"
                title="Change Color Palette"
              >
                <Sparkles className="h-5 w-5 text-primary" />
              </button>

              {showColorDropdown && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowColorDropdown(false)} />
                  <div className="absolute right-0 mt-2 z-20 w-44 origin-top-right rounded-lg border border-border bg-card p-1 shadow-lg">
                    <div className="px-3 py-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                      Academy Colors
                    </div>
                    {colors.map((c) => (
                      <button
                        key={c.value}
                        onClick={() => handleColorChange(c.value)}
                        className={`w-full flex items-center gap-2.5 rounded-md px-3 py-1.5 text-left text-xs font-bold hover:bg-muted transition-all ${
                          themeColor === c.value ? "text-primary bg-primary/5" : "text-foreground"
                        }`}
                      >
                        <span className={`h-3 w-3 rounded-full ${c.bg}`} />
                        <span>{c.name}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Dark Mode Toggle */}
            <button
              onClick={handleDarkToggle}
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground transition-all"
              title="Toggle Light/Dark Mode"
            >
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            {/* Parent Portal lock button */}
            <Link
              href="/parent"
              className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold border transition-all ${
                pathname.startsWith("/parent")
                  ? "bg-destructive text-destructive-foreground border-destructive"
                  : "bg-background hover:bg-secondary text-foreground border-border hover:border-foreground/50"
              }`}
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Parent</span>
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
}
