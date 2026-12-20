import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { parseTopicsFromRawText } from "@/lib/edital-text-parser";
import { generateStructuredContentWithFallback } from "@/lib/gemini";
import { generateStructuredContentWithDeepSeek, extractJsonObject } from "@/lib/deepseek";
import { resolveAiRequest } from "@/lib/ai-resolve";

const DEEPSEEK_JSON_SHAPE = `{
  "subjects": [
    {
      "name": "string (nome da disciplina)",
      "weight": "number (peso no edital, ex: 1, 2, 3)",
      "questionsCount": "number (número previsto de questões)",
      "topics": [
        { "code": "string (numeração do tópico)", "title": "string (título curto do tópico)" }
      ]
    }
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
    const rawText = String(body?.rawText || "").trim();
    const defaultSubjectName = String(body?.subjectName || "").trim();

    if (!rawText) {
      return NextResponse.json(
        { error: "Cole o texto do conteúdo programático do edital." },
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
      const topics = parseTopicsFromRawText(rawText);
      return NextResponse.json({
        mode: "deterministic_fallback",
        subjects: [
          {
            name: defaultSubjectName || "Disciplina Importada",
            weight: 1,
            questionsCount: 10,
            topics,
          },
        ],
      });
    }

    const prompt = `Você é um especialista em verticalização de editais de concursos públicos brasileiros.
Analise o texto de conteúdo programático abaixo e estruture-o em disciplinas e tópicos verticalizados, curtos, claros e fiéis ao edital.
${defaultSubjectName ? `Caso o texto pertença a uma única matéria sem título explícito, use o nome "${defaultSubjectName}".` : ""}

Texto do edital:
"""
${rawText.slice(0, 25000)}
"""`;

    if (provider === "deepseek") {
      const { text, modelUsed } = await generateStructuredContentWithDeepSeek({
        apiKey,
        prompt,
        jsonShape: DEEPSEEK_JSON_SHAPE,
      });
      const parsed = JSON.parse(extractJsonObject(text) || '{"subjects":[]}');
      return NextResponse.json({
        mode: "deepseek_ai",
        modelUsed,
        subjects: parsed.subjects || [],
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
            subjects: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  weight: { type: Type.NUMBER },
                  questionsCount: { type: Type.INTEGER },
                  topics: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        code: { type: Type.STRING },
                        title: { type: Type.STRING },
                      },
                      required: ["code", "title"],
                    },
                  },
                },
                required: ["name", "topics"],
              },
            },
          },
          required: ["subjects"],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{"subjects":[]}');
    return NextResponse.json({
      mode: "gemini_ai",
      modelUsed,
      subjects: parsed.subjects || [],
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Falha ao processar edital.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
