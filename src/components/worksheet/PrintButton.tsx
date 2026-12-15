"use client";

import React from "react";
import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-black text-white"
    >
      <Printer className="h-4 w-4" />
      Print
    </button>
  );
}
