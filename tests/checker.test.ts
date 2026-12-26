import { describe, expect, it } from "vitest";
import { applyProposal, checkProposal } from "../src/rules/index.ts";
import { fixtures, runSelfTest } from "../src/rules/selftest.ts";
import type { DayState, Plan } from "../src/types.ts";

describe("kural denetleyici öz testi", () => {
  it("7 ihlal ve 1 temiz plan içerir", () => {
    expect(fixtures).toHaveLength(8);
    expect(new Set(fixtures.map((f) => f.expected)).size).toBe(8);
  });
  it.each(runSelfTest())("$fixture", (row) => {
    expect(row.found).toEqual(row.expected ? [row.expected] : []);
    expect(row.passed).toBe(true);
  });
});

const base: Plan = {
  version: 0,
  coreGoal: { id: "G", text: "hedef" },
  items: [{ id: "A1", title: "Yürüyüş", start: "10:00", end: "10:30", effort: 1, goalRelated: false, priority: 1, status: "planned" }],
};
const state: DayState = {
  now: "09:00", window: { start: "07:00", end: "22:00" }, effortLimit: 5, coreGoal: base.coreGoal,
  fixed: [{ id: "F1", title: "İş", start: "12:00", end: "13:00", effort: 1 }],
};
const move = (start: string, end: string) => ({
  condition: "B" as const, eventId: "T", basePlanVersion: 0,
  operations: [{ op: "move" as const, activityId: "A1", start, end }],
});

it("sınırı paylaşan aralıklar çakışma sayılmaz", () => {
  expect(checkProposal(base, move("11:30", "12:00"), state).violations).toEqual([]);
});

it("kısıtı ihlal eden öneri sunulmaz (form)", () => {
  expect(checkProposal(base, move("12:30", "13:30"), state).presentable).toBe(false);
  expect(checkProposal(base, move("21:45", "22:15"), state).presentable).toBe(false);
  expect(checkProposal(base, move("11:00", "11:30"), { ...state, effortLimit: 1 }).presentable).toBe(false);
});

it("geçmiş bir saate taşıma R-S2 ihlalidir", () => {
  expect(checkProposal(base, move("08:00", "08:30"), state).violations.map((v) => v.ruleId)).toEqual(["R-S2"]);
});

it("applyProposal girdiyi değiştirmez ve sürümü 1 artırır", () => {
  const before = structuredClone(base);
  expect(applyProposal(base, move("11:00", "11:30")).version).toBe(1);
  expect(base).toEqual(before);
});
