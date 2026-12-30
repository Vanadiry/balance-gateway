import { describe, expect, it } from "vitest";
import config from "../config.json";
import schema from "../config.schema.json";
import { ID_PATTERN } from "../src/ids";
import { listPresets } from "../src/presets/index";
import { validate } from "./schema-validator";

type Dict = Record<string, unknown>;

function dig(value: unknown, ...keys: string[]): unknown {
  let current: unknown = value;
  for (const key of keys) {
    if (typeof current !== "object" || current === null) return undefined;
    current = (current as Dict)[key];
  }
  return current;
}

const instanceSchema = dig(schema, "properties", "instances", "items") as Dict;

function cloneConfig(): Dict {
  return JSON.parse(JSON.stringify(config)) as Dict;
}

function firstInstance(value: Dict): Dict {
  const instances = value.instances as Dict[];
  return instances[0] as Dict;
}

describe("config schema", () => {
  it("accepts the bundled config.json", () => {
    expect(validate(schema as Dict, config)).toEqual([]);
  });

  it("rejects unknown instance fields", () => {
    const broken = cloneConfig();
    firstInstance(broken).endpoint = "https://example.com";
    firstInstance(broken).auth = { scheme: "bearer" };

    expect(validate(schema as Dict, broken).join("\n")).toContain(
      "not allowed"
    );
  });

  it("rejects a missing preset", () => {
    const broken = cloneConfig();
    delete firstInstance(broken).preset;

    expect(validate(schema as Dict, broken).join("\n")).toContain(
      "preset: required"
    );
  });

  it("rejects a preset that is not registered", () => {
    const broken = cloneConfig();
    firstInstance(broken).preset = "cookie";

    expect(validate(schema as Dict, broken).join("\n")).toContain("not one of");
  });

  it("rejects a preset missing required secrets", () => {
    const broken = cloneConfig();
    firstInstance(broken).secrets = {};

    expect(validate(schema as Dict, broken).join("\n")).toContain(
      "secrets.token: required"
    );
  });

  it("rejects unknown secret slots", () => {
    const broken = cloneConfig();
    (firstInstance(broken).secrets as Dict).extra = "OTHER";

    expect(validate(schema as Dict, broken).join("\n")).toContain(
      "not allowed"
    );
  });

  it("rejects invalid secret names", () => {
    for (const name of ["", "   ", "DEEPSEEK-KEY", "GATEWAY TOKEN"]) {
      const broken = cloneConfig();
      (firstInstance(broken).secrets as Dict).token = name;

      const errors = validate(schema as Dict, broken).join("\n");
      expect(errors).toMatch(/shorter than 1|does not match/);
    }
  });

  it("rejects unknown root and rateLimit fields", () => {
    const unknownRoot = cloneConfig();
    unknownRoot.extra = true;
    expect(validate(schema as Dict, unknownRoot).join("\n")).toContain(
      "not allowed"
    );

    const unknownRate = cloneConfig();
    (unknownRate.rateLimit as Dict).limt = 1;
    expect(validate(schema as Dict, unknownRate).join("\n")).toContain(
      "not allowed"
    );
  });

  it("rejects an out-of-range rate limit", () => {
    const broken = cloneConfig();
    (broken.rateLimit as Dict).limit = 0;

    expect(validate(schema as Dict, broken).join("\n")).toContain("below 1");
  });

  it("lists every registered preset", () => {
    const values = dig(
      instanceSchema,
      "properties",
      "preset",
      "enum"
    ) as string[];

    expect([...values].sort()).toEqual([...listPresets()].sort());
  });

  it("uses the same id pattern as the runtime", () => {
    expect(dig(instanceSchema, "properties", "id", "pattern")).toBe(
      ID_PATTERN.source
    );
  });
});
