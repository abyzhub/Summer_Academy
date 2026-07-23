"use client";

import React, { useState, useEffect, useRef } from "react";
import { Clock, Pause, Play } from "lucide-react";

interface Props {
  onTimeChange?: (seconds: number) => void;
  isRunning?: boolean;
  initialSeconds?: number;
}

export function TimerDisplay({ onTimeChange, isRunning = true, initialSeconds = 0 }: Props) {
  const [seconds, setSeconds] = useState(initialSeconds);
  const [paused, setPaused] = useState(!isRunning);

  const onTimeChangeRef = useRef(onTimeChange);
  useEffect(() => {
    onTimeChangeRef.current = onTimeChange;
  }, [onTimeChange]);

  useEffect(() => {
    if (paused) return;

    const interval = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, [paused]);

  useEffect(() => {
    if (seconds > 0 && onTimeChangeRef.current) {
      onTimeChangeRef.current(seconds);
    }
  }, [seconds]);

  const formatTime = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;

    if (hrs > 0) {
      return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-border bg-secondary/40 text-foreground text-xs font-mono font-bold shadow-xs">
      <Clock className="h-3.5 w-3.5 text-primary shrink-0" />
      <span>{formatTime(seconds)}</span>

      <button
        type="button"
        onClick={() => setPaused(!paused)}
        className="ml-1 p-0.5 rounded hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors"
        title={paused ? "Resume Timer" : "Pause Timer"}
      >
        {paused ? <Play className="h-3 w-3 text-emerald-500 fill-emerald-500" /> : <Pause className="h-3 w-3" />}
      </button>
    </div>
  );
}

