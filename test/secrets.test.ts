import { describe, expect, it } from "vitest";
import { missingSecrets } from "../src/secrets";
import type { GatewayEnv } from "../src/types";

const env: GatewayEnv = { ARK_AK: "ak", ARK_SK: "sk" };

describe("missingSecrets", () => {
    it("returns no missing names when every placeholder is set", () => {
        expect(missingSecrets("Bearer {{ARK_AK}}", env)).toEqual([]);
    });

    it("finds missing names in nested objects", () => {
        expect(
            missingSecrets(
                {
                    headers: { Authorization: "Bearer {{ARK_AK}}" },
                    body: '{"token":"{{MISSING}}" }',
                },
                env,
            ),
        ).toEqual(["MISSING"]);
    });

    it("treats empty values as missing", () => {
        expect(missingSecrets("{{EMPTY}}", { EMPTY: "" })).toEqual(["EMPTY"]);
    });

    it("ignores strings without placeholders", () => {
        expect(missingSecrets("plain text", env)).toEqual([]);
    });

    it("deduplicates repeated names", () => {
        expect(missingSecrets("{{A}} {{A}} {{B}}", {})).toEqual(["A", "B"]);
    });
});
