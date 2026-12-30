import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/index";
import type { GatewayEnv } from "../src/types";

const TOKEN = "test-token";

function namespace(result: {
  allowed: boolean;
  retryAfter?: number;
}): DurableObjectNamespace {
  return {
    idFromName: (name: string) => name,
    get: () => ({
      fetch: async () =>
        Response.json({
          allowed: result.allowed,
          retryAfter: result.retryAfter ?? 0
        })
    })
  } as unknown as DurableObjectNamespace;
}

function baseEnv(overrides: Partial<GatewayEnv> = {}): GatewayEnv {
  return {
    GATEWAY_TOKEN: TOKEN,
    DEEPSEEK_KEY: "deepseek-key",
    GLM_KEY: "glm-key",
    ARK_AK: "ark-ak",
    ARK_SK: "ark-sk",
    ALI_AK: "ali-ak",
    ALI_SK: "ali-sk",
    OPENCODE_GO_KEY: "oc-key",
    RATE_LIMITER: namespace({ allowed: true }),
    ...overrides
  };
}

async function get(
  path: string,
  env: GatewayEnv = baseEnv()
): Promise<Response> {
  return app.request(path, { headers: { "X-Gateway-Token": TOKEN } }, env);
}

function stubUpstream(body: unknown, status = 200): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(body, { status }))
  );
}

const deepseekBody = {
  is_available: true,
  balance_infos: [
    {
      currency: "CNY",
      total_balance: "6.22",
      granted_balance: "0.00",
      topped_up_balance: "6.22"
    }
  ]
};

const opencodeBody = {
  usage: {
    rolling: {
      status: "ok",
      percent: 0,
      resetsAt: "2026-12-29T19:07:54.000Z"
    },
    weekly: {
      status: "ok",
      percent: 1,
      resetsAt: "2027-01-04T00:00:00.000Z"
    },
    monthly: {
      status: "ok",
      percent: 0,
      resetsAt: "2027-01-29T09:02:35.000Z"
    }
  }
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

describe("healthz", () => {
  it("does not require a gateway token", async () => {
    const response = await app.request("/healthz", {}, baseEnv());
    const body = (await response.json()) as { ok: boolean; version: string };

    expect(response.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.version).toBeTruthy();
  });
});

describe("GET /v1/balance", () => {
  it("returns a unified money balance under the instance id", async () => {
    stubUpstream(deepseekBody);

    const response = await get("/v1/balance?target=deepseek");
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(body.deepseek).toEqual({ kind: "money", balance: 6.22 });
    expect(body._errors).toEqual({});
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("returns a unified quota balance", async () => {
    stubUpstream(opencodeBody);

    const response = await get("/v1/balance?target=opencode-go");
    const body = (await response.json()) as Record<string, unknown>;

    expect(body["opencode-go"]).toEqual({
      kind: "quota",
      balance: 1,
      detail: {
        rolling: {
          balance: 1,
          resetsAt: "2026-12-29T19:07:54.000Z"
        },
        weekly: {
          balance: 0.99,
          resetsAt: "2027-01-04T00:00:00.000Z"
        },
        monthly: {
          balance: 1,
          resetsAt: "2027-01-29T09:02:35.000Z"
        }
      }
    });
  });

  it("accepts comma separated and case-insensitive targets", async () => {
    const mock = vi.fn(async () => Response.json(deepseekBody));
    vi.stubGlobal("fetch", mock);

    const response = await get("/v1/balance?target=DeepSeek,deepseek");
    const body = (await response.json()) as Record<string, unknown>;

    expect(body.deepseek).toEqual({ kind: "money", balance: 6.22 });
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("accepts multiple repeated target parameters", async () => {
    const mock = vi.fn(async () => Response.json(deepseekBody));
    vi.stubGlobal("fetch", mock);

    const response = await get("/v1/balance?target=DeepSeek&target=deepseek");
    const body = (await response.json()) as Record<string, unknown>;

    expect(body.deepseek).toEqual({ kind: "money", balance: 6.22 });
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("merges auth into the upstream call", async () => {
    const mock = vi.fn(async () => Response.json(deepseekBody));
    vi.stubGlobal("fetch", mock);

    await get("/v1/balance?target=deepseek");

    const [url, init] = mock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.deepseek.com/user/balance");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer deepseek-key"
    });
  });

  it("reports a missing secret as CONFIG_ERROR without calling upstream", async () => {
    const mock = vi.fn(async () => Response.json({}));
    vi.stubGlobal("fetch", mock);

    const response = await get(
      "/v1/balance?target=glm",
      baseEnv({ GLM_KEY: undefined })
    );
    const body = (await response.json()) as {
      _errors: Record<string, { code: string; message: string }>;
    };

    expect(response.status).toBe(200);
    expect(body._errors.glm).toMatchObject({ code: "CONFIG_ERROR" });
    expect(body._errors.glm?.message).not.toContain("GLM_KEY");
    expect(mock).not.toHaveBeenCalled();
  });

  it("records an upstream non-2xx status without returning data", async () => {
    stubUpstream({ error: "nope" }, 401);

    const response = await get("/v1/balance?target=deepseek");
    const body = (await response.json()) as {
      deepseek?: unknown;
      _errors: Record<string, { code: string; status: number }>;
    };

    expect(body.deepseek).toBeUndefined();
    expect(body._errors.deepseek).toMatchObject({
      code: "UPSTREAM_ERROR",
      status: 401
    });
  });

  it("records an unexpected response shape as PARSE_ERROR", async () => {
    stubUpstream({ unexpected: true });

    const response = await get("/v1/balance?target=deepseek");
    const body = (await response.json()) as {
      deepseek?: unknown;
      _errors: Record<string, { code: string }>;
    };

    expect(body.deepseek).toBeUndefined();
    expect(body._errors.deepseek?.code).toBe("PARSE_ERROR");
  });

  it("puts an unknown target in _errors", async () => {
    const response = await get("/v1/balance?target=nope");
    const body = (await response.json()) as {
      _errors: Record<string, { code: string }>;
    };

    expect(response.status).toBe(200);
    expect(body._errors.nope?.code).toBe("TARGET_NOT_FOUND");
  });

  it("rejects an empty target list", async () => {
    const response = await get("/v1/balance");
    const body = (await response.json()) as {
      error: { code: string };
    };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("BAD_REQUEST");
  });

  it("rejects an invalid target", async () => {
    const response = await get("/v1/balance?target=_errors");
    const body = (await response.json()) as { error: { code: string } };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("BAD_REQUEST");
  });
});

describe("GET /v1/balance/raw", () => {
  it("returns the upstream body under the instance id", async () => {
    stubUpstream(deepseekBody);

    const response = await get("/v1/balance/raw?target=deepseek");
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(body.deepseek).toEqual(deepseekBody);
    expect(body._errors).toEqual({});
  });

  it("forwards a non-2xx upstream body and records the status", async () => {
    stubUpstream({ error: "nope" }, 401);

    const response = await get("/v1/balance/raw?target=deepseek");
    const body = (await response.json()) as {
      deepseek: unknown;
      _errors: Record<string, { code: string; status: number }>;
    };

    expect(body.deepseek).toEqual({ error: "nope" });
    expect(body._errors.deepseek).toMatchObject({
      code: "UPSTREAM_ERROR",
      status: 401
    });
  });

  it("supports POST requests", async () => {
    stubUpstream(deepseekBody);

    const response = await app.request(
      "/v1/balance/raw",
      {
        method: "POST",
        headers: {
          "X-Gateway-Token": TOKEN,
          "content-type": "application/json"
        },
        body: JSON.stringify({ target: ["deepseek"] })
      },
      baseEnv()
    );
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(body.deepseek).toEqual(deepseekBody);
  });
});

describe("POST /v1/balance", () => {
  it("accepts a target array", async () => {
    stubUpstream(deepseekBody);

    const response = await app.request(
      "/v1/balance",
      {
        method: "POST",
        headers: {
          "X-Gateway-Token": TOKEN,
          "content-type": "application/json"
        },
        body: JSON.stringify({ target: ["deepseek"] })
      },
      baseEnv()
    );
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(body.deepseek).toEqual({ kind: "money", balance: 6.22 });
  });

  it("accepts a comma separated target string", async () => {
    const mock = vi.fn(async () => Response.json(deepseekBody));
    vi.stubGlobal("fetch", mock);

    const response = await app.request(
      "/v1/balance",
      {
        method: "POST",
        headers: {
          "X-Gateway-Token": TOKEN,
          "content-type": "application/json"
        },
        body: JSON.stringify({ target: "DeepSeek,deepseek" })
      },
      baseEnv()
    );
    const body = (await response.json()) as Record<string, unknown>;

    expect(response.status).toBe(200);
    expect(body.deepseek).toEqual({ kind: "money", balance: 6.22 });
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it("rejects a non-string target", async () => {
    const response = await app.request(
      "/v1/balance",
      {
        method: "POST",
        headers: {
          "X-Gateway-Token": TOKEN,
          "content-type": "application/json"
        },
        body: JSON.stringify({ target: 1 })
      },
      baseEnv()
    );
    const body = (await response.json()) as { error: { code: string } };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("BAD_REQUEST");
  });

  it("rejects a JSON null body", async () => {
    const response = await app.request(
      "/v1/balance",
      {
        method: "POST",
        headers: {
          "X-Gateway-Token": TOKEN,
          "content-type": "application/json"
        },
        body: "null"
      },
      baseEnv()
    );
    const body = (await response.json()) as { error: { code: string } };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("BAD_REQUEST");
  });

  it("rejects a non-JSON content type", async () => {
    const response = await app.request(
      "/v1/balance",
      {
        method: "POST",
        headers: {
          "X-Gateway-Token": TOKEN,
          "content-type": "text/plain"
        },
        body: '{"target":"deepseek"}'
      },
      baseEnv()
    );
    const body = (await response.json()) as { error: { code: string } };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("BAD_REQUEST");
  });

  it("rejects an oversized body", async () => {
    const response = await app.request(
      "/v1/balance",
      {
        method: "POST",
        headers: {
          "X-Gateway-Token": TOKEN,
          "content-type": "application/json"
        },
        body: JSON.stringify({ target: "a".repeat(20 * 1024) })
      },
      baseEnv()
    );
    const body = (await response.json()) as { error: { code: string } };

    expect(response.status).toBe(400);
    expect(body.error.code).toBe("BAD_REQUEST");
  });
});

describe("gateway auth", () => {
  it("rejects a missing token", async () => {
    const response = await app.request(
      "/v1/balance?target=deepseek",
      {},
      baseEnv()
    );
    const body = (await response.json()) as { error: { code: string } };

    expect(response.status).toBe(401);
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("rejects a wrong token", async () => {
    const response = await app.request(
      "/v1/balance?target=deepseek",
      { headers: { "X-Gateway-Token": "wrong" } },
      baseEnv()
    );

    expect(response.status).toBe(401);
  });

  it("fails closed when no token is configured", async () => {
    const response = await app.request(
      "/v1/balance?target=deepseek",
      { headers: { "X-Gateway-Token": TOKEN } },
      baseEnv({ GATEWAY_TOKEN: undefined })
    );
    const body = (await response.json()) as { error: { code: string } };

    expect(response.status).toBe(503);
    expect(body.error.code).toBe("CONFIG_ERROR");
  });

  it("hides instances not allowed for access tokens", async () => {
    const response = await app.request(
      "/v1/balance?target=glm",
      { headers: { "X-Gateway-Token": "client-token" } },
      baseEnv({
        GATEWAY_TOKEN: undefined,
        ACCESS_TOKENS: JSON.stringify([
          { name: "client", token: "client-token", allow: ["deepseek"] }
        ])
      })
    );
    const body = (await response.json()) as {
      _errors: Record<string, { code: string; message: string }>;
    };

    expect(body._errors.glm?.code).toBe("TARGET_NOT_FOUND");
    expect(body._errors.glm?.message).not.toContain("Token cannot access");
  });
});

describe("rate limiting", () => {
  it("returns 429 with Retry-After when blocked", async () => {
    const response = await get(
      "/v1/balance?target=deepseek",
      baseEnv({ RATE_LIMITER: namespace({ allowed: false, retryAfter: 7 }) })
    );
    const body = (await response.json()) as { error: { code: string } };

    expect(response.status).toBe(429);
    expect(body.error.code).toBe("RATE_LIMITED");
    expect(response.headers.get("retry-after")).toBe("7");
  });

  it("allows the request when the binding is missing", async () => {
    stubUpstream(deepseekBody);

    const response = await get(
      "/v1/balance?target=deepseek",
      baseEnv({ RATE_LIMITER: undefined })
    );

    expect(response.status).toBe(200);
    expect(console.warn).toHaveBeenCalled();
  });

  it("rate limits invalid gateway tokens", async () => {
    const response = await app.request(
      "/v1/balance?target=deepseek",
      { headers: { "X-Gateway-Token": "wrong" } },
      baseEnv({
        RATE_LIMITER: namespace({ allowed: false, retryAfter: 5 })
      })
    );
    const body = (await response.json()) as { error: { code: string } };

    expect(response.status).toBe(429);
    expect(body.error.code).toBe("RATE_LIMITED");
    expect(response.headers.get("retry-after")).toBe("5");
  });

  it("returns 404 without consuming the rate limit for unknown /v1 paths", async () => {
    const fetch = vi.fn(async () => {
      throw new Error("should not be called");
    });
    const limiter = {
      idFromName: () => "id",
      get: () => ({ fetch })
    } as unknown as DurableObjectNamespace;

    const response = await get(
      "/v1/unknown",
      baseEnv({ RATE_LIMITER: limiter })
    );

    expect(response.status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("does not consume the rate limit for HEAD requests", async () => {
    const fetch = vi.fn(async () => {
      throw new Error("should not be called");
    });
    const limiter = {
      idFromName: () => "id",
      get: () => ({ fetch })
    } as unknown as DurableObjectNamespace;

    const response = await app.request(
      "/v1/balance?target=deepseek",
      {
        method: "HEAD",
        headers: { "X-Gateway-Token": TOKEN }
      },
      baseEnv({ RATE_LIMITER: limiter })
    );

    expect(response.status).not.toBe(200);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("unknown routes", () => {
  it("returns a JSON 404", async () => {
    const response = await app.request("/nope", {}, baseEnv());
    const body = (await response.json()) as { error: { code: string } };

    expect(response.status).toBe(404);
    expect(body.error.code).toBe("NOT_FOUND");
  });
});
