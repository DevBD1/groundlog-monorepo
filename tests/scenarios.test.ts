import { readdirSync, readFileSync } from "node:fs";
import { Ajv2020 } from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import type { Scenario } from "../src/types.ts";

const readJson = (path: string) =>
  JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const listJson = (dir: string) =>
  readdirSync(new URL(`../${dir}/`, import.meta.url)).filter((f) => f.endsWith(".json"))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));

const ajv = new Ajv2020({ allErrors: true, strict: true });
for (const file of listJson("schemas")) ajv.addSchema(readJson(`schemas/${file}`));
const validator = (name: string) =>
  ajv.getSchema(`https://groundlog.local/schemas/${name}.schema.json`)!;

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

it("tüm şemalar derlenir", () => {
  for (const name of ["scenario", "plan", "proposal", "violation"]) {
    expect(validator(name), name).toBeTypeOf("function");
  }
});

it("on senaryo altı olay türünü ve 27 olayı kapsar", () => {
  const all = listJson("scenarios").map((f) => readJson(`scenarios/${f}`) as Scenario);
  const events = all.flatMap((s) => s.events);
  expect(all.map((s) => s.id)).toEqual(["S1", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9", "S10"]);
  expect(new Set(events.map((e) => e.type)).size).toBe(6);
  expect(events).toHaveLength(27);
  expect(events.filter((e) => e.expected.updateNeeded)).toHaveLength(11);
});

describe.each(listJson("scenarios"))("%s", (file) => {
  const s = readJson(`scenarios/${file}`) as Scenario;

  it("şemaya uyar", () => {
    const validate = validator("scenario");
    validate(s);
    expect(validate.errors ?? []).toEqual([]);
  });

  it("hedef etkinlikte minDuration yoksa veya bilinmeyen alan varsa reddedilir", () => {
    const noMin = structuredClone(s);
    delete noMin.activities.find((a) => a.goalRelated)!.minDuration;
    expect(validator("scenario")(noMin)).toBe(false);
    expect(validator("scenario")({ ...s, fazla: 1 })).toBe(false);
  });

  it("başlangıç planı geçerlidir", () => {
    const items = [...s.fixed, ...s.activities].sort((a, b) => minutes(a.start) - minutes(b.start));
    for (const [i, item] of items.entries()) {
      expect(minutes(item.start)).toBeLessThan(minutes(item.end));
      const next = items[i + 1];
      if (next) expect(minutes(item.end)).toBeLessThanOrEqual(minutes(next.start));
    }
    for (const a of s.activities) {
      expect(minutes(a.start)).toBeGreaterThanOrEqual(minutes(s.window.start));
      expect(minutes(a.end)).toBeLessThanOrEqual(minutes(s.window.end));
      if (a.goalRelated) expect(minutes(a.end) - minutes(a.start)).toBeGreaterThanOrEqual(a.minDuration!);
    }
    expect(items.reduce((sum, i) => sum + i.effort, 0)).toBeLessThanOrEqual(s.effortLimit);
  });

  it("olaylar sıralı, başvurular ve asgari süreler tutarlıdır", () => {
    const times = s.events.map((e) => minutes(e.at));
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(s.events.map((e) => e.type))).toEqual(new Set(s.eventTypes));
    const goals = Object.fromEntries(
      s.activities.filter((a) => a.goalRelated).map((a) => [a.id, a.minDuration]),
    );
    const fixedIds = new Set(s.fixed.map((f) => f.id));
    const activityIds = new Set(s.activities.map((a) => a.id));
    for (const e of s.events) {
      expect(e.expected.minDurations).toEqual(goals);
      for (const c of e.changes) {
        if (c.kind === "extendFixed" || c.kind === "removeFixed") expect(fixedIds).toContain(c.id);
        if (c.kind === "markDone") expect(activityIds).toContain(c.activityId);
        if (c.kind === "addFixed") fixedIds.add(c.item.id);
      }
    }
  });
});
