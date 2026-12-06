import { afterEach, describe, expect, it, vi } from "vitest";
import { execute } from "../src/execute";
import { MAX_RESPONSE_BYTES } from "../src/http";
import type { GatewayEnv, InstanceConfig } from "../src/types";

const instance: InstanceConfig = {
    id: "relay-a",
    enabled: true,
    endpoint: "https://relay.example.com/balance",
    method: "GET",
    query: { probe: "1" },
    headers: { accept: "application/json" },
    auth: {
        scheme: "static-headers",
        headers: { authorization: "Bearer {{CUSTOM_TOKEN}}" },
    },
    timeoutMs: 1000,
    allowPrivate: false,
};

const env: GatewayEnv = { CUSTOM_TOKEN: "tkn" };

function stubFetch(body: unknown, status = 200, contentType = "application/json") {
    const text = typeof body === "string" ? body : JSON.stringify(body);
    const mock = vi.fn(async () =>
        new Response(text, {
            status,
            headers: { "content-type": contentType },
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

describe("execute", () => {
    it("merges query, request headers and auth headers", async () => {
        const mock = stubFetch({ data: { balance: 12.5 } });

        const result = await execute(instance, env);

        expect(result.status).toBe(200);
        expect(JSON.parse(result.body)).toEqual({ data: { balance: 12.5 } });
        expect(result.contentType).toBe("application/json");

        const [url, init] = firstCall(mock);
        expect(url).toBe("https://relay.example.com/balance?probe=1");
        expect(init.headers).toMatchObject({
            accept: "application/json",
            authorization: "Bearer tkn",
        });
    });

    it("lets auth headers override request headers", async () => {
        const mock = stubFetch({});

        await execute(
            { ...instance, headers: { authorization: "old" } },
            env,
        );

        const [, init] = firstCall(mock);
        expect(init.headers).toMatchObject({ authorization: "Bearer tkn" });
    });

    it("returns non-2xx responses without throwing", async () => {
        stubFetch("unauthorized", 401, "text/plain");

        const result = await execute(instance, env);

        expect(result.status).toBe(401);
        expect(result.body).toBe("unauthorized");
        expect(result.contentType).toBe("text/plain");
    });

    it("fails when a referenced secret is missing", async () => {
        stubFetch({});
        await expect(execute(instance, {})).rejects.toMatchObject({
            code: "CONFIG_ERROR",
        });
    });

    it("sends a POST body with JSON content type by default", async () => {
        const mock = stubFetch({ ok: true });

        await execute(
            {
                ...instance,
                method: "POST",
                body: '{"token":"{{CUSTOM_TOKEN}}"}',
            },
            env,
        );

        const [, init] = firstCall(mock);
        expect(init.method).toBe("POST");
        expect(init.body).toBe('{"token":"tkn"}');
        expect(init.headers).toMatchObject({ "content-type": "application/json" });
    });

    it("accepts a response at the size limit", async () => {
        stubFetch("x".repeat(MAX_RESPONSE_BYTES));

        const result = await execute(instance, env);

        expect(result.body).toHaveLength(MAX_RESPONSE_BYTES);
    });

    it("stops reading a response that exceeds the size limit", async () => {
        stubFetch("x".repeat(MAX_RESPONSE_BYTES + 1));

        await expect(execute(instance, env)).rejects.toMatchObject({
            code: "UPSTREAM_ERROR",
            message: "Upstream response is too large",
        });
    });

    it("rejects early when content-length exceeds the limit", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(
                async () =>
                    new Response("small", {
                        headers: {
                            "content-type": "application/json",
                            "content-length": String(MAX_RESPONSE_BYTES + 1),
                        },
                    }),
            ),
        );

        await expect(execute(instance, env)).rejects.toMatchObject({
            code: "UPSTREAM_ERROR",
        });
    });
});
