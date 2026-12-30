import { describe, expect, it } from "vitest";
import { MAX_TARGETS, normalizeTargets } from "../src/params";

describe("normalizeTargets", () => {
  it("trims and skips empty entries", () => {
    expect(normalizeTargets([" ark ", "", " ali "])).toEqual(["ark", "ali"]);
  });

  it("splits comma separated values", () => {
    expect(normalizeTargets(["ark,ali", "glm", "ark,ark"])).toEqual([
      "ark",
      "ali",
      "glm"
    ]);
  });

  it("lowercases values and removes duplicates", () => {
    expect(normalizeTargets(["ARK", "Ark,ark", "ALI"])).toEqual(["ark", "ali"]);
  });

  it("keeps order", () => {
    expect(normalizeTargets(["ali", "ark"])).toEqual(["ali", "ark"]);
  });

  it("returns an empty array for empty input", () => {
    expect(normalizeTargets([])).toEqual([]);
    expect(normalizeTargets(["", " ", ","])).toEqual([]);
  });

  it("accepts up to the target limit", () => {
    const values = Array.from(
      { length: MAX_TARGETS },
      (_, index) => `i${index}`
    );
    expect(normalizeTargets(values)).toHaveLength(MAX_TARGETS);
  });

  it("rejects more targets than the limit", () => {
    const values = Array.from(
      { length: MAX_TARGETS + 1 },
      (_, index) => `i${index}`
    );
    expect(() => normalizeTargets(values)).toThrow(/too many targets/);
  });

  it("does not count duplicates towards the limit", () => {
    const values = Array.from({ length: MAX_TARGETS }, () => "ark");
    expect(normalizeTargets(values)).toEqual(["ark"]);
  });

  it("rejects targets that do not match the id format", () => {
    for (const value of [
      "_errors",
      "__proto__",
      "-ark",
      "ark.json",
      "ark json",
      "a".repeat(64)
    ]) {
      expect(() => normalizeTargets([value])).toThrow(/target must match/);
    }
  });

  it("accepts ids at the format boundary", () => {
    expect(
      normalizeTargets(["a", "a-1", "ark_1", "a".repeat(63)])
    ).toHaveLength(4);
  });
});
