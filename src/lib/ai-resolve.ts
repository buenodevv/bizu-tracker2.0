export type AiProvider = "gemini" | "deepseek";

export interface AiResolution {
  provider: AiProvider;
  apiKey: string;
  source: "body" | "header" | "env";
}

/**
 * Resolve qual provedor de IA e qual chave usar em uma rota de API.
 * Precedência: corpo da requisição > header personalizado > variável de ambiente.
 * Enviar a chave no corpo evita que proxies/CDNs de produção filtrem
 * headers personalizados (causa comum de "chave inválida" em produção).
 */
export function resolveAiRequest(input: {
  bodyProvider?: string | null;
  bodyApiKey?: string | null;
  providerHeader: string | null;
  geminiHeader: string | null;
  deepseekHeader: string | null;
  envGeminiKey?: string | null;
  envDeepseekKey?: string | null;
}): AiResolution {
  const provider: AiProvider =
    input.bodyProvider === "deepseek" || input.providerHeader === "deepseek"
      ? "deepseek"
      : "gemini";

  const bodyKey = (input.bodyApiKey || "").trim();
  if (bodyKey) {
    return { provider, apiKey: bodyKey, source: "body" };
  }

  if (provider === "deepseek") {
    const headerKey = (input.deepseekHeader || "").trim();
    if (headerKey) {
      return { provider, apiKey: headerKey, source: "header" };
    }
    return {
      provider,
      apiKey: (input.envDeepseekKey || "").trim(),
      source: "env",
    };
  }

  const headerKey = (input.geminiHeader || "").trim();
  if (headerKey) {
    return { provider, apiKey: headerKey, source: "header" };
  }
  return {
    provider,
    apiKey: (input.envGeminiKey || "").trim(),
    source: "env",
  };
}
