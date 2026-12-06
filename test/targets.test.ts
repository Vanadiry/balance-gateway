import { describe, expect, it } from "vitest";
import { parseConfig } from "../src/config";
import type { AccessGrant } from "../src/gateway-auth";
import { resolveTargets } from "../src/targets";
import type { GatewayEnv } from "../src/types";

const config = parseConfig({
    instances: [
        {
            id: "ok",
            endpoint: "https://ok.example.com/balance",
            auth: { scheme: "bearer", token: "{{OK_KEY}}" },
        },
        {
            id: "missing",
            endpoint: "https://missing.example.com/balance",
            auth: { scheme: "bearer", token: "{{MISSING_KEY}}" },
        },
        {
            id: "off",
            enabled: false,
            endpoint: "https://off.example.com/balance",
            auth: { scheme: "bearer", token: "{{OK_KEY}}" },
        },
        {
            id: "restricted",
            endpoint: "https://restricted.example.com/balance",
            auth: { scheme: "bearer", token: "{{OK_KEY}}" },
        },
    ],
});

const grant: AccessGrant = { name: "test", allow: ["ok", "missing", "off"] };
const env: GatewayEnv = { OK_KEY: "x" };

describe("resolveTargets", () => {
    it("keeps instances with credentials and reports the rest", () => {
        const result = resolveTargets(
            ["ok", "missing", "off", "restricted", "nope"],
            config,
            grant,
            env,
        );

        expect(result.instances.map((instance) => instance.id)).toEqual(["ok"]);
        expect(result.errors.ok).toBeUndefined();
        expect(result.errors.missing).toMatchObject({ code: "DISABLED" });
        expect(result.errors.missing?.message).toContain("MISSING_KEY");
        expect(result.errors.off).toMatchObject({ code: "DISABLED" });
        expect(result.errors.restricted).toMatchObject({ code: "FORBIDDEN" });
        expect(result.errors.nope).toMatchObject({ code: "TARGET_NOT_FOUND" });
    });

    it("does not disable an instance when its secret is set", () => {
        const result = resolveTargets(["ok"], config, grant, { OK_KEY: "set" });

        expect(result.instances.map((instance) => instance.id)).toEqual(["ok"]);
        expect(result.errors).toEqual({});
    });

    it("keeps a __proto__ target as an own error key", () => {
        const result = resolveTargets(["__proto__"], config, grant, env);

        expect(Object.keys(result.errors)).toEqual(["__proto__"]);
        expect(JSON.parse(JSON.stringify(result.errors))).toHaveProperty("__proto__");
    });

    it("ignores placeholders outside query, headers, body and auth", () => {
        const scoped = parseConfig({
            instances: [
                {
                    id: "ok",
                    endpoint: "https://ok.example.com/{{NOT_SET}}",
                    auth: { scheme: "bearer", token: "{{OK_KEY}}" },
                },
            ],
        });

        const result = resolveTargets(["ok"], scoped, grant, env);

        expect(result.instances.map((instance) => instance.id)).toEqual(["ok"]);
        expect(result.errors).toEqual({});
    });
});
