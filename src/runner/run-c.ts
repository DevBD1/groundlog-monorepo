import { decideC, type Decision } from "../conditions/c/index.ts";
import { ApiError, type ModelClient, type ModelRequest, type ModelResponse } from "../conditions/c/model.ts";
import type { LogEntry } from "../conditions/c/prompt.ts";
import type { Scenario } from "../types.ts";
import { beginEvent, finishEvent, initialPlan, initialState, type EventResult } from "./run.ts";

export interface CEventResult extends EventResult { repetition: number; decision: Decision }

/** Ham kayıt: her API isteği bir satır. Hatada yalnızca durum kodu ve hata kodu tutulur. */
export interface RawCall {
  repetition: number;
  scenario: string;
  event: string;
  attempt: number;
  apiTry: number;
  sentAt: string;
  durationMs: number;
  messages: ModelRequest["messages"];
  modelVersion: string | null;
  response: unknown;
  apiError: { status: number | null; code: string } | null;
}

/** Servis hatasında aynı istek en fazla bu kadar kez gönderilir; model denemesi sayılmaz. */
export const MAX_API_TRIES = 6;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface RunCOptions {
  onCall?: (call: RawCall) => void;
  wait?: (ms: number) => Promise<void>;
}

/** Bir senaryoyu baştan sona bir kez çalıştırır. Kalıcı API hatasında ApiError fırlatır. */
export async function runScenarioC(
  s: Scenario, repetition: number, client: ModelClient, { onCall, wait = sleep }: RunCOptions = {},
): Promise<CEventResult[]> {
  let plan = initialPlan(s);
  let state = initialState(s);
  const log: LogEntry[] = [];
  const results: CEventResult[] = [];

  for (const event of s.events) {
    ({ plan, state } = beginEvent(plan, state, event));
    const before = structuredClone(plan);

    let attempt = 0;
    const generate = async (request: ModelRequest): Promise<ModelResponse> => {
      attempt += 1;
      for (let apiTry = 1; ; apiTry += 1) {
        const started = Date.now();
        const record = (response: ModelResponse | null, error: ApiError | null) => onCall?.({
          repetition, scenario: s.id, event: event.id, attempt, apiTry,
          sentAt: new Date(started).toISOString(),
          durationMs: Date.now() - started,
          messages: request.messages,
          modelVersion: response?.modelVersion ?? null,
          response: response?.raw ?? null,
          apiError: error ? { status: error.status, code: error.code } : null,
        });
        try {
          const response = await client.generate(request);
          record(response, null);
          return response;
        } catch (error) {
          if (!(error instanceof ApiError)) throw error;
          record(null, error);
          if (!error.retryable || apiTry >= MAX_API_TRIES) throw error;
          await wait(2000 * 2 ** (apiTry - 1));
        }
      }
    };

    const decision = await decideC({ ...client, generate }, event, structuredClone(log), plan, state);
    const result = finishEvent(s.id, "C", event, before, plan, state, decision.proposal);
    if (result.presented !== (decision.outcome === "valid")) throw new Error("Denetim sonucu tutarsız");
    plan = structuredClone(result.plan);
    if (event.active) log.push({ at: event.at, text: event.active.text });
    results.push({ ...result, repetition, decision });
  }
  return results;
}
