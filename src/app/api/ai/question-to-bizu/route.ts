import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { generateStructuredContentWithFallback } from "@/lib/gemini";
import { generateStructuredContentWithDeepSeek, extractJsonObject } from "@/lib/deepseek";
import { resolveAiRequest } from "@/lib/ai-resolve";

const DEEPSEEK_JSON_SHAPE = `{
  "bizuSummary": "string (resumo direto e memorizável, 3 a 4 frases)",
  "keyRule": "string (gatilho/mnemônico/pegadinha em 1 frase curta)",
  "errorReason": "string (uma destas chaves exatas: theory_gap | trap | law_text | jurisprudence | attention)",
  "flashcards": [
    { "front": "string (pergunta direta)", "back": "string (resposta objetiva)" }
  ]
}`;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getClaims();
    if (!authData?.claims) {
      return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
    }

    const body = await request.json();
    const questionStatement = String(body?.questionStatement || "").trim();
    const subjectName = String(body?.subjectName || "").trim();
    const topicTitle = String(body?.topicTitle || "").trim();
    const examBoard = String(body?.examBoard || "").trim();

    if (!questionStatement) {
      return NextResponse.json(
        { error: "Informe o enunciado, comentário ou erro da questão." },
        { status: 400 }
      );
    }

    const resolution = resolveAiRequest({
      bodyProvider:
        typeof body?.aiProvider === "string" ? body.aiProvider : null,
      bodyApiKey: typeof body?.apiKey === "string" ? body.apiKey : null,
      providerHeader: request.headers.get("x-ai-provider"),
      geminiHeader: request.headers.get("x-gemini-api-key"),
      deepseekHeader: request.headers.get("x-deepseek-api-key"),
      envGeminiKey: process.env.GEMINI_API_KEY,
      envDeepseekKey: process.env.DEEPSEEK_API_KEY,
    });
    const { provider, apiKey } = resolution;

    if (!apiKey) {
      const keyHint =
        provider === "deepseek"
          ? "Chave DEEPSEEK_API_KEY não configurada."
          : "Chave GEMINI_API_KEY não configurada.";
      return NextResponse.json(
        {
          error: `${keyHint} Adicione sua chave nas configurações de IA do topo ou preencha o Bizu manualmente.`,
          needsApiKey: true,
        },
        { status: 400 }
      );
    }

    const prompt = `Você é um mentor especialista em engenharia reversa de questões de concursos públicos brasileiros.
Com base na questão/anotação abaixo, extraia:
1. "bizuSummary": Um resumo direto, cirúrgico e altamente memorizável da regra jurídica/técnica cobrada (máximo 3 a 4 frases objetivas).
2. "keyRule": O gatilho rápido, mnemônico, exceção ou pegadinha clássica da banca em 1 frase curta.
3. "errorReason": Classifique a causa mais provável em uma destas chaves exatas: "theory_gap", "trap", "law_text", "jurisprudence" ou "attention".
4. "flashcards": De 1 a 3 flashcards curtos (pergunta direta na frente, resposta objetiva no verso) para revisão ativa.

Contexto:
- Disciplina: ${subjectName || "Geral"}
- Tópico: ${topicTitle || "Geral"}
- Banca: ${examBoard || "Não informada"}

Questão / Erro do aluno:
"""
${questionStatement.slice(0, 8000)}
"""`;

    if (provider === "deepseek") {
      const { text, modelUsed } = await generateStructuredContentWithDeepSeek({
        apiKey,
        prompt,
        jsonShape: DEEPSEEK_JSON_SHAPE,
      });
      const parsed = JSON.parse(extractJsonObject(text) || "{}");
      return NextResponse.json({
        mode: "deepseek_ai",
        modelUsed,
        ...parsed,
      });
    }

    const { response, modelUsed } = await generateStructuredContentWithFallback({
      apiKey,
      prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            bizuSummary: { type: Type.STRING },
            keyRule: { type: Type.STRING },
            errorReason: { type: Type.STRING },
            flashcards: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  front: { type: Type.STRING },
                  back: { type: Type.STRING },
                },
                required: ["front", "back"],
              },
            },
          },
          required: ["bizuSummary", "keyRule", "errorReason", "flashcards"],
        },
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    return NextResponse.json({
      mode: "gemini_ai",
      modelUsed,
      ...parsed,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao gerar Bizu com IA.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
