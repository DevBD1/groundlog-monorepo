import type { ModelClient } from "./model.ts";
import { openaiClient } from "./openai.ts";

/** Her senaryo baştan sona bu kadar kez çalışır (2209-A formu). */
export const REPETITIONS = 5;

/** OpenAI bu model için tarihli bir sürüm yayımlamıyor; tek kimlik budur (26 Aralık 2026). */
export const MODEL = "gpt-6.1-sol";

/** Model temperature ve top_p parametrelerini desteklemez; bu yüzden gönderilmezler. */
export const PARAMS = {
  reasoning: { effort: "medium" },
  max_output_tokens: 16000,
  store: false,
};

export function createClient(): ModelClient {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) throw new Error("OPENAI_API_KEY tanımlı değil; .env dosyasına ekleyin (bkz. .env.example)");
  return openaiClient({ apiKey, model: MODEL, params: PARAMS });
}
