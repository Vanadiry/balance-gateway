import { describe, expect, it } from "vitest";
import { missingSecretNames, resolveInstanceSecrets } from "../src/secrets";
import type { GatewayEnv, InstanceConfig } from "../src/types";

const deepseek: InstanceConfig = {
  id: "deepseek",
  preset: "deepseek",
  secrets: { token: "DEEPSEEK_KEY" }
};

const ark: InstanceConfig = {
  id: "ark",
  preset: "ark",
  secrets: { accessKey: "ARK_AK", secretKey: "ARK_SK" }
};

describe("missingSecretNames", () => {
  it("returns no names when every secret is set", () => {
    const env: GatewayEnv = { DEEPSEEK_KEY: "key" };
    expect(missingSecretNames(deepseek, env)).toEqual([]);
  });

  it("reports missing and empty values", () => {
    expect(missingSecretNames(deepseek, {})).toEqual(["DEEPSEEK_KEY"]);
    expect(missingSecretNames(deepseek, { DEEPSEEK_KEY: "" })).toEqual([
      "DEEPSEEK_KEY"
    ]);
  });

  it("reports all missing slots of a preset", () => {
    expect(missingSecretNames(ark, { ARK_AK: "ak" })).toEqual(["ARK_SK"]);
    expect(missingSecretNames(ark, {})).toEqual(["ARK_AK", "ARK_SK"]);
  });

  it("ignores inherited properties on the env object", () => {
    const env = Object.create({ DEEPSEEK_KEY: "inherited" }) as GatewayEnv;
    expect(missingSecretNames(deepseek, env)).toEqual(["DEEPSEEK_KEY"]);
  });
});

describe("resolveInstanceSecrets", () => {
  it("maps slots to secret values", () => {
    expect(resolveInstanceSecrets(ark, { ARK_AK: "ak", ARK_SK: "sk" })).toEqual(
      { accessKey: "ak", secretKey: "sk" }
    );
  });

  it("throws a generic CONFIG_ERROR when secrets are missing", () => {
    expect(() => resolveInstanceSecrets(deepseek, {})).toThrowError(
      /Missing required secret/
    );
    try {
      resolveInstanceSecrets(deepseek, {});
    } catch (error) {
      expect(error).toMatchObject({ code: "CONFIG_ERROR" });
      expect((error as Error).message).not.toContain("DEEPSEEK_KEY");
    }
  });
});
