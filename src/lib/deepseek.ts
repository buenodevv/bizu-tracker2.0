const DEEPSEEK_BASE_URL = (
  process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com"
).replace(/\/+$/, "");

const DEFAULT_MODEL = "deepseek-chat";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Mascara uma chave para exibição segura em mensagens de erro (ex: "sk-…a02").
 */
export function maskKey(key: string): string {
  if (!key) return "(vazia)";
  const trimmed = key.trim();
  if (trimmed.length <= 8) return `…${trimmed.slice(-4)}`;
  return `${trimmed.slice(0, 3)}…${trimmed.slice(-4)}`;
}

/**
 * Extrai o JSON de respostas que ocasionalmente vêm cercadas por fences de
 * markdown (```json ... ```) ou com texto introdutório.
 */
export function extractJsonObject(text: string): string {
  const trimmed = text.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

function classifyDeepSeekError(
  status: number,
  body: unknown
): { kind: "auth" | "balance" | "overloaded" | "not_found" | "other"; message: string } {
  const parsed =
    body && typeof body === "object"
      ? (body as { error?: { message?: string } })
      : null;
  const apiMessage = parsed?.error?.message || "";

  if (status === 401) {
    return {
      kind: "auth",
      message: "Chave da API DeepSeek inválida. Verifique a chave cadastrada nas configurações de IA.",
    };
  }
  if (status === 402) {
    return {
      kind: "balance",
      message: "Saldo insuficiente na sua conta DeepSeek. Recarregue créditos em platform.deepseek.com.",
    };
  }
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return {
      kind: "overloaded",
      message: apiMessage || "Servidores do DeepSeek sobrecarregados no momento.",
    };
  }
  if (status === 404) {
    return {
      kind: "not_found",
      message: apiMessage || "Modelo DeepSeek não encontrado.",
    };
  }
  return {
    kind: "other",
    message: apiMessage || `Erro inesperado do DeepSeek (HTTP ${status}).`,
  };
}

async function callDeepSeek(params: {
  apiKey: string;
  model: string;
  prompt: string;
  jsonShape: string;
}): Promise<{ text: string }> {
  const res = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      messages: [
        {
          role: "system",
          content:
            "Você é um assistente especialista em concursos públicos brasileiros. Responda SEMPRE e EXCLUSIVAMENTE com um objeto JSON válido, sem texto adicional e sem cercas de markdown.",
        },
        {
          role: "user",
          content: `${params.prompt}\n\nResponda com um objeto JSON seguindo exatamente este formato:\n${params.jsonShape}`,
        },
      ],
      response_format: { type: "json_object" },
      stream: false,
      temperature: 0.2,
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      // Ignora corpo não-JSON
    }
    const info = classifyDeepSeekError(res.status, body);
    if (info.kind === "auth") {
      info.message = `Chave da API DeepSeek inválida (chave usada: ${maskKey(params.apiKey)}). Verifique a chave cadastrada nas configurações de IA.`;
    }
    const err = new Error(info.message) as Error & {
      deepseekKind?: string;
      status?: number;
    };
    err.deepseekKind = info.kind;
    err.status = res.status;
    throw err;
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Resposta vazia do DeepSeek. Tente novamente.");
  }
  return { text: content };
}

/**
 * Gera conteúdo estruturado (JSON) usando a API do DeepSeek
 * (compatível com OpenAI), com retentativa em picos de demanda.
 */
export async function generateStructuredContentWithDeepSeek(params: {
  apiKey: string;
  prompt: string;
  jsonShape: string;
}): Promise<{ text: string; modelUsed: string }> {
  const envModel = process.env.DEEPSEEK_MODEL?.trim();
  const model = envModel || DEFAULT_MODEL;

  let lastError: Error & { deepseekKind?: string; status?: number } | null = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const { text } = await callDeepSeek({
        apiKey: params.apiKey,
        model,
        prompt: params.prompt,
        jsonShape: params.jsonShape,
      });
      return { text, modelUsed: model };
    } catch (err) {
      lastError = err as Error & { deepseekKind?: string };
      if (lastError?.deepseekKind === "overloaded") {
        await sleep(1000 * (attempt + 1));
        continue;
      }
      throw err;
    }
  }

  throw new Error(
    lastError?.message ||
      "Os servidores do DeepSeek estão com pico momentâneo de demanda. Aguarde alguns segundos e tente novamente."
  );
}
