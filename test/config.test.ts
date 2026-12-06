import { describe, expect, it } from "vitest";
import { findInstance, parseConfig } from "../src/config";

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
        expect(instance.cacheTtl).toBe(60);
        expect(instance.timeoutMs).toBe(8000);
        expect(instance.enabled).toBe(true);
        expect(instance.query).toEqual({});
        expect(instance.headers).toEqual({});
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
