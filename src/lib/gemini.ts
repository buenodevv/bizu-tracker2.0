import {
  GoogleGenAI,
  type GenerateContentConfig,
  type GenerateContentResponse,
} from "@google/genai";

const DEFAULT_MODEL_CANDIDATES = [
  "gemini-3.5-flash",
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
];

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function classifyGeminiError(err: unknown): {
  isNotFound: boolean;
  isOverloaded: boolean;
  isAuthError: boolean;
  rawMessage: string;
} {
  const rawMessage =
    err instanceof Error ? err.message : String(err ?? "Erro desconhecido");
  const lower = rawMessage.toLowerCase();

  const isNotFound =
    lower.includes("404") ||
    lower.includes("not_found") ||
    lower.includes("no longer available") ||
    lower.includes("is not found");

  const isOverloaded =
    lower.includes("503") ||
    lower.includes("unavailable") ||
    lower.includes("high demand") ||
    lower.includes("overloaded") ||
    lower.includes("429") ||
    lower.includes("resource_exhausted");

  const isAuthError =
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("401") ||
    lower.includes("permission_denied");

  return { isNotFound, isOverloaded, isAuthError, rawMessage };
}

/**
 * Executa generateContent com fallback automático entre modelos Gemini ativos
 * e retentativa com backoff em caso de erro 503 (alta demanda temporária).
 */
export async function generateStructuredContentWithFallback(params: {
  apiKey: string;
  prompt: string;
  config: GenerateContentConfig;
}): Promise<{ response: GenerateContentResponse; modelUsed: string }> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });

  const envModel = process.env.GEMINI_MODEL?.trim();
  const candidates = Array.from(
    new Set([
      ...(envModel ? [envModel] : []),
      ...DEFAULT_MODEL_CANDIDATES,
    ])
  );

  const tried = new Set<string>();
  let lastWasOverloaded = false;
  let lastErrorMsg = "";

  async function tryModel(
    model: string,
    retryOn503: boolean
  ): Promise<GenerateContentResponse | null> {
    tried.add(model);
    try {
      return await ai.models.generateContent({
        model,
        contents: params.prompt,
        config: params.config,
      });
    } catch (err) {
      const info = classifyGeminiError(err);
      lastErrorMsg = info.rawMessage;

      if (info.isAuthError) {
        throw new Error(
          "Chave da API Gemini inválida. Verifique a chave cadastrada nas configurações de IA."
        );
      }

      if (info.isOverloaded) {
        lastWasOverloaded = true;
        if (retryOn503) {
          await sleep(1100);
          try {
            return await ai.models.generateContent({
              model,
              contents: params.prompt,
              config: params.config,
            });
          } catch (retryErr) {
            const retryInfo = classifyGeminiError(retryErr);
            lastErrorMsg = retryInfo.rawMessage;
            return null;
          }
        }
        return null;
      }

      if (info.isNotFound) {
        return null;
      }

      throw err;
    }
  }

  // 1. Tenta a cascata rápida de modelos principais
  for (const model of candidates) {
    const res = await tryModel(model, false);
    if (res) {
      return { response: res, modelUsed: model };
    }
  }

  // 2. Descobre dinamicamente outros modelos Gemini disponíveis na conta do usuário
  try {
    const pager = await ai.models.list();
    const discovered: string[] = [];

    for await (const m of pager) {
      const name = (m.name || "").replace(/^models\//, "");
      const actions = m.supportedActions || [];
      const supportsGenerate =
        actions.length === 0 || actions.includes("generateContent");
      const isTextGemini =
        name.startsWith("gemini-") &&
        !name.includes("embedding") &&
        !name.includes("tts") &&
        !name.includes("image") &&
        !name.includes("audio") &&
        !name.includes("veo") &&
        !name.includes("aqa");

      if (supportsGenerate && isTextGemini && !tried.has(name)) {
        discovered.push(name);
      }
      if (discovered.length >= 6) break;
    }

    // Prioriza modelos flash descobertos dinamicamente
    discovered.sort((a, b) => {
      const aFlash = a.includes("flash") ? 0 : 1;
      const bFlash = b.includes("flash") ? 0 : 1;
      return aFlash - bFlash;
    });

    for (const model of discovered.slice(0, 3)) {
      const res = await tryModel(model, true);
      if (res) {
        return { response: res, modelUsed: model };
      }
    }
  } catch {
    // Caso models.list falhe, segue para retentativa final
  }

  // 3. Última retentativa com backoff caso o erro tenha sido pico temporário (503)
  if (lastWasOverloaded) {
    const fallbackRetryModel = envModel || "gemini-3.5-flash-lite";
    await sleep(1500);
    const finalRes = await tryModel(fallbackRetryModel, false);
    if (finalRes) {
      return { response: finalRes, modelUsed: fallbackRetryModel };
    }

    throw new Error(
      "Os servidores do Google Gemini estão com pico momentâneo de demanda (503). Aguarde cerca de 10 segundos e clique novamente."
    );
  }

  throw new Error(
    lastErrorMsg || "Não foi possível conectar ao modelo Gemini neste momento."
  );
}
