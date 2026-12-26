import type { HHMM } from "../types.ts";

export interface Span { start: HHMM; end: HHMM }

export const toMinutes = (t: HHMM): number => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

export const toHHMM = (m: number): HHMM =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export const duration = (s: Span): number => toMinutes(s.end) - toMinutes(s.start);

export const overlapMinutes = (a: Span, b: Span): number =>
  Math.max(0, Math.min(toMinutes(a.end), toMinutes(b.end)) - Math.max(toMinutes(a.start), toMinutes(b.start)));
