import { describe, expect, it } from "vitest";
import { parseTopicsFromRawText } from "../edital-text-parser";

describe("edital-text-parser", () => {
  it("parses numbered lines and continuous PDF syllabus paragraphs cleanly", () => {
    const raw =
      "1. Estado, Governo e Administração Pública. 2. Direito Administrativo: conceito e fontes. 3. Ato administrativo: requisitos e atributos.";
    const parsed = parseTopicsFromRawText(raw);

    expect(parsed).toHaveLength(3);
    expect(parsed[0]).toEqual({
      code: "1",
      title: "Estado, Governo e Administração Pública",
    });
    expect(parsed[2].code).toBe("3");
  });

  it("parses semicolon-separated syllabus items", () => {
    const raw = "Compreensão de textos; Ortografia oficial; Concordância verbal e nominal;";
    const parsed = parseTopicsFromRawText(raw);
    expect(parsed).toHaveLength(3);
    expect(parsed[1].title).toBe("Ortografia oficial");
  });
});
