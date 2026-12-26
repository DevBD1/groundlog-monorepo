import type { DayState, Plan, Proposal } from "../types.ts";

/** Olay sonrası duruma bakıp öneri döner; değişiklik gerekmiyorsa null. */
export type Planner = (plan: Plan, state: DayState, eventId: string) => Proposal | null;
