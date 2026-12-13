import { describe, expect, it } from "vitest";
import { computeNeedFactor, generateStudyCycle } from "../cycle-generator";

describe("cycle-generator", () => {
  it("prioritizes higher weight, more questions, and lower proficiency subjects", () => {
    const result = generateStudyCycle(
      [
        {
          id: "dir-adm",
          name: "Direito Administrativo",
          weight: 2,
          questionsCount: 15,
          proficiencyLevel: 1, // Iniciante / difícil + peso 2
        },
        {
          id: "info",
          name: "Informática",
          weight: 1,
          questionsCount: 5,
          proficiencyLevel: 5, // Dominada + peso 1
        },
        {
          id: "port",
          name: "Língua Portuguesa",
          weight: 2,
          questionsCount: 15,
          proficiencyLevel: 3,
        },
      ],
      {
        weeklyHoursGoal: 12,
        blockDurationMinutes: 60,
      }
    );

    expect(result.blocks.length).toBe(12);
    expect(result.totalMinutes).toBe(720);

    const admAlloc = result.allocations.find((a) => a.subjectId === "dir-adm")!;
    const portAlloc = result.allocations.find((a) => a.subjectId === "port")!;
    const infoAlloc = result.allocations.find((a) => a.subjectId === "info")!;

    expect(admAlloc.blocksCount).toBeGreaterThan(portAlloc.blocksCount);
    expect(portAlloc.blocksCount).toBeGreaterThan(infoAlloc.blocksCount);
    expect(infoAlloc.blocksCount).toBeGreaterThanOrEqual(1);
  });

  it("interleaves blocks to avoid consecutive identical subjects whenever possible", () => {
    const result = generateStudyCycle(
      [
        { id: "s1", name: "Constitucional", weight: 2, questionsCount: 10, proficiencyLevel: 2 },
        { id: "s2", name: "Administrativo", weight: 2, questionsCount: 10, proficiencyLevel: 2 },
        { id: "s3", name: "Português", weight: 2, questionsCount: 10, proficiencyLevel: 2 },
      ],
      { weeklyHoursGoal: 9, blockDurationMinutes: 60 }
    );

    for (let i = 1; i < result.blocks.length; i++) {
      expect(result.blocks[i].subjectId).not.toBe(result.blocks[i - 1].subjectId);
    }
  });

  it("increases need factor when historical accuracy is low", () => {
    const lowAccuracyNeed = computeNeedFactor(3, 45);
    const highAccuracyNeed = computeNeedFactor(3, 90);
    expect(lowAccuracyNeed).toBeGreaterThan(highAccuracyNeed);
  });
});
