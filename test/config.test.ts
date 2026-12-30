import { describe, expect, it } from "vitest";
import { findInstance, getConfig, parseConfig } from "../src/config";

const valid = {
  instances: [
    {
      id: "deepseek",
      preset: "deepseek",
      secrets: { token: "DEEPSEEK_KEY" }
    }
  ]
};

describe("config parsing", () => {
  it("parses preset instances", () => {
    const config = parseConfig(valid);
    expect(config.instances).toEqual([
      {
        id: "deepseek",
        preset: "deepseek",
        secrets: { token: "DEEPSEEK_KEY" }
      }
    ]);
  });

  it("applies rate limit defaults", () => {
    expect(parseConfig({ instances: [] }).rateLimit).toEqual({
      enabled: true,
      limit: 10,
      windowSeconds: 60
    });
  });

  it("reads a custom rate limit", () => {
    expect(
      parseConfig({
        rateLimit: { enabled: false, limit: 3, windowSeconds: 30 },
        instances: []
      }).rateLimit
    ).toEqual({ enabled: false, limit: 3, windowSeconds: 30 });
  });

  it("rejects an invalid rate limit", () => {
    expect(() =>
      parseConfig({ rateLimit: { limit: 0 }, instances: [] })
    ).toThrow(/rateLimit.limit/);
    expect(() =>
      parseConfig({ rateLimit: { windowSeconds: 0 }, instances: [] })
    ).toThrow(/rateLimit.windowSeconds/);
    expect(() =>
      parseConfig({ rateLimit: { enabled: "yes" }, instances: [] })
    ).toThrow(/rateLimit.enabled/);
    expect(() => parseConfig({ rateLimit: "x", instances: [] })).toThrow(
      /rateLimit is not an object/
    );
  });

  it("loads the repository config", () => {
    expect(() => getConfig()).not.toThrow();
  });

  it("rejects duplicate ids", () => {
    expect(() =>
      parseConfig({ instances: [valid.instances[0], valid.instances[0]] })
    ).toThrow(/duplicate/);
  });

  it("rejects unknown presets", () => {
    expect(() =>
      parseConfig({
        instances: [{ id: "a", preset: "nope", secrets: { token: "KEY" } }]
      })
    ).toThrow(/unknown preset/);
  });

  it("rejects missing preset", () => {
    expect(() =>
      parseConfig({
        instances: [{ id: "a", secrets: { token: "KEY" } }]
      })
    ).toThrow(/preset is missing/);
  });

  it("rejects missing secret slots", () => {
    expect(() =>
      parseConfig({
        instances: [{ id: "ark", preset: "ark", secrets: { accessKey: "AK" } }]
      })
    ).toThrow(/missing secret slot secretKey/);
    expect(() =>
      parseConfig({
        instances: [{ id: "deepseek", preset: "deepseek" }]
      })
    ).toThrow(/secrets is not an object/);
  });

  it("rejects unknown secret slots and empty secret names", () => {
    expect(() =>
      parseConfig({
        instances: [
          {
            id: "deepseek",
            preset: "deepseek",
            secrets: { token: "KEY", extra: "OTHER" }
          }
        ]
      })
    ).toThrow(/unknown secret slot extra/);
    expect(() =>
      parseConfig({
        instances: [
          { id: "deepseek", preset: "deepseek", secrets: { token: "" } }
        ]
      })
    ).toThrow(/non-empty string/);
  });

  it("rejects legacy request fields", () => {
    expect(() =>
      parseConfig({
        instances: [
          {
            ...valid.instances[0],
            endpoint: "https://relay.example.com/balance"
          }
        ]
      })
    ).toThrow(/unknown field endpoint/);
  });

  it("enforces the id format and reserved ids", () => {
    for (const id of [
      "Ark",
      "ark.json",
      "-ark",
      "_errors",
      "__proto__",
      "a".repeat(64)
    ]) {
      expect(() =>
        parseConfig({
          instances: [{ id, preset: "deepseek", secrets: { token: "KEY" } }]
        })
      ).toThrow(/id does not match|id is reserved/);
    }
    expect(() =>
      parseConfig({
        instances: [
          { id: "ark_1", preset: "deepseek", secrets: { token: "KEY" } }
        ]
      })
    ).not.toThrow();
  });

  it("finds instances by id", () => {
    const config = parseConfig(valid);
    expect(findInstance("deepseek", config).preset).toBe("deepseek");
    expect(() => findInstance("missing", config)).toThrowError(/not found/);
  });
});
