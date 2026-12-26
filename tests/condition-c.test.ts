import { describe, expect, it } from "vitest";
import { decideC, parseOutput } from "../src/conditions/c/index.ts";
import { ApiError, type ModelClient, type ModelRequest } from "../src/conditions/c/model.ts";
import { assertValid, loadScenarios } from "../src/runner/load.ts";
import { abcMarkdown, cCounts, consistencyRows, cSummaryRows, scenarioMedianRows, spread } from "../src/runner/report-c.ts";
import { summaryRow } from "../src/runner/report.ts";
import { MAX_API_TRIES, runScenarioC, type RawCall } from "../src/runner/run-c.ts";
import { planA } from "../src/conditions/a/index.ts";
import { beginEvent, initialPlan, initialState, runScenario } from "../src/runner/run.ts";
import type { Operation, Scenario } from "../src/types.ts";

const [s1, s2, s3] = loadScenarios() as [Scenario, Scenario, Scenario];
const move = (activityId: string, start: string, end: string): Operation => ({ op: "move", activityId, start, end });
const answer = (...operations: Operation[]) => JSON.stringify({ reason: "gerekçe", operations });

/** Sırayla verilen yanıtları döndüren sahte model; yanıt bitince "değişiklik yok" der. */
function mock(...replies: (string | Error)[]) {
  const requests: ModelRequest[] = [];
  const client: ModelClient = {
    provider: "mock", model: "mock", params: {},
    async generate(request) {
      requests.push(request);
      const reply = replies.shift() ?? answer();
      if (reply instanceof Error) throw reply;
      return { text: reply, modelVersion: "mock-1", raw: { reply } };
    },
  };
  return { client, requests };
}
const wait = async () => {};
const good = answer(move("A1", "18:40", "19:10"));
const conflict = answer(move("A1", "18:00", "18:30")); // 18:40'a uzayan işle çakışır

describe("C kararı", () => {
  const { plan, state } = beginEvent(initialPlan(s1), initialState(s1), s1.events[0]!);
  const decide = (client: ModelClient) => decideC(client, s1.events[0]!, [], plan, state);

  it("geçerli öneriyi ilk denemede kabul eder", async () => {
    const d = await decide(mock(good).client);
    expect(d).toMatchObject({ outcome: "valid", proposal: { condition: "C", eventId: "S1-E1", basePlanVersion: 0 } });
    expect(d.attempts).toHaveLength(1);
    expect(() => assertValid("proposal", d.proposal)).not.toThrow();
  });
  it("boş işlem listesi null öneridir", async () => {
    expect(await decide(mock(answer()).client)).toMatchObject({ outcome: "no_change", proposal: null });
  });
  it("ihlalleri modele geri bildirir ve yeniden üretir", async () => {
    const { client, requests } = mock(conflict, good);
    const d = await decide(client);
    expect(d.attempts.map((a) => a.status)).toEqual(["rule_violation", "valid"]);
    expect(requests[1]!.messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(requests[1]!.messages[2]!.text).toContain("R-T1: A1 18:00–18:30, F1 ile 30 dk çakışıyor");
  });
  it("üç denemede geçersizse durur", async () => {
    const { client, requests } = mock(conflict, "bozuk", conflict, good);
    const d = await decide(client);
    expect(d.outcome).toBe("failed");
    expect(d.attempts.map((a) => a.status)).toEqual(["rule_violation", "invalid_output", "rule_violation"]);
    expect(requests).toHaveLength(3);
  });
});

describe("çıktı denetimi", () => {
  const plan = initialPlan(s1);
  it.each([
    ["JSON değil", ""],
    ["alan eksik", "{}"],
    ["bilinmeyen etkinlik", answer(move("A9", "20:00", "20:30"))],
    ["sabit sorumluluk", answer({ op: "drop", activityId: "F1" })],
    ["ters aralık", answer(move("A1", "20:30", "20:00"))],
    ["saat biçimi", answer(move("A1", "8:00", "24:30"))],
    ["yinelenen işlem", answer(move("A1", "20:00", "20:10"), { op: "drop", activityId: "A1" })],
    ["bilinmeyen işlem", JSON.stringify({ reason: "", operations: [{ op: "add", activityId: "A1" }] })],
  ])("%s reddedilir", (_name, text) => {
    expect(parseOutput(text, plan).errors.length).toBeGreaterThan(0);
  });
});

describe("C koşucusu", () => {
  it("beklenen sonucu, tanımlı yanıtı, olay türünü ve sonraki olayları modele göstermez", async () => {
    for (const s of [s1, s2, s3]) {
      const { client, requests } = mock();
      await runScenarioC(s, 1, client, { wait });
      for (const [i, r] of requests.entries()) {
        const text = JSON.stringify(r);
        for (const word of ["expected", "updateNeeded", "userResponse", "mustNotViolate", "minDurations", s.title]) {
          expect(text).not.toContain(word);
        }
        expect(Object.keys(JSON.parse(r.messages[0]!.text))).toEqual(["event", "log", "state", "plan"]);
        expect(JSON.parse(r.messages[0]!.text).event).not.toHaveProperty("type");
        for (const later of s.events.slice(i + 1)) {
          if (later.active) expect(text).not.toContain(later.active.text);
        }
      }
    }
  });
  it("kabul edilen öneriyi uygular, reddedileni uygulamaz", async () => {
    const accepted = await runScenarioC(s1, 1, mock(good).client, { wait });
    expect(accepted[0]!.plan.version).toBe(1);
    expect(accepted[2]!.plan.items[0]).toMatchObject({ start: "18:40", status: "done" });
    const rejected = await runScenarioC(s3, 1, mock(answer(), answer(move("A1", "17:45", "18:15"))).client, { wait });
    expect(rejected[1]).toMatchObject({ presented: true, applied: false, plan: { version: 0 } });
    expect(rejected.flatMap((r) => r.violations).filter((v) => v.ruleId === "R-O1")).toEqual([]);
  });
  it("üç denemede geçersizse planı korur ve kaydeder", async () => {
    const [r] = await runScenarioC(s1, 1, mock(conflict, conflict, conflict).client, { wait });
    expect(r).toMatchObject({ presented: false, applied: false, plan: { version: 0 }, decision: { outcome: "failed" } });
  });
  it("API hatasını deneme saymaz, kalıcı hatada durur", async () => {
    const calls: RawCall[] = [];
    const busy = () => new ApiError(503, "unavailable", true);
    const [r] = await runScenarioC(s1, 1, mock(busy(), good).client, { wait, onCall: (c) => calls.push(c) });
    expect(r!.decision.attempts).toHaveLength(1);
    expect(calls.slice(0, 2).map((c) => [c.attempt, c.apiTry, c.apiError?.status])).toEqual([[1, 1, 503], [1, 2, undefined]]);

    const down = mock(...Array.from({ length: MAX_API_TRIES }, busy));
    await expect(runScenarioC(s1, 1, down.client, { wait })).rejects.toThrow(ApiError);
    const denied = mock(new ApiError(401, "invalid_api_key", false));
    await expect(runScenarioC(s1, 1, denied.client, { wait })).rejects.toThrow(ApiError);
    expect(denied.requests).toHaveLength(1);
  });
});

it("C ölçütleri elle hesaplanan değerleri verir", async () => {
  // Tekrar 1: E1 ilk denemede geçerli, E2 ve E3 değişiklik yok.
  // Tekrar 2: E1 ikinci denemede geçerli, E2 üç denemede başarısız, E3 değişiklik yok.
  const past = answer(move("A3", "18:00", "18:20"));
  const rows = [
    ...await runScenarioC(s1, 1, mock(good).client, { wait }),
    ...await runScenarioC(s1, 2, mock(conflict, good, past, past, past).client, { wait }),
  ];
  expect(cCounts(rows)).toEqual({
    events: 6, first_proposals: 3, first_proposals_valid: 1, proposals: 6, proposals_not_presentable: 4,
    rule_violation_outputs: 4, invalid_outputs: 0, valid_events: 2, attempts_in_valid_events: 3, failed_events: 1,
  });
  const summary = cSummaryRows(rows);
  expect(summary.map((r) => r["repetition"])).toEqual([1, 2, "mean", "sd", "min", "median", "max"]);
  expect(summary[1]).toMatchObject({
    unnecessary_change_rate: "0.500000", missed_update_rate: "0.000000", first_try_valid_rate: "0.000000",
    extra_changes: "0.000000", not_presentable_rate: "0.800000", mean_attempts_valid: "2.000000", failed_event_rate: "0.333333",
  });
  expect(summary[2]).toMatchObject({ mean_attempts_valid: "1.500000" });
  expect(scenarioMedianRows(rows)).toHaveLength(1);
  expect(consistencyRows(rows)[0]).toMatchObject({ event: "S1-E1", distinct_decisions: 1, agreement: "1.000000" });
  expect(consistencyRows(rows)[1]).toMatchObject({ distinct_decisions: 2, most_common_count: 1 });
  const ab = summaryRow("C", rows);
  expect(abcMarkdown(ab, ab, runScenario(s1, "A", planA), rows, { model: "mock", apiErrors: 0 })).toContain("| %33,3 (1/3) |");
});

it("yayılım örneklem standart sapmasını kullanır", () => {
  expect(spread([1, 2, 3, 4])).toEqual({ mean: 2.5, sd: Math.sqrt(5 / 3), min: 1, median: 2.5, max: 4 });
});
