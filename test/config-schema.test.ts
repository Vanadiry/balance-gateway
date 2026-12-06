import { describe, expect, it } from "vitest";
import config from "../config.json";
import schema from "../config.schema.json";
import { listAuthSchemes } from "../src/auth/index";
import { ID_PATTERN } from "../src/ids";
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
const authSchema = dig(instanceSchema, "properties", "auth") as Dict;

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
        firstInstance(broken).label = "DeepSeek";

        expect(validate(schema as Dict, broken).join("\n")).toContain("not allowed");
    });

    it("rejects a missing endpoint", () => {
        const broken = cloneConfig();
        delete firstInstance(broken).endpoint;

        expect(validate(schema as Dict, broken).join("\n")).toContain(
            "endpoint: required",
        );
    });

    it("rejects a scheme that is not registered", () => {
        const broken = cloneConfig();
        (firstInstance(broken).auth as Dict).scheme = "cookie";

        expect(validate(schema as Dict, broken).join("\n")).toContain("not one of");
    });

    it("rejects an out-of-range rate limit", () => {
        const broken = cloneConfig();
        (broken.rateLimit as Dict).limit = 0;

        expect(validate(schema as Dict, broken).join("\n")).toContain("below 1");
    });

    it("lists every registered auth scheme", () => {
        const values = dig(authSchema, "properties", "scheme", "enum") as string[];

        expect([...values].sort()).toEqual([...listAuthSchemes()].sort());
    });

    it("uses the same id pattern as the runtime", () => {
        expect(dig(instanceSchema, "properties", "id", "pattern")).toBe(
            ID_PATTERN.source,
        );
    });
});