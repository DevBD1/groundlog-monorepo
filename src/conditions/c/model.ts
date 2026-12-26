/** Değiştirilebilir dil modeli arayüzü. Sağlayıcıya özgü kod yalnızca bu arayüzün arkasındadır. */
export interface Message { role: "user" | "assistant"; text: string }

export interface ModelRequest {
  system: string;
  messages: Message[];
  /** Yapılandırılmış çıktı için JSON Schema. */
  schema: Record<string, unknown>;
}

export interface ModelResponse {
  /** Modelin metin çıktısı; ret veya boş yanıtta "". */
  text: string;
  /** Sağlayıcının yanıtta bildirdiği model sürümü. */
  modelVersion: string;
  /** Sağlayıcının yanıt gövdesi, değiştirilmeden. */
  raw: unknown;
}

export interface ModelClient {
  provider: string;
  model: string;
  /** İstekle gönderilen üretim parametreleri. */
  params: Record<string, unknown>;
  generate(request: ModelRequest): Promise<ModelResponse>;
}

/**
 * Servis hatası: modelin ürettiği bir çıktı yoktur, bu yüzden deneme sayılmaz.
 * Sağlayıcının hata metni anahtar veya hesap kimliği içerebildiği için burada tutulmaz.
 */
export class ApiError extends Error {
  readonly status: number | null;
  readonly code: string;
  readonly retryable: boolean;
  constructor(status: number | null, code: string, retryable: boolean) {
    super(`API hatası: ${status ?? "bağlantı"} ${code}`);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}
