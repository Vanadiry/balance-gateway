import { afterEach, describe, expect, it, vi } from "vitest";
import { customHttp, resolveSecrets } from "../src/adapters/custom-http";
import type { GatewayEnv, InstanceConfig } from "../src/types";

const instance: InstanceConfig = {
    id: "relay-a",
    kind: "custom",
    enabled: true,
    endpoint: "https://relay.example.com/balance",
    method: "GET",
    headers: { authorization: "Bearer {{CUSTOM_RELAY_TOKEN}}" },
    cacheTtl: 60,
    timeoutMs: 1000,
    allowPrivate: false,
};

const env: GatewayEnv = { CUSTOM_RELAY_TOKEN: "tkn" };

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

describe("custom adapter", () => {
    it("passes the upstream body through", async () => {
        const mock = stubFetch({ data: { balance: 12.5 } });

        const result = await customHttp(instance, { env });

        expect(result.status).toBe(200);
        expect(JSON.parse(result.body)).toEqual({ data: { balance: 12.5 } });
        expect(result.contentType).toBe("application/json");

        const [url, init] = firstCall(mock);
        expect(url).toBe(instance.endpoint);
        expect(init.headers).toMatchObject({ authorization: "Bearer tkn" });
    });

    it("returns non-2xx responses without throwing", async () => {
        stubFetch("unauthorized", 401, "text/plain");

        const result = await customHttp(instance, { env });

        expect(result.status).toBe(401);
        expect(result.body).toBe("unauthorized");
        expect(result.contentType).toBe("text/plain");
    });

    it("fails when a referenced secret is missing", async () => {
        stubFetch({});
        await expect(customHttp(instance, { env: {} })).rejects.toMatchObject({
            code: "CONFIG_ERROR",
        });
    });

    it("sends a POST body with JSON content type by default", async () => {
        const mock = stubFetch({ ok: true });

        await customHttp(
            { ...instance, method: "POST", body: '{"token":"{{CUSTOM_RELAY_TOKEN}}"}' },
            { env },
        );

        const [, init] = firstCall(mock);
        expect(init.method).toBe("POST");
        expect(init.body).toBe('{"token":"tkn"}');
        expect(init.headers).toMatchObject({ "content-type": "application/json" });
    });
});

describe("resolveSecrets", () => {
    it("keeps text without placeholders unchanged", () => {
        expect(resolveSecrets("plain", env)).toBe("plain");
    });
});
