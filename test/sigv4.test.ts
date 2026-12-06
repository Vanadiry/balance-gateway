// secret-scan: allow-file
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    canonicalQuery,
    formatDate,
    hmacSha256SigV4,
    percentEncode,
    signSigV4,
} from "../src/auth/hmac-sha256-sigv4";
import { parseConfig } from "../src/config";
import { execute } from "../src/execute";
import type { GatewayEnv, InstanceConfig } from "../src/types";

const instance: InstanceConfig = {
    id: "billing",
    enabled: true,
    endpoint: "https://billing.volcengineapi.com/",
    method: "GET",
    query: {
        Action: "QueryBalanceAcct",
        Version: "2022-01-01",
    },
    headers: {},
    auth: {
        scheme: "hmac-sha256-sigv4",
        accessKey: "{{ARK_AK}}",
        secretKey: "{{ARK_SK}}",
        region: "cn-beijing",
        service: "billing",
    },
    timeoutMs: 1000,
    allowPrivate: false,
};

const env: GatewayEnv = { ARK_AK: "ak", ARK_SK: "sk" };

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

describe("hmac-sha256-sigv4 helpers", () => {
    it("formats the date", () => {
        expect(formatDate(new Date("2025-03-29T18:09:37Z"))).toBe("20250329T180937Z");
    });

    it("encodes and sorts the canonical query", () => {
        expect(percentEncode("a b")).toBe("a%20b");
        expect(percentEncode("a*b")).toBe("a%2Ab");
        expect(percentEncode("a~b")).toBe("a~b");
        expect(
            canonicalQuery(
                new URL(
                    "https://example.com/?Version=2022-01-01&Action=QueryBalanceAcct&space=a%20b",
                ),
            ),
        ).toBe("Action=QueryBalanceAcct&Version=2022-01-01&space=a%20b");
    });
});

describe("hmac-sha256-sigv4 signature", () => {
    it("matches the official documentation example", async () => {
        const result = await signSigV4({
            method: "GET",
            url: new URL(
                "https://billing.volcengineapi.com/?Action=QueryBalanceAcct&Version=2022-01-01",
            ),
            headers: {},
            accessKeyId: "AKLTYWViMTVmZGYzM2E0NDI5Mzk2MDZjNjFmMjc2MjRjMzg",
            secretKey: "WkRZeE1EQmxPVGhsWWpWak5HVmtNbUUxTXpZeU9UVXlOMlE1TmpZeVlqTQ==",
            region: "cn-beijing",
            service: "billing",
            now: new Date("2025-03-29T18:09:37Z"),
        });

        expect(result.xDate).toBe("20250329T180937Z");
        expect(result.headers["X-Date"]).toBe("20250329T180937Z");
        expect(result.authorization).toContain(
            "Signature=1eda9e7e6b1728151a8e8791fdaf67cfbd28bd5c80d0fce2eb208746cf483105",
        );
    });
});

describe("hmac-sha256-sigv4 scheme", () => {
    it("signs the request headers", async () => {
        const mock = stubFetch({ Code: "200" });

        await execute(instance, env);

        const [url, init] = firstCall(mock);
        const headers = init.headers as Record<string, string>;

        expect(url).toBe(
            "https://billing.volcengineapi.com/?Action=QueryBalanceAcct&Version=2022-01-01",
        );
        expect(headers["X-Date"]).toMatch(/^\d{8}T\d{6}Z$/);
        expect(headers.Authorization).toMatch(
            /^HMAC-SHA256 Credential=ak\/\d{8}\/cn-beijing\/billing\/request, SignedHeaders=host;x-date, Signature=[0-9a-f]{64}$/,
        );
    });

    it("fails when a referenced secret is missing", async () => {
        stubFetch({});
        await expect(execute(instance, {})).rejects.toMatchObject({
            code: "CONFIG_ERROR",
        });
    });

    it("rejects missing region or service", () => {
        expect(() =>
            hmacSha256SigV4.validate({
                scheme: "hmac-sha256-sigv4",
                accessKey: "ak",
                secretKey: "sk",
                service: "billing",
            }),
        ).toThrow(/requires region/);

        expect(() =>
            hmacSha256SigV4.validate({
                scheme: "hmac-sha256-sigv4",
                accessKey: "ak",
                secretKey: "sk",
                region: "cn-beijing",
            }),
        ).toThrow(/requires service/);
    });

    it("rejects a malformed signedHeaders", () => {
        expect(() =>
            hmacSha256SigV4.validate({
                scheme: "hmac-sha256-sigv4",
                accessKey: "ak",
                secretKey: "sk",
                region: "cn-beijing",
                service: "billing",
                signedHeaders: "host;x-date",
            }),
        ).toThrow(/signedHeaders/);
    });
});

describe("config with hmac-sha256-sigv4", () => {
    it("rejects missing region", () => {
        expect(() =>
            parseConfig({
                instances: [
                    {
                        id: "billing",
                        endpoint: "https://billing.volcengineapi.com/",
                        auth: {
                            scheme: "hmac-sha256-sigv4",
                            accessKey: "{{ARK_AK}}",
                            secretKey: "{{ARK_SK}}",
                            service: "billing",
                        },
                    },
                ],
            }),
        ).toThrow(/requires region/);
    });
});
