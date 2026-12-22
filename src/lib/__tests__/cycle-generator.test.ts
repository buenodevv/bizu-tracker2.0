import { describe, expect, it } from "vitest";
import {
  assignTopicsByRound,
  computeNeedFactor,
  generateStudyCycle,
} from "../cycle-generator";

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

describe("distribuição de tópicos nos blocos do ciclo", () => {
  it("distribui um tópico por bloco seguindo a ordem do edital", () => {
    const topics = Array.from({ length: 4 }, (_, i) => ({
      id: `t${i + 1}`,
      code: String(i + 1),
      title: `Tópico ${i + 1}`,
    }));

    const result = generateStudyCycle(
      [
        {
          id: "s1",
          name: "Disciplina",
          weight: 1,
          questionsCount: 10,
          proficiencyLevel: 3,
          topics,
        },
      ],
      { weeklyHoursGoal: 4, blockDurationMinutes: 60 }
    );

    expect(result.blocks).toHaveLength(4);
    expect(result.blocks.map((b) => b.topicIds)).toEqual([
      ["t1"],
      ["t2"],
      ["t3"],
      ["t4"],
    ]);
  });

  it("rotaciona a fila de tópicos a cada rodada", () => {
    const topics = Array.from({ length: 5 }, (_, i) => ({
      id: `t${i + 1}`,
    }));

    const base = {
      id: "s1",
      name: "Disciplina",
      weight: 1,
      questionsCount: 10,
      proficiencyLevel: 3,
      topics,
    };

    const round1 = generateStudyCycle([base], {
      weeklyHoursGoal: 4,
      blockDurationMinutes: 60,
      roundIndex: 0,
    });
    const round2 = generateStudyCycle([base], {
      weeklyHoursGoal: 4,
      blockDurationMinutes: 60,
      roundIndex: 1,
    });

    expect(round1.blocks.map((b) => b.topicIds[0])).toEqual([
      "t1",
      "t2",
      "t3",
      "t4",
    ]);
    expect(round2.blocks.map((b) => b.topicIds[0])).toEqual([
      "t5",
      "t1",
      "t2",
      "t3",
    ]);
  });

  it("intercala matérias mas mantém a sequência de tópicos de cada uma", () => {
    const result = assignTopicsByRound(
      [
        { subjectId: "a" },
        { subjectId: "b" },
        { subjectId: "a" },
        { subjectId: "b" },
      ],
      {
        a: [{ id: "a1" }, { id: "a2" }, { id: "a3" }],
        b: [{ id: "b1" }, { id: "b2" }],
      },
      0
    );

    expect(result).toEqual([["a1"], ["b1"], ["a2"], ["b2"]]);
  });

  it("dá a volta na fila e lida com matérias sem tópicos", () => {
    const result = assignTopicsByRound(
      [
        { subjectId: "a" },
        { subjectId: "b" },
        { subjectId: "a" },
        { subjectId: "b" },
      ],
      {
        a: [{ id: "a1" }, { id: "a2" }, { id: "a3" }],
        b: [{ id: "b1" }, { id: "b2" }],
      },
      1
    );

    expect(result).toEqual([["a3"], ["b1"], ["a1"], ["b2"]]);

    const noTopics = assignTopicsByRound(
      [{ subjectId: "x" }, { subjectId: "y" }],
      {}
    );
    expect(noTopics).toEqual([[], []]);
  });

  it("mantém blocos sem tópicos em ciclos legados", () => {
    const result = generateStudyCycle(
      [
        {
          id: "s1",
          name: "Sem tópicos",
          weight: 1,
          questionsCount: 5,
          proficiencyLevel: 2,
        },
      ],
      { weeklyHoursGoal: 2, blockDurationMinutes: 60 }
    );

    expect(result.blocks).toHaveLength(2);
    expect(result.blocks.every((b) => b.topicIds.length === 0)).toBe(true);
  });
});
