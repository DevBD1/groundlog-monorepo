import { BLOCKING, checkProposal } from "../../rules/index.ts";
import { toMinutes } from "../../rules/time.ts";
import type { DayState, Operation, Plan, Proposal, ScenarioEvent, Violation } from "../../types.ts";
import type { Message, ModelClient, ModelResponse } from "./model.ts";
import { buildFeedback, buildInput, OUTPUT_SCHEMA, SYSTEM_PROMPT, type LogEntry } from "./prompt.ts";

/** İlk üretim ve en fazla iki yeniden üretim (2209-A formu). */
export const MAX_ATTEMPTS = 3;

/**
 * no_change: işlem yok. valid: sunulabilir öneri.
 * rule_violation: denetleyici reddetti. invalid_output: çıktı öneri olarak okunamadı.
 */
export type AttemptStatus = "no_change" | "valid" | "rule_violation" | "invalid_output";

export interface Attempt {
  status: AttemptStatus;
  proposal: Proposal | null;
  reason: string;
  formatErrors: string[];
  /** Önerinin sunulmasını engelleyen ihlaller. */
  violations: Violation[];
  response: ModelResponse;
}

export type Outcome = "no_change" | "valid" | "failed";

export interface Decision {
  outcome: Outcome;
  /** valid ise sunulacak öneri; failed ise son okunabilen öneri (sunulmaz); no_change ise null. */
  proposal: Proposal | null;
  attempts: Attempt[];
}

const HHMM = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Yapılandırılmış çıktı tek başına güvence sayılmaz; biçim ve başvurular burada yeniden denetlenir. */
export function parseOutput(text: string, plan: Plan): { reason: string; operations: Operation[]; errors: string[] } {
  const fail = (error: string, reason = "") => ({ reason, operations: [], errors: [error] });
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fail("Yanıt geçerli JSON değil");
  }
  if (!isObject(data) || typeof data["reason"] !== "string" || !Array.isArray(data["operations"])) {
    return fail("Yanıtta reason metni ve operations listesi olmalı");
  }
  const operations: Operation[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const op of data["operations"] as unknown[]) {
    if (!isObject(op) || typeof op["activityId"] !== "string" || (op["op"] !== "move" && op["op"] !== "drop")) {
      errors.push("Her işlemde op (move veya drop) ve activityId olmalı");
      continue;
    }
    const activityId = op["activityId"];
    const item = plan.items.find((i) => i.id === activityId);
    if (!item) errors.push(`Planda ${activityId} kimlikli etkinlik yok`);
    else if (item.status === "dropped") errors.push(`${activityId} zaten plandan çıkarılmış`);
    if (seen.has(activityId)) errors.push(`${activityId} için birden fazla işlem var`);
    seen.add(activityId);
    if (op["op"] === "drop") {
      operations.push({ op: "drop", activityId });
      continue;
    }
    const { start, end } = op;
    if (typeof start !== "string" || typeof end !== "string" || !HHMM.test(start) || !HHMM.test(end)) {
      errors.push(`${activityId} için saatler HH:MM biçiminde değil`);
    } else if (toMinutes(end) <= toMinutes(start)) {
      errors.push(`${activityId} için bitiş (${end}) başlangıçtan (${start}) sonra değil`);
    } else {
      operations.push({ op: "move", activityId, start, end });
    }
  }
  return { reason: data["reason"], operations, errors };
}

function evaluate(response: ModelResponse, plan: Plan, state: DayState, eventId: string): Attempt {
  const { reason, operations, errors } = parseOutput(response.text, plan);
  const base = { reason, response, formatErrors: errors, violations: [] };
  if (errors.length > 0) return { ...base, status: "invalid_output", proposal: null };
  if (operations.length === 0) return { ...base, status: "no_change", proposal: null };
  const proposal: Proposal = { condition: "C", eventId, basePlanVersion: plan.version, operations };
  const check = checkProposal(plan, proposal, state);
  return {
    ...base,
    status: check.presentable ? "valid" : "rule_violation",
    proposal,
    violations: check.violations.filter((v) => BLOCKING.has(v.ruleId)),
  };
}

/** C koşulu: dil modeli önerir, kural denetleyici süzer, ihlaller geri bildirilerek yeniden üretilir. */
export async function decideC(
  client: ModelClient, event: ScenarioEvent, log: LogEntry[], plan: Plan, state: DayState,
): Promise<Decision> {
  const messages: Message[] = [{ role: "user", text: buildInput(event, log, state, plan) }];
  const attempts: Attempt[] = [];
  while (attempts.length < MAX_ATTEMPTS) {
    const response = await client.generate({
      system: SYSTEM_PROMPT, messages: structuredClone(messages), schema: OUTPUT_SCHEMA,
    });
    const attempt = evaluate(response, plan, state, event.id);
    attempts.push(attempt);
    if (attempt.status === "valid" || attempt.status === "no_change") {
      return { outcome: attempt.status, proposal: attempt.proposal, attempts };
    }
    messages.push(
      { role: "assistant", text: response.text || "(boş yanıt)" },
      { role: "user", text: buildFeedback(attempt.formatErrors, attempt.violations) },
    );
  }
  return { outcome: "failed", proposal: attempts.findLast((a) => a.proposal)?.proposal ?? null, attempts };
}
