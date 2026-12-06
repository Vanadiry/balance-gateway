import { describe, expect, it } from "vitest";
import { normalizeTargets } from "../src/params";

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
});
