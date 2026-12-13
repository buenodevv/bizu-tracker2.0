import { describe, expect, it } from "vitest";
import { calculateNextReview, previewRatingIntervals } from "../spaced-repetition";

describe("spaced-repetition (SM-2)", () => {
  const fixedNow = new Date("2026-12-09T10:00:00.000Z");

  it("resets repetitions and lowers ease factor down to minimum 1.30 on failure (rating 1)", () => {
    const res = calculateNextReview(
      { easeFactor: 1.35, intervalDays: 10, repetitions: 4 },
      1,
      fixedNow
    );

    expect(res.repetitions).toBe(0);
    expect(res.intervalDays).toBe(0);
    expect(res.easeFactor).toBe(1.3);
    expect(res.humanInterval).toBe("< 10 min");
  });

  it("progresses intervals accurately for Good (rating 3) across consecutive reviews", () => {
    const first = calculateNextReview(
      { easeFactor: 2.5, intervalDays: 0, repetitions: 0 },
      3,
      fixedNow
    );
    expect(first.intervalDays).toBe(1);
    expect(first.repetitions).toBe(1);

    const second = calculateNextReview(first, 3, fixedNow);
    expect(second.intervalDays).toBe(3);
    expect(second.repetitions).toBe(2);

    const third = calculateNextReview(second, 3, fixedNow);
    expect(third.intervalDays).toBe(8); // round(3 * 2.5)
    expect(third.repetitions).toBe(3);
  });

  it("boosts ease factor and interval on Easy (rating 4) and generates button previews", () => {
    const previews = previewRatingIntervals(
      { easeFactor: 2.5, intervalDays: 0, repetitions: 0 },
      fixedNow
    );
    expect(previews[1]).toBe("< 10 min");
    expect(previews[2]).toBe("1 dia");
    expect(previews[3]).toBe("1 dia");
    expect(previews[4]).toBe("4 dias");
  });
});
