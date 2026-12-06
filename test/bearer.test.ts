import { afterEach, describe, expect, it, vi } from "vitest";
import { bearer } from "../src/auth/bearer";
import { parseConfig } from "../src/config";
import { execute } from "../src/execute";
import type { GatewayEnv, InstanceConfig } from "../src/types";

const env: GatewayEnv = { DEEPSEEK_KEY: "sk-test" };

const instance: InstanceConfig = {
    id: "deepseek",
    enabled: true,
    endpoint: "https://api.deepseek.com/user/balance",
    method: "GET",
    query: {},
    headers: {},
    auth: { scheme: "bearer", token: "{{DEEPSEEK_KEY}}" },
    cacheTtl: 60,
    timeoutMs: 1000,
    allowPrivate: false,
};

function stubFetch(body: unknown) {
    const mock = vi.fn(async () =>
        new Response(JSON.stringify(body), {
            status: 200,
            headers: { "content-type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", mock);
    return mock;
}

function firstCall(mock: ReturnType<typeof stubFetch>): [string, RequestInit] {
    const calls = mock.mock.calls as unknown as Array<[string, RequestInit]>;
    return calls[0] ?? ["", {}];
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("bearer scheme", () => {
    it("puts the token in the authorization header", async () => {
        const mock = stubFetch({ is_available: true });

        await execute(instance, env);

        const [, init] = firstCall(mock);
        expect(init.headers).toMatchObject({ Authorization: "Bearer sk-test" });
    });

    it("supports a custom header and prefix", async () => {
        const mock = stubFetch({});

        await execute(
            {
                ...instance,
                auth: {
                    scheme: "bearer",
                    token: "{{DEEPSEEK_KEY}}",
                    header: "X-Api-Key",
                    prefix: "",
                },
            },
            env,
        );

        const [, init] = firstCall(mock);
        expect(init.headers).toMatchObject({ "X-Api-Key": "sk-test" });
    });

    it("rejects a missing token", () => {
        expect(() => bearer.validate({ scheme: "bearer" })).toThrow(/requires token/);
    });
});

describe("config with bearer", () => {
    it("accepts a bearer instance", () => {
        const config = parseConfig({
            instances: [
                {
                    id: "deepseek",
                    endpoint: "https://api.deepseek.com/user/balance",
                    auth: { scheme: "bearer", token: "{{DEEPSEEK_KEY}}" },
                },
            ],
        });

        expect(config.instances[0]!.auth.scheme).toBe("bearer");
    });

    it("rejects bearer without token", () => {
        expect(() =>
            parseConfig({
                instances: [
                    {
                        id: "a",
                        endpoint: "https://relay.example.com",
                        auth: { scheme: "bearer" },
                    },
                ],
            }),
        ).toThrow(/requires token/);
    });
});
