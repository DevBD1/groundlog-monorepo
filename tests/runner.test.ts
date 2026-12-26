import { describe, expect, it } from "vitest";
import { planA } from "../src/conditions/a/index.ts";
import { planB } from "../src/conditions/b/index.ts";
import type { Planner } from "../src/conditions/planner.ts";
import { assertValid, loadScenarios } from "../src/runner/load.ts";
import { distinctConstraintCount } from "../src/runner/report.ts";
import { checkApproval, countRule, initialPlan, runScenario, type EventResult } from "../src/runner/run.ts";
import type { DayState, Plan, PlanItem, RuleId } from "../src/types.ts";

const [s1, s2, s3] = loadScenarios() as [any, any, any];
const run = (s: any, event: string) => runScenario(s, "B", planB).find((r) => r.event.id === event)!;

describe("B algoritması senaryolarda", () => {
  it("S1-E1: yürüyüşü 18:40–19:10'a taşır", () => {
    expect(run(s1, "S1-E1").proposal!.operations).toEqual([{ op: "move", activityId: "A1", start: "18:40", end: "19:10" }]);
  });
  it("S2-E1: efor için hedef dışı A2'yi düşürür", () => {
    expect(run(s2, "S2-E1").proposal!.operations).toEqual([{ op: "drop", activityId: "A2" }]);
  });
  it("S3-E2: yürüyüşü 17:40–18:10'a önerir", () => {
    const r = run(s3, "S3-E2");
    expect(r.proposal!.operations).toEqual([{ op: "move", activityId: "A1", start: "17:40", end: "18:10" }]);
    expect(() => assertValid("proposal", r.proposal)).not.toThrow();
  });
});

describe("B algoritması sınır durumlarda", () => {
  const goal = { id: "G", text: "hedef" };
  const item = (x: Partial<PlanItem>): PlanItem => ({
    id: "A1", title: "Yürüyüş", start: "10:00", end: "10:30", effort: 1,
    goalRelated: true, minDuration: 20, priority: 1, status: "planned", ...x,
  });
  const plan = (...items: PlanItem[]): Plan => ({ version: 0, coreGoal: goal, items });
  const state = (x: Partial<DayState>): DayState => ({
    now: "09:00", window: { start: "09:00", end: "11:00" }, effortLimit: 10, fixed: [], coreGoal: goal, ...x,
  });
  const fixed = (start: string, end: string) => [{ id: "F1", title: "İş", start, end, effort: 0 }];

  it("tam süre sığmazsa asgariye uyan boşluğa kısaltır", () => {
    expect(planB(plan(item({})), state({ fixed: fixed("09:25", "11:00") }), "T")!.operations)
      .toEqual([{ op: "move", activityId: "A1", start: "09:00", end: "09:25" }]);
  });
  it("asgari süre de sığmazsa düşürür", () => {
    expect(planB(plan(item({})), state({ fixed: fixed("09:10", "11:00") }), "T")!.operations)
      .toEqual([{ op: "drop", activityId: "A1" }]);
  });
  it("hedef etkinliği efor için düşürmez", () => {
    expect(planB(plan(item({ effort: 5 })), state({ effortLimit: 3 }), "T")).toBeNull();
  });
  it("hedef dışı etkinlikleri en düşük öncelikliden başlayarak, yeterince düşürür", () => {
    const other = { goalRelated: false, effort: 2 };
    const p = plan(
      item({ id: "X", start: "09:00", end: "09:10", priority: 2, ...other }),
      item({ id: "Y", start: "09:10", end: "09:20", priority: 3, ...other }),
    );
    expect(planB(p, state({ effortLimit: 2 }), "T")!.operations).toEqual([{ op: "drop", activityId: "Y" }]);
  });
});

it("A hiçbir olayda öneri üretmez ve planı değiştirmez", () => {
  for (const s of [s1, s2, s3]) {
    for (const r of runScenario(s, "A", planA)) {
      expect(r.proposal).toBeNull();
      expect(r.plan.version).toBe(0);
    }
  }
});

describe("R-O1: onaysız değişiklik yok", () => {
  it("ret sonrası plan ve sürüm aynı kalır", () => {
    const r = run(s3, "S3-E2");
    expect(r.presented).toBe(true);
    expect(r.applied).toBe(false);
    expect(r.plan).toEqual(initialPlan(s3));
    expect(countRule(r, "R-O1")).toBe(0);
  });
  it("sunulmayan öneri uygulanmaz", () => {
    const bad: Planner = (plan, _state, eventId) => ({
      condition: "B", eventId, basePlanVersion: plan.version,
      operations: [{ op: "move", activityId: "A1", start: "18:00", end: "18:30" }],
    });
    const r = runScenario(s1, "B", bad)[0]!; // 18:40'a uzayan işle çakışır, yanıt accept
    expect(r.presented).toBe(false);
    expect(r.plan.version).toBe(0);
  });
  it("planı doğrudan değiştiren koşul yakalanır", () => {
    const sneaky: Planner = (plan) => { plan.items[0]!.start = "05:00"; return null; };
    expect(countRule(runScenario(s1, "B", sneaky)[0]!, "R-O1")).toBe(1);
    const p = initialPlan(s1);
    expect(checkApproval(p, { ...p, version: 1 }, false, "T")).toHaveLength(1);
    expect(checkApproval(p, { ...p, version: 1 }, true, "T")).toHaveLength(0);
  });
});

describe("tekil kısıt ihlali", () => {
  const [base] = runScenario(s1, "A", planA);
  const row = (scenario: string, ...keys: [RuleId, string[]][]): EventResult => ({
    ...base!, scenario,
    violations: keys.map(([ruleId, itemIds]) => ({ ruleId, itemIds, eventId: "T", message: "" })),
  });
  const t1: [RuleId, string[]] = ["R-T1", ["A1", "F1"]];

  it("süren ihlali bir kez sayar", () => {
    expect(distinctConstraintCount([row("S", t1), row("S", t1), row("S", t1)])).toBe(1);
  });
  it("farklı öğe, kural ve senaryoyu ayrı sayar", () => {
    expect(distinctConstraintCount([
      row("S", t1), row("S", t1, ["R-T1", ["A2", "F1"]], ["R-C1", []]), row("T", t1),
    ])).toBe(4);
  });
  it("ortadan kalkıp dönen ihlali yeniden, kısıt dışı kuralı hiç saymaz", () => {
    expect(distinctConstraintCount([row("S", t1), row("S", ["R-G2", ["A1"]]), row("S", t1)])).toBe(2);
  });
});
