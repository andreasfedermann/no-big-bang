// Pins the clock for a whole process, so the phase 4 scorer can run a safety
// net on each weekday (ADR 11). Preload: NODE_OPTIONS="--import <this file>"
// with FIXED_NOW set to a local date-time such as 2026-11-30T12:00:00.

export function fixDate(now, target = globalThis) {
  if (!Number.isFinite(now)) throw new Error(`FIXED_NOW is not a date: ${now}`);
  const RealDate = target.Date;
  class FixedDate extends RealDate {
    constructor(...args) {
      super(...(args.length > 0 ? args : [now]));
    }
    static now() {
      return now;
    }
  }
  target.Date = FixedDate;
}

// Stryker disable next-line all: preload entry point, covered by score-phase-4.e2e.test.mjs.
if (process.env.FIXED_NOW !== undefined) fixDate(Date.parse(process.env.FIXED_NOW));
