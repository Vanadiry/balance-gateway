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
    resultPath: "data.balance",
    currency: "USD",
    fields: { total: "data.total" },
    cacheTtl: 60,
    timeoutMs: 1000,
    allowPrivate: false,
};

const env: GatewayEnv = { CUSTOM_RELAY_TOKEN: "tkn" };

function stubFetch(body: unknown, status = 200) {
    const mock = vi.fn(async () =>
        new Response(JSON.stringify(body), {
            status,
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

describe("custom adapter", () => {
    it("resolves secrets and maps the result", async () => {
        const mock = stubFetch({ data: { balance: 12.5, total: 20 } });

        const result = await customHttp(instance, { env });

        expect(result.available).toBe("12.5");
        expect(result.currency).toBe("USD");
        expect(result.fields?.total).toBe("20");

        const [url, init] = firstCall(mock);
        expect(url).toBe(instance.endpoint);
        expect(init.headers).toMatchObject({ authorization: "Bearer tkn" });
    });

    it("fails when a referenced secret is missing", async () => {
        stubFetch({});
        await expect(customHttp(instance, { env: {} })).rejects.toMatchObject({
            code: "CONFIG_ERROR",
        });
    });

    it("maps 401 to AUTH_FAILED", async () => {
        stubFetch({}, 401);
        await expect(customHttp(instance, { env })).rejects.toMatchObject({
            code: "AUTH_FAILED",
        });
    });

    it("fails when the result path is missing", async () => {
        stubFetch({ data: {} });
        await expect(customHttp(instance, { env })).rejects.toMatchObject({
            code: "MAPPING_ERROR",
        });
    });

    it("sends a POST body with JSON content type by default", async () => {
        const mock = stubFetch({ data: { balance: 1 } });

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
