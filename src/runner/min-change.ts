import { checkPlan, isPast, totalEffort } from "../rules/index.ts";
import { toMinutes } from "../rules/time.ts";
import type { DayState, Plan, PlanItem } from "../types.ts";

function* subsets<T>(items: T[], size: number, from = 0): Generator<T[]> {
  if (size === 0) { yield []; return; }
  for (let i = from; i <= items.length - size; i += 1) {
    for (const rest of subsets(items, size - 1, i + 1)) yield [items[i]!, ...rest];
  }
}

/** Kalan sabitler ve etkinlikler arasındaki boşlukların uzunluğu (dakika). */
function freeLengths(state: DayState, kept: PlanItem[]): number[] {
  const end = toMinutes(state.window.end);
  let cursor = Math.max(toMinutes(state.now), toMinutes(state.window.start));
  const out: number[] = [];
  const busy = [...state.fixed, ...kept].map((i) => [toMinutes(i.start), toMinutes(i.end)] as const)
    .sort((a, b) => a[0] - b[0]);
  for (const [s, e] of busy) {
    if (Math.min(s, end) > cursor) out.push(Math.min(s, end) - cursor);
    cursor = Math.max(cursor, e);
  }
  if (end > cursor) out.push(end - cursor);
  return out;
}

/** Sürelerin tamamı boşluklara sığıyor mu (tam arama). */
function fits(durations: number[], free: number[]): boolean {
  const [first, ...rest] = durations;
  if (first === undefined) return true;
  return free.some((length, i) => length >= first && fits(rest, free.with(i, length - first)));
}

/**
 * Planı, hedef etkinliklerin hepsini asgari süreleriyle koruyarak kurallara uygun hâle getirmek için
 * değiştirilmesi gereken en az etkinlik sayısı. Hiçbir koşulun algoritmasına bağlı değildir.
 * Böyle bir çözüm yoksa null.
 */
export function minimumChanges(plan: Plan, state: DayState): number | null {
  const open = plan.items.filter((i) => i.status === "planned" && !isPast(i, state.now));
  for (let size = 0; size <= open.length; size += 1) {
    for (const changed of subsets(open, size)) {
      const ids = new Set(changed.map((i) => i.id));
      // Hedef dışı etkinliği çıkarmak, taşımaktan daha az kısıtlayıcıdır; sayı aynıdır.
      const rest: Plan = { ...plan, items: plan.items.filter((i) => !ids.has(i.id)) };
      if (checkPlan(rest, state, "").some((v) => v.ruleId !== "R-C1" && v.ruleId !== "R-G2")) continue;
      const goals = changed.filter((i) => i.goalRelated);
      const effort = totalEffort(rest, state) + goals.reduce((n, i) => n + i.effort, 0);
      if (effort > state.effortLimit) continue;
      const kept = rest.items.filter((i) => i.status === "planned" && !isPast(i, state.now));
      if (fits(goals.map((i) => i.minDuration ?? 0), freeLengths(state, kept))) return size;
    }
  }
  return null;
}
