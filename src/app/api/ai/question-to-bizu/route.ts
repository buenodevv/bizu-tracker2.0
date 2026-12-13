import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import { generateStructuredContentWithFallback } from "@/lib/gemini";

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

    const headerKey = request.headers.get("x-gemini-api-key")?.trim();
    const apiKey = headerKey || process.env.GEMINI_API_KEY?.trim();

    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "Chave GEMINI_API_KEY não configurada. Adicione sua chave nas configurações de IA do topo ou preencha o Bizu manualmente.",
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
