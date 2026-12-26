import { checkPlan, isPast, totalEffort } from "../../rules/index.ts";
import { duration, toHHMM, toMinutes } from "../../rules/time.ts";
import type { DayState, Operation, Plan, PlanItem } from "../../types.ts";
import type { Planner } from "../planner.ts";

/** now'dan sonra, sabitlerin ve diğer etkinliklerin dışında kalan boşluklar (dakika). */
function gaps(plan: Plan, state: DayState, exceptId: string): [number, number][] {
  const busy = [...state.fixed, ...plan.items.filter((i) => i.id !== exceptId && i.status !== "dropped")]
    .map((i): [number, number] => [toMinutes(i.start), toMinutes(i.end)])
    .sort((a, b) => a[0] - b[0]);
  const end = toMinutes(state.window.end);
  const out: [number, number][] = [];
  let cursor = Math.max(toMinutes(state.now), toMinutes(state.window.start));
  for (const [s, e] of busy) {
    if (Math.min(s, end) > cursor) out.push([cursor, Math.min(s, end)]);
    cursor = Math.max(cursor, e);
  }
  if (end > cursor) out.push([cursor, end]);
  return out;
}

const minimum = (i: PlanItem): number =>
  i.goalRelated ? (i.minDuration ?? duration(i)) : Math.ceil(duration(i) / 2);

/** B koşulu: çakışanı ertele, yer yoksa kısalt, o da olmazsa düşür; sonra efor sınırını sağla. */
export const planB: Planner = (plan, state, eventId) => {
  const draft = structuredClone(plan);
  const ops = new Map<string, Operation>();

  const violating = new Set(
    checkPlan(draft, state, eventId)
      .filter((v) => v.ruleId === "R-T1" || v.ruleId === "R-T2")
      .map((v) => v.itemIds[0]),
  );
  const toFix = draft.items
    .filter((i) => violating.has(i.id))
    .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));

  for (const item of toFix) {
    const free = gaps(draft, state, item.id);
    const full = duration(item);
    const slot = free.find(([s, e]) => e - s >= full) ?? free.find(([s, e]) => e - s >= minimum(item));
    if (slot) {
      item.start = toHHMM(slot[0]);
      item.end = toHHMM(Math.min(slot[0] + full, slot[1]));
      ops.set(item.id, { op: "move", activityId: item.id, start: item.start, end: item.end });
    } else {
      item.status = "dropped";
      ops.set(item.id, { op: "drop", activityId: item.id });
    }
  }

  const droppable = draft.items
    .filter((i) => i.status === "planned" && !i.goalRelated && !isPast(i, state.now))
    .sort((a, b) => b.priority - a.priority);
  for (const item of droppable) {
    if (totalEffort(draft, state) <= state.effortLimit) break;
    item.status = "dropped";
    ops.set(item.id, { op: "drop", activityId: item.id });
  }

  if (ops.size === 0) return null;
  return { condition: "B", eventId, basePlanVersion: plan.version, operations: [...ops.values()] };
};
