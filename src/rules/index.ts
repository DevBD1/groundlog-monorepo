import type { DayState, FixedItem, Plan, PlanItem, Proposal, RuleId, Violation } from "../types.ts";
import { duration, overlapMinutes, toMinutes } from "./time.ts";

/** Bu kurallardan birini ihlal eden öneri kullanıcıya sunulmaz (2209-A formu; yapı kuralları öneri). */
export const BLOCKING: ReadonlySet<RuleId> = new Set(["R-T1", "R-T2", "R-C1", "R-G1", "R-S1", "R-S2"]);

export const isPast = (item: PlanItem, now: string): boolean => toMinutes(item.end) <= toMinutes(now);

export const fixedConflicts = (item: PlanItem, fixed: FixedItem[]): FixedItem[] =>
  fixed.filter((f) => overlapMinutes(item, f) > 0);

export const outsideWindow = (item: PlanItem, window: DayState["window"]): boolean =>
  toMinutes(item.start) < toMinutes(window.start) || toMinutes(item.end) > toMinutes(window.end);

export const meetsMinimum = (item: PlanItem): boolean =>
  item.status !== "dropped" && duration(item) >= (item.minDuration ?? 0);

export const totalEffort = (plan: Plan, state: DayState): number =>
  [...state.fixed, ...plan.items.filter((i) => i.status !== "dropped")].reduce((sum, i) => sum + i.effort, 0);

const label = (i: { id: string; start: string; end: string }) => `${i.id} ${i.start}–${i.end}`;

export function checkPlan(plan: Plan, state: DayState, eventId: string): Violation[] {
  const out: Violation[] = [];
  const add = (ruleId: RuleId, itemIds: string[], message: string) =>
    out.push({ ruleId, eventId, itemIds, message });

  // Zaman ve çakışma kuralları yalnızca bitmemiş, planned etkinliklere bakar.
  const open = plan.items.filter((i) => i.status === "planned" && !isPast(i, state.now));

  for (const a of open) {
    for (const f of fixedConflicts(a, state.fixed)) {
      add("R-T1", [a.id, f.id], `${label(a)}, ${f.id} ile ${overlapMinutes(a, f)} dk çakışıyor`);
    }
    if (outsideWindow(a, state.window)) {
      add("R-T2", [a.id], `${label(a)}, ${state.window.start}–${state.window.end} aralığını aşıyor`);
    }
  }
  for (const [n, a] of open.entries()) {
    for (const b of open.slice(n + 1)) {
      const minutes = overlapMinutes(a, b);
      if (minutes > 0) add("R-S1", [a.id, b.id], `${label(a)}, ${label(b)} ile ${minutes} dk üst üste biniyor`);
    }
  }
  const effort = totalEffort(plan, state);
  if (effort > state.effortLimit) {
    add("R-C1", [], `Toplam efor ${effort}, sınır ${state.effortLimit}`);
  }
  if (plan.coreGoal.id !== state.coreGoal.id || plan.coreGoal.text !== state.coreGoal.text) {
    add("R-G1", [], "Plandaki temel hedef senaryodakinden farklı");
  }
  for (const a of plan.items) {
    if (a.goalRelated && !meetsMinimum(a)) {
      add("R-G2", [a.id], a.status === "dropped"
        ? `${a.id} plandan çıkarılmış`
        : `${a.id} ${duration(a)} dk, asgari ${a.minDuration} dk`);
    }
  }
  return out;
}

export function applyProposal(base: Plan, p: Proposal): Plan {
  if (p.basePlanVersion !== base.version) {
    throw new Error(`Öneri sürüm ${p.basePlanVersion} için, plan sürümü ${base.version}`);
  }
  const next = structuredClone(base);
  for (const op of p.operations) {
    const item = next.items.find((i) => i.id === op.activityId);
    if (!item) throw new Error(`Bilinmeyen etkinlik: ${op.activityId}`);
    if (op.op === "move") {
      item.start = op.start;
      item.end = op.end;
    } else {
      item.status = "dropped";
    }
  }
  next.version += 1;
  return next;
}

export function checkProposal(base: Plan, p: Proposal, state: DayState):
  { presentable: boolean; violations: Violation[]; next: Plan } {
  const violations: Violation[] = [];
  const add = (id: string, message: string) =>
    violations.push({ ruleId: "R-S2", eventId: p.eventId, itemIds: [id], message });

  for (const op of p.operations) {
    const item = base.items.find((i) => i.id === op.activityId);
    if (!item) continue; // applyProposal hata verir
    if (item.status === "done" || isPast(item, state.now)) {
      add(item.id, `${label(item)} tamamlanmış veya geçmişte`);
    } else if (op.op === "move" && toMinutes(op.start) < toMinutes(state.now)) {
      add(item.id, `${item.id} geçmiş bir saate (${op.start}) taşınıyor`);
    }
  }
  const next = applyProposal(base, p);
  violations.push(...checkPlan(next, state, p.eventId));
  return { presentable: !violations.some((v) => BLOCKING.has(v.ruleId)), violations, next };
}
