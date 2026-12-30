import { describe, expect, it } from "vitest";
import { parseConfig } from "../src/config";
import type { AccessGrant } from "../src/gateway-auth";
import { resolveTargets } from "../src/targets";
import type { GatewayEnv } from "../src/types";

const config = parseConfig({
  instances: [
    {
      id: "ok",
      preset: "deepseek",
      secrets: { token: "OK_KEY" }
    },
    {
      id: "missing",
      preset: "deepseek",
      secrets: { token: "MISSING_KEY" }
    },
    {
      id: "restricted",
      preset: "deepseek",
      secrets: { token: "OK_KEY" }
    }
  ]
});

const grant: AccessGrant = { name: "test", allow: ["ok", "missing"] };
const env: GatewayEnv = { OK_KEY: "x" };

describe("resolveTargets", () => {
  it("keeps instances with credentials and reports the rest", () => {
    const result = resolveTargets(
      ["ok", "missing", "restricted", "nope"],
      config,
      grant,
      env
    );

    expect(result.instances.map((instance) => instance.id)).toEqual(["ok"]);
    expect(result.errors.ok).toBeUndefined();
    expect(result.errors.missing).toMatchObject({ code: "CONFIG_ERROR" });
    expect(result.errors.missing?.message).not.toContain("MISSING_KEY");
    expect(result.errors.restricted).toMatchObject({
      code: "TARGET_NOT_FOUND"
    });
    expect(result.errors.nope).toMatchObject({ code: "TARGET_NOT_FOUND" });
  });

  it("does not report an error when the secret is set", () => {
    const result = resolveTargets(["ok"], config, grant, { OK_KEY: "set" });

    expect(result.instances.map((instance) => instance.id)).toEqual(["ok"]);
    expect(result.errors).toEqual({});
  });

  it("supports multiple instances using the same preset", () => {
    const result = resolveTargets(
      ["ok", "restricted"],
      config,
      { name: "all", allow: "*" },
      env
    );

    expect(result.instances.map((instance) => instance.id)).toEqual([
      "ok",
      "restricted"
    ]);
    expect(result.errors).toEqual({});
  });

  it("keeps a __proto__ target as an own error key", () => {
    const result = resolveTargets(["__proto__"], config, grant, env);

    expect(Object.keys(result.errors)).toEqual(["__proto__"]);
    expect(JSON.parse(JSON.stringify(result.errors))).toHaveProperty(
      "__proto__"
    );
  });
});
