import { afterEach, describe, expect, it, vi } from "vitest";
import { bearerHeaders } from "../src/auth/bearer";
import { execute } from "../src/execute";
import { deepseek } from "../src/presets/deepseek";
import { glm } from "../src/presets/glm";
import type { GatewayEnv, InstanceConfig } from "../src/types";

const env: GatewayEnv = { DEEPSEEK_KEY: "sk-test" };

const instance: InstanceConfig = {
  id: "deepseek",
  preset: "deepseek",
  secrets: { token: "DEEPSEEK_KEY" }
};

function stubFetch(body: unknown) {
  const mock = vi.fn(
    async () =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { "content-type": "application/json" }
      })
  );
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

describe("bearerHeaders", () => {
  it("puts the token in the authorization header", () => {
    expect(bearerHeaders("sk-test")).toEqual({
      Authorization: "Bearer sk-test"
    });
  });

  it("supports a custom header and prefix", () => {
    expect(bearerHeaders("sk-test", "X-Api-Key", "")).toEqual({
      "X-Api-Key": "sk-test"
    });
  });
});

describe("deepseek preset", () => {
  it("sends a bearer request to the balance endpoint", async () => {
    const mock = stubFetch({ balance_infos: [] });

    await execute(instance, env);

    const [url, init] = firstCall(mock);
    expect(url).toBe("https://api.deepseek.com/user/balance");
    expect(init.headers).toMatchObject({ Authorization: "Bearer sk-test" });
  });

  it("parses the total balance as a number", () => {
    expect(
      deepseek.parse(
        JSON.stringify({
          is_available: true,
          balance_infos: [{ currency: "CNY", total_balance: "6.22" }]
        })
      )
    ).toEqual({ kind: "money", balance: 6.22 });
  });

  it("rejects an unexpected response shape", () => {
    expect(() => deepseek.parse("{}")).toThrowError(/balance_infos/);
    for (const body of ["not json", "null"]) {
      try {
        deepseek.parse(body);
        throw new Error("expected parse to fail");
      } catch (error) {
        expect(error).toMatchObject({ code: "PARSE_ERROR" });
      }
    }
  });

  it("rejects non-decimal balance strings", () => {
    for (const balance of ["0x10", "1e3", "1,234.56", ""]) {
      try {
        deepseek.parse(
          JSON.stringify({
            balance_infos: [{ currency: "CNY", total_balance: balance }]
          })
        );
        throw new Error("expected parse to fail");
      } catch (error) {
        expect(error).toMatchObject({ code: "PARSE_ERROR" });
      }
    }
  });
});

describe("glm preset", () => {
  it("builds the request with a bearer header", async () => {
    const request = await glm.build({
      secrets: { token: "glm-key" },
      now: new Date()
    });

    expect(request.url.toString()).toBe(
      "https://open.bigmodel.cn/api/biz/account/query-customer-account-report"
    );
    expect(request.headers).toEqual({ Authorization: "Bearer glm-key" });
  });

  it("parses availableBalance as a number", () => {
    expect(
      glm.parse(JSON.stringify({ data: { availableBalance: "3.5" } }))
    ).toEqual({
      kind: "money",
      balance: 3.5
    });
  });
});
