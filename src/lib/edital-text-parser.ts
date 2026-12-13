export interface ParsedTopicItem {
  code: string;
  title: string;
}

export interface ParsedSubjectGroup {
  name: string;
  topics: ParsedTopicItem[];
}

/**
 * Converte texto bruto de edital (linhas numeradas como "1. Atos administrativos; 2. Poderes..."
 * ou listas simples por linha) em tópicos verticalizados limpos, funcionando 100% offline/sem IA.
 */
export function parseTopicsFromRawText(rawText: string): ParsedTopicItem[] {
  const cleaned = rawText.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];

  // Caso o texto venha corrido de PDF (ex: "1 Noções de Direito. 1.1 Conceito. 2 Estado..."),
  // quebra antes de padrões numéricos de edital quando estiver em parágrafo longo.
  const normalizedLines = cleaned
    .split("\n")
    .flatMap((line) => {
      const trimmed = line.trim();
      if (!trimmed) return [];
      if (trimmed.length > 110 && /\s+\d+(?:\.\d+)*[\.\)\-\s]+/.test(trimmed)) {
        return trimmed
          .split(/(?=\s+\d+(?:\.\d+)*(?:[\.\)\-]|\s+[A-ZÀ-Ú]))/g)
          .map((part) => part.trim())
          .filter(Boolean);
      }
      // Também suporta separação por ponto-e-vírgula em editais estilo FCC/FGV
      if (trimmed.includes(";") && !/^\d/.test(trimmed)) {
        return trimmed
          .split(";")
          .map((part) => part.trim())
          .filter(Boolean);
      }
      return [trimmed];
    });

  const results: ParsedTopicItem[] = [];
  let autoIndex = 1;

  for (const line of normalizedLines) {
    const stripped = line.replace(/^[-•*]\s*/, "").replace(/[.;]+$/, "").trim();
    if (!stripped) continue;

    const match = stripped.match(/^(\d+(?:\.\d+)*)[\.\)\-\s]+(.+)$/);
    if (match) {
      results.push({
        code: match[1].trim(),
        title: match[2].replace(/[.;]+$/, "").trim(),
      });
    } else {
      results.push({
        code: String(autoIndex),
        title: stripped,
      });
    }
    autoIndex += 1;
  }

  return results;
}
