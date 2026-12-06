import { describe, expect, it } from "vitest";
import { normalizeTargets, parseRefresh, parseTargets } from "../src/params";

describe("parseTargets", () => {
    it("splits a comma-separated list", () => {
        expect(parseTargets("a,b")).toEqual(["a", "b"]);
    });

    it("trims and skips empty entries", () => {
        expect(parseTargets(" a , ,b ")).toEqual(["a", "b"]);
    });

    it("removes duplicates", () => {
        expect(parseTargets("a,a,b")).toEqual(["a", "b"]);
    });

    it("returns undefined for an empty value", () => {
        expect(parseTargets(" , ")).toBeUndefined();
    });
});

describe("normalizeTargets", () => {
    it("accepts an array", () => {
        expect(normalizeTargets(["a", "b"])).toEqual(["a", "b"]);
    });

    it("ignores non-string entries", () => {
        expect(normalizeTargets(["a", 1, null, "b"])).toEqual(["a", "b"]);
    });

    it("returns undefined for other types", () => {
        expect(normalizeTargets(123)).toBeUndefined();
        expect(normalizeTargets(undefined)).toBeUndefined();
    });
});

describe("parseRefresh", () => {
    it("accepts 1 and true", () => {
        expect(parseRefresh("1")).toBe(true);
        expect(parseRefresh("true")).toBe(true);
        expect(parseRefresh("TRUE")).toBe(true);
        expect(parseRefresh(true)).toBe(true);
    });

    it("rejects other values", () => {
        expect(parseRefresh("0")).toBe(false);
        expect(parseRefresh("false")).toBe(false);
        expect(parseRefresh(undefined)).toBe(false);
        expect(parseRefresh(1)).toBe(false);
    });
});
