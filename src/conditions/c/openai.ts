import { ApiError, type ModelClient, type ModelRequest, type ModelResponse } from "./model.ts";

const URL_RESPONSES = "https://api.openai.com/v1/responses";
const TIMEOUT_MS = 300_000;

export interface OpenAIOptions {
  apiKey: string;
  model: string;
  /** İstek gövdesine aynen eklenen üretim parametreleri. */
  params: Record<string, unknown>;
  fetch?: typeof fetch;
}

/** Bekleyerek düzelmeyen 429 kodları: bakiye, harcama ve kullanım sınırı. */
const QUOTA = /credit_balance|spend_limit|usage_limit|insufficient_quota/;

interface ErrorBody { error?: { code?: string | null; type?: string | null } | null }
interface ResponseBody extends ErrorBody {
  model: string;
  status: string;
  output: { type: string; content?: { type: string; text?: string }[] }[];
}

const errorCode = (body: ErrorBody | null): string => body?.error?.code ?? body?.error?.type ?? "bilinmiyor";

/** OpenAI Responses API bağdaştırıcısı. */
export function openaiClient({ apiKey, model, params, fetch: send = fetch }: OpenAIOptions): ModelClient {
  return {
    provider: "openai",
    model,
    params,
    async generate({ system, messages, schema }: ModelRequest): Promise<ModelResponse> {
      let status: number;
      let body: unknown;
      try {
        const res = await send(URL_RESPONSES, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            instructions: system,
            input: messages.map((m) => ({ role: m.role, content: m.text })),
            text: { format: { type: "json_schema", name: "plan_karari", strict: true, schema } },
            ...params,
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        status = res.status;
        body = await res.json().catch(() => null);
      } catch (error) {
        throw new ApiError(null, error instanceof Error ? error.name : "bağlantı", true);
      }
      if (status !== 200) {
        const code = errorCode(body as ErrorBody | null);
        throw new ApiError(status, code, status >= 500 || status === 408 || (status === 429 && !QUOTA.test(code)));
      }
      const data = body as ResponseBody | null;
      if (!data || data.status === "failed") throw new ApiError(status, errorCode(data), true);
      // Ret veya yarım kalan yanıt model çıktısıdır; biçim denetimine takılır ve deneme sayılır.
      const text = data.output.flatMap((o) => o.content ?? [])
        .filter((c) => c.type === "output_text").map((c) => c.text ?? "").join("");
      return { text, modelVersion: data.model, raw: data };
    },
  };
}
