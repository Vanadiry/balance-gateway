// secret-scan: allow-file
import { describe, expect, it } from "vitest";
import { redactBody } from "../src/redact";
import type { GatewayEnv } from "../src/types";

const env: GatewayEnv = {
    ARK_AK: "AKLTtest12345678",
    DEEPSEEK_KEY: "sk-1234567890abcdef",
    ALI_AK: "LTAItest12345678",
    LONG_SECRET: "my-super-secret-token",
    SHORT: "abc",
};

describe("redactBody", () => {
    it("redacts known key prefixes", () => {
        expect(
            redactBody('{"a":"AKLTtest12345678","b":"sk-1234567890abcdef"}', {}),
        ).toBe('{"a":"***","b":"***"}');
    });

    it("redacts values from env", () => {
        expect(redactBody("token=my-super-secret-token", env)).toBe("token=***");
    });

    it("redacts a secret that appears more than once", () => {
        expect(
            redactBody("my-super-secret-token and my-super-secret-token", env),
        ).toBe("*** and ***");
    });

    it("keeps short env values untouched", () => {
        expect(redactBody("abc", env)).toBe("abc");
    });

    it("keeps unrelated text untouched", () => {
        expect(redactBody('{"error":"InvalidAccessKey"}', env)).toBe(
            '{"error":"InvalidAccessKey"}',
        );
    });
});
