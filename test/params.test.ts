import { describe, expect, it } from "vitest";
import { MAX_TARGETS, normalizeTargets } from "../src/params";

describe("normalizeTargets", () => {
    it("trims and skips empty entries", () => {
        expect(normalizeTargets([" ark ", "", " ali "])).toEqual(["ark", "ali"]);
    });

    it("removes duplicates", () => {
        expect(normalizeTargets(["ark", "ark", "ali"])).toEqual(["ark", "ali"]);
    });

    it("keeps order", () => {
        expect(normalizeTargets(["ali", "ark"])).toEqual(["ali", "ark"]);
    });

    it("returns an empty array for empty input", () => {
        expect(normalizeTargets([])).toEqual([]);
        expect(normalizeTargets(["", " "])).toEqual([]);
    });

    it("accepts up to the target limit", () => {
        const values = Array.from({ length: MAX_TARGETS }, (_, index) => `i${index}`);
        expect(normalizeTargets(values)).toHaveLength(MAX_TARGETS);
    });

    it("rejects more targets than the limit", () => {
        const values = Array.from(
            { length: MAX_TARGETS + 1 },
            (_, index) => `i${index}`,
        );
        expect(() => normalizeTargets(values)).toThrow(/too many targets/);
    });

    it("does not count duplicates towards the limit", () => {
        const values = Array.from({ length: MAX_TARGETS }, () => "ark");
        expect(normalizeTargets(values)).toEqual(["ark"]);
    });

    it("rejects targets that do not match the id format", () => {
        for (const value of [
            "__proto__",
            "Ark",
            "ark_1",
            "-ark",
            "ark.json",
            "a".repeat(64),
        ]) {
            expect(() => normalizeTargets([value])).toThrow(/target must match/);
        }
    });

    it("accepts ids at the format boundary", () => {
        expect(normalizeTargets(["a", "a-1", "a".repeat(63)])).toHaveLength(3);
    });
});
