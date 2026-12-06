import { describe, expect, it } from "vitest";
import { findInstance, getConfig, parseConfig } from "../src/config";
import type { GatewayEnv } from "../src/types";

const valid = {
    instances: [
        {
            id: "relay-a",
            endpoint: "https://relay.example.com/balance",
            auth: {
                scheme: "static-headers",
                headers: { Authorization: "Bearer {{TOKEN}}" },
            },
        },
    ],
};

describe("config parsing", () => {
    it("applies defaults", () => {
        const config = parseConfig(valid);
        const instance = config.instances[0]!;

        expect(instance.method).toBe("GET");
        expect(instance.timeoutMs).toBe(8000);
        expect(instance.enabled).toBe(true);
        expect(instance.query).toEqual({});
        expect(instance.headers).toEqual({});
    });

    it("applies rate limit defaults", () => {
        expect(parseConfig({ instances: [] }).rateLimit).toEqual({
            enabled: true,
            limit: 10,
            windowSeconds: 60,
        });
    });

    it("reads a custom rate limit", () => {
        expect(
            parseConfig({
                rateLimit: { enabled: false, limit: 3, windowSeconds: 30 },
                instances: [],
            }).rateLimit,
        ).toEqual({ enabled: false, limit: 3, windowSeconds: 30 });
    });

    it("rejects an invalid rate limit", () => {
        expect(() =>
            parseConfig({ rateLimit: { limit: 0 }, instances: [] }),
        ).toThrow(/rateLimit.limit/);
        expect(() =>
            parseConfig({ rateLimit: { windowSeconds: 0 }, instances: [] }),
        ).toThrow(/rateLimit.windowSeconds/);
        expect(() =>
            parseConfig({ rateLimit: { enabled: "yes" }, instances: [] }),
        ).toThrow(/rateLimit.enabled/);
        expect(() => parseConfig({ rateLimit: "x", instances: [] })).toThrow(
            /rateLimit is not an object/,
        );
    });

    it("loads the repository config", () => {
        expect(() => getConfig()).not.toThrow();
    });

    it("ignores the legacy CONFIG env", () => {
        const config = getConfig({
            CONFIG: JSON.stringify({
                instances: [
                    {
                        id: "relay",
                        endpoint: "https://relay.example.com/balance",
                        auth: { scheme: "bearer", token: "{{TOKEN}}" },
                    },
                ],
            }),
        } satisfies GatewayEnv);

        expect(config.instances.some((item) => item.id === "relay")).toBe(false);
    });

    it("does not fail on an invalid CONFIG env", () => {
        expect(() => getConfig({ CONFIG: "{" } satisfies GatewayEnv)).not.toThrow();
    });

    it("rejects duplicate ids", () => {
        expect(() =>
            parseConfig({ instances: [valid.instances[0], valid.instances[0]] }),
        ).toThrow(/duplicate/);
    });

    it("rejects non-https endpoints", () => {
        expect(() =>
            parseConfig({
                instances: [
                    {
                        id: "a",
                        endpoint: "http://relay.example.com",
                        auth: valid.instances[0]!.auth,
                    },
                ],
            }),
        ).toThrow(/https/);
    });

    it("rejects private hosts unless allowed", () => {
        expect(() =>
            parseConfig({
                instances: [
                    {
                        id: "a",
                        endpoint: "https://127.0.0.1/balance",
                        auth: valid.instances[0]!.auth,
                    },
                ],
            }),
        ).toThrow(/private/);

        const config = parseConfig({
            instances: [
                {
                    id: "a",
                    endpoint: "http://127.0.0.1/balance",
                    auth: valid.instances[0]!.auth,
                    allowPrivate: true,
                },
            ],
        });
        expect(config.instances[0]!.allowPrivate).toBe(true);
    });

    it("rejects unknown auth schemes", () => {
        expect(() =>
            parseConfig({
                instances: [
                    {
                        id: "a",
                        endpoint: "https://relay.example.com",
                        auth: { scheme: "nope" },
                    },
                ],
            }),
        ).toThrow(/unknown auth scheme/);
    });

    it("rejects invalid scheme config", () => {
        expect(() =>
            parseConfig({
                instances: [
                    {
                        id: "a",
                        endpoint: "https://relay.example.com",
                        auth: { scheme: "static-headers" },
                    },
                ],
            }),
        ).toThrow(/requires headers/);
    });

    it("rejects missing auth", () => {
        expect(() =>
            parseConfig({
                instances: [{ id: "a", endpoint: "https://relay.example.com" }],
            }),
        ).toThrow(/auth is missing/);
    });

    it("finds instances by id", () => {
        const config = parseConfig(valid);
        expect(findInstance("relay-a", config).endpoint).toBe(
            "https://relay.example.com/balance",
        );
        expect(() => findInstance("missing", config)).toThrowError(/not found/);
    });
});
