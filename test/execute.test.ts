import { afterEach, describe, expect, it, vi } from "vitest";
import { execute } from "../src/execute";
import { MAX_RESPONSE_BYTES, sendRequest } from "../src/http";
import type { GatewayEnv, InstanceConfig } from "../src/types";

const instance: InstanceConfig = {
  id: "deepseek",
  preset: "deepseek",
  secrets: { token: "DEEPSEEK_KEY" }
};

const env: GatewayEnv = { DEEPSEEK_KEY: "tkn" };

function stubFetch(body: unknown, status = 200) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  const mock = vi.fn(async () => new Response(text, { status }));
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

describe("execute", () => {
  it("builds and sends a preset request", async () => {
    const mock = stubFetch({ balance_infos: [] });

    const result = await execute(instance, env);

    expect(result.status).toBe(200);
    expect(JSON.parse(result.body)).toEqual({ balance_infos: [] });

    const [url, init] = firstCall(mock);
    expect(url).toBe("https://api.deepseek.com/user/balance");
    expect(init.method).toBe("GET");
    expect(init.redirect).toBe("manual");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer tkn"
    });
  });

  it("returns non-2xx responses without throwing", async () => {
    stubFetch("unauthorized", 401);

    const result = await execute(instance, env);

    expect(result.status).toBe(401);
    expect(result.body).toBe("unauthorized");
  });

  it("fails when a required secret is missing", async () => {
    stubFetch({});
    await expect(execute(instance, {})).rejects.toMatchObject({
      code: "CONFIG_ERROR"
    });
  });

  it("fails for an unknown preset", async () => {
    stubFetch({});
    await expect(
      execute({ ...instance, preset: "missing" }, env)
    ).rejects.toMatchObject({ code: "CONFIG_ERROR" });
  });

  it("sends a POST body", async () => {
    const mock = stubFetch({ ok: true });

    await sendRequest(
      {
        url: "https://example.com/balance",
        method: "POST",
        headers: {},
        body: '{"token":"x"}'
      },
      1000
    );

    const [, init] = firstCall(mock);
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"token":"x"}');
  });

  it("accepts a response at the size limit", async () => {
    stubFetch("x".repeat(MAX_RESPONSE_BYTES));

    const result = await execute(instance, env);

    expect(result.body).toHaveLength(MAX_RESPONSE_BYTES);
  });

  it("stops reading a response that exceeds the size limit", async () => {
    stubFetch("x".repeat(MAX_RESPONSE_BYTES + 1));

    await expect(execute(instance, env)).rejects.toMatchObject({
      code: "UPSTREAM_ERROR",
      message: "Upstream response is too large"
    });
  });

  it("rejects early when content-length exceeds the limit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("small", {
            headers: {
              "content-type": "application/json",
              "content-length": String(MAX_RESPONSE_BYTES + 1)
            }
          })
      )
    );

    await expect(execute(instance, env)).rejects.toMatchObject({
      code: "UPSTREAM_ERROR"
    });
  });
});
