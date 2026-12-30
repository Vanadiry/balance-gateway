import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queryInstance } from "../src/query";
import type { GatewayEnv, InstanceConfig } from "../src/types";

const instance: InstanceConfig = {
  id: "deepseek",
  preset: "deepseek",
  secrets: { token: "DEEPSEEK_KEY" }
};

const env: GatewayEnv = { DEEPSEEK_KEY: "key" };

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("queryInstance", () => {
  it("returns the upstream response on success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response('{"balance_infos":[]}', { status: 200 }))
    );

    const result = await queryInstance(instance, env);

    expect(result).toEqual({
      instance: "deepseek",
      ok: true,
      response: { status: 200, body: '{"balance_infos":[]}' }
    });
  });

  it("maps TimeoutError to TIMEOUT", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const error = new Error("timed out");
        error.name = "TimeoutError";
        throw error;
      })
    );

    const result = await queryInstance(instance, env);

    expect(result).toMatchObject({
      ok: false,
      error: { code: "TIMEOUT", message: "Upstream request timed out" }
    });
  });

  it("maps nested timeout causes to TIMEOUT", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        const cause = new Error("aborted");
        cause.name = "AbortError";
        throw new TypeError("terminated", { cause });
      })
    );

    const result = await queryInstance(instance, env);

    expect(result).toMatchObject({
      ok: false,
      error: { code: "TIMEOUT" }
    });
  });

  it("hides unexpected upstream error details", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("internal host detail");
      })
    );

    const result = await queryInstance(instance, env);

    expect(result).toMatchObject({
      ok: false,
      error: { code: "UPSTREAM_ERROR", message: "Upstream request failed" }
    });
    expect(JSON.stringify(result)).not.toContain("internal host detail");
  });

  it("keeps GatewayError details such as missing secrets generic", async () => {
    const result = await queryInstance(instance, {});

    expect(result).toMatchObject({
      ok: false,
      error: { code: "CONFIG_ERROR", message: "Missing required secret" }
    });
  });
});
