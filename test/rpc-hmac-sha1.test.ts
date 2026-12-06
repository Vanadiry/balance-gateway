import { afterEach, describe, expect, it, vi } from "vitest";
import {
    canonicalQuery,
    percentEncode,
    rpcHmacSha1,
    signRpcHmacSha1,
} from "../src/auth/rpc-hmac-sha1";
import { parseConfig } from "../src/config";
import { execute } from "../src/execute";
import type { GatewayEnv, InstanceConfig } from "../src/types";

const instance: InstanceConfig = {
    id: "ali",
    enabled: true,
    endpoint: "https://business.aliyuncs.com/",
    method: "GET",
    query: { Action: "QueryAccountBalance", Version: "2017-12-14" },
    headers: {},
    auth: {
        scheme: "rpc-hmac-sha1",
        accessKey: "{{ALI_AK}}",
        secretKey: "{{ALI_SK}}",
    },
    cacheTtl: 60,
    timeoutMs: 1000,
    allowPrivate: false,
};

const env: GatewayEnv = { ALI_AK: "ak", ALI_SK: "sk" };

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

describe("rpc-hmac-sha1 encoding", () => {
    it("percent-encodes the characters Aliyun cares about", () => {
        expect(percentEncode("a b")).toBe("a%20b");
        expect(percentEncode("a*b")).toBe("a%2Ab");
        expect(percentEncode("a~b")).toBe("a~b");
        expect(percentEncode("/")).toBe("%2F");
        expect(percentEncode("A-z_0.9")).toBe("A-z_0.9");
    });

    it("sorts and encodes the canonical query", () => {
        expect(
            canonicalQuery({
                AccessKeyId: "testid",
                Action: "DescribeFabricOrganization",
                Format: "XML",
                SignatureMethod: "HMAC-SHA1",
                SignatureNonce: "3ee8c1b8-83d3-44af-a94f-4e0ad82fd6cf",
                SignatureVersion: "1.0",
                Timestamp: "2018-12-23T12:46:24Z",
                Version: "2018-12-21",
            }),
        ).toBe(
            "AccessKeyId=testid&Action=DescribeFabricOrganization&Format=XML&SignatureMethod=HMAC-SHA1&SignatureNonce=3ee8c1b8-83d3-44af-a94f-4e0ad82fd6cf&SignatureVersion=1.0&Timestamp=2018-12-23T12%3A46%3A24Z&Version=2018-12-21",
        );
    });
});

describe("rpc-hmac-sha1 signature", () => {
    it("matches the official documentation example", async () => {
        const signed = await signRpcHmacSha1({
            method: "GET",
            params: {
                Action: "DescribeRegions",
                Version: "2014-05-26",
            },
            accessKeyId: "testid",
            accessKeySecret: "testsecret",
            timestamp: "2016-02-23T12:46:24Z",
            nonce: "3ee8c1b8-83d3-44af-a94f-4e0ad82fd6cf",
            format: "XML",
        });

        expect(signed.Signature).toBe("OLeaidS1JvxuMvnyHOwuJ+uX5qY=");
    });

    it("fills the common parameters", async () => {
        const signed = await signRpcHmacSha1({
            method: "GET",
            params: { Action: "DescribeFabricOrganization", Version: "2018-12-21" },
            accessKeyId: "testid",
            accessKeySecret: "testsecret",
            timestamp: "2018-12-23T12:46:24Z",
            nonce: "3ee8c1b8-83d3-44af-a94f-4e0ad82fd6cf",
            format: "XML",
        });

        expect(signed.AccessKeyId).toBe("testid");
        expect(signed.SignatureMethod).toBe("HMAC-SHA1");
        expect(signed.SignatureVersion).toBe("1.0");
        expect(signed.Timestamp).toBe("2018-12-23T12:46:24Z");
        expect(signed.SignatureNonce).toBe("3ee8c1b8-83d3-44af-a94f-4e0ad82fd6cf");
        expect(signed.Format).toBe("XML");
    });
});

describe("rpc-hmac-sha1 scheme", () => {
    it("signs the request query", async () => {
        const mock = stubFetch({ Code: "200" });

        await execute(instance, env);

        const [url] = firstCall(mock);
        const query = new URL(url).searchParams;

        expect(query.get("Action")).toBe("QueryAccountBalance");
        expect(query.get("Version")).toBe("2017-12-14");
        expect(query.get("AccessKeyId")).toBe("ak");
        expect(query.get("Format")).toBe("JSON");
        expect(query.get("Signature")).toBeTruthy();
        expect(query.get("Timestamp")).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
        expect(query.get("SignatureNonce")).toMatch(/^[0-9a-f-]{36}$/);
    });

    it("fails when a referenced secret is missing", async () => {
        stubFetch({});
        await expect(execute(instance, {})).rejects.toMatchObject({
            code: "CONFIG_ERROR",
        });
    });

    it("rejects missing credentials", () => {
        expect(() => rpcHmacSha1.validate({ scheme: "rpc-hmac-sha1" })).toThrow(
            /requires accessKey/,
        );
        expect(() =>
            rpcHmacSha1.validate({ scheme: "rpc-hmac-sha1", accessKey: "ak" }),
        ).toThrow(/requires secretKey/);
    });
});

describe("config with rpc-hmac-sha1", () => {
    it("rejects missing credentials", () => {
        expect(() =>
            parseConfig({
                instances: [
                    {
                        id: "ali",
                        endpoint: "https://business.aliyuncs.com/",
                        auth: { scheme: "rpc-hmac-sha1", accessKey: "{{ALI_AK}}" },
                    },
                ],
            }),
        ).toThrow(/requires secretKey/);
    });
});
