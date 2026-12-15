"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, Check, AlertCircle } from "lucide-react";

/**
 * PIN entry for the parent area. On success the server sets an httpOnly session cookie
 * and the page re-renders server-side with the dashboard data.
 */
export function ParentPinGate() {
  const router = useRouter();
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isVerifying) return;
    setPinError(null);
    setIsVerifying(true);

    try {
      const res = await fetch("/api/parent/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinInput }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.isValid) {
        router.refresh();
        return;
      }
      setPinError(data.error || "Incorrect PIN. Please try again.");
      setPinInput("");
    } catch (err) {
      console.error("PIN verification error:", err);
      setPinError("Verification error. Try again.");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleKeypadClick = (num: string) => {
    setPinError(null);
    if (pinInput.length < 4) {
      setPinInput((prev) => prev + num);
    }
  };

  const handleKeypadClear = () => {
    setPinInput("");
  };

  return (
    <div className="flex items-center justify-center py-10 sm:py-16 md:py-24 max-w-sm mx-auto animate-fade-in">
      <div className="w-full rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-lg text-center space-y-6">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive border border-destructive/20 shadow-sm">
          <Lock className="h-6 w-6" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-title font-extrabold tracking-tight">Parent Dashboard Gate</h2>
          <p className="text-xs text-muted-foreground">Enter your 4-digit PIN to access supervisor settings.</p>
        </div>

        <form onSubmit={handlePinSubmit} className="space-y-6">
          <div className="flex justify-center gap-4 py-2">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`h-4 w-4 rounded-full border transition-all ${
                  pinInput.length > idx ? "bg-primary border-primary scale-110" : "border-border bg-secondary"
                }`}
              />
            ))}
          </div>

          {pinError && (
            <div className="flex items-center gap-1.5 justify-center text-xs font-bold text-destructive">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>{pinError}</span>
            </div>
          )}

          <div className="grid grid-cols-3 gap-3 max-w-[240px] mx-auto">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleKeypadClick(num)}
                className="h-12 w-12 rounded-xl bg-secondary/80 hover:bg-secondary border border-border text-sm font-black active:scale-95 transition-all"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={handleKeypadClear}
              className="h-12 w-12 rounded-xl bg-secondary/40 text-muted-foreground hover:text-foreground text-xs font-bold active:scale-95 transition-all"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handleKeypadClick("0")}
              className="h-12 w-12 rounded-xl bg-secondary/80 hover:bg-secondary border border-border text-sm font-black active:scale-95 transition-all"
            >
              0
            </button>
            <button
              type="submit"
              disabled={pinInput.length !== 4 || isVerifying}
              className="h-12 w-12 rounded-xl bg-primary disabled:opacity-40 text-primary-foreground text-xs font-black active:scale-95 transition-all flex items-center justify-center"
            >
              <Check className="h-5 w-5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
