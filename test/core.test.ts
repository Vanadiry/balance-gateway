import { describe, expect, it } from "vitest";
import { safeEqual } from "../src/gateway-auth";

describe("safeEqual", () => {
    it("compares strings without early exit", () => {
        expect(safeEqual("token", "token")).toBe(true);
        expect(safeEqual("token", "tokeN")).toBe(false);
        expect(safeEqual("token", "token-longer")).toBe(false);
    });
});
