import { describe, expect, it } from "vitest";
import { findInstance, parseConfig } from "../src/config";

const valid = {
    instances: [
        {
            id: "relay-a",
            endpoint: "https://relay.example.com/balance",
            resultPath: "data.balance",
        },
    ],
};

describe("config parsing", () => {
    it("applies defaults", () => {
        const config = parseConfig(valid);
        const instance = config.instances[0]!;

        expect(instance.kind).toBe("custom");
        expect(instance.method).toBe("GET");
        expect(instance.currency).toBe("CNY");
        expect(instance.cacheTtl).toBe(60);
        expect(instance.timeoutMs).toBe(8000);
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
                    { id: "a", endpoint: "http://relay.example.com", resultPath: "b" },
                ],
            }),
        ).toThrow(/https/);
    });

    it("rejects private hosts unless allowed", () => {
        expect(() =>
            parseConfig({
                instances: [
                    { id: "a", endpoint: "https://127.0.0.1/balance", resultPath: "b" },
                ],
            }),
        ).toThrow(/private/);

        const config = parseConfig({
            instances: [
                {
                    id: "a",
                    endpoint: "http://127.0.0.1/balance",
                    resultPath: "b",
                    allowPrivate: true,
                },
            ],
        });
        expect(config.instances[0]!.allowPrivate).toBe(true);
    });

    it("rejects unsupported kinds and missing paths", () => {
        expect(() =>
            parseConfig({
                instances: [
                    {
                        id: "a",
                        kind: "ark",
                        endpoint: "https://relay.example.com",
                        resultPath: "b",
                    },
                ],
            }),
        ).toThrow(/unsupported/);

        expect(() =>
            parseConfig({
                instances: [{ id: "a", endpoint: "https://relay.example.com" }],
            }),
        ).toThrow(/resultPath/);
    });

    it("finds instances by id", () => {
        const config = parseConfig(valid);
        expect(findInstance("relay-a", config).endpoint).toBe(
            "https://relay.example.com/balance",
        );
        expect(() => findInstance("missing", config)).toThrowError(/not found/);
    });
});
