/**
 * Verbose logging is off by default. Enable with VERBOSE_LOGS=true in .env
 * (restart the server). Errors are always logged via console.error directly.
 */
export const VERBOSE = ["1", "true", "yes", "on"].includes(
  (process.env.VERBOSE_LOGS ?? "").toLowerCase(),
);

export function vlog(...args: unknown[]): void {
  if (VERBOSE) console.log(...args);
}

export function vwarn(...args: unknown[]): void {
  if (VERBOSE) console.warn(...args);
}
