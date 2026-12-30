import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RateLimiter, allowRequest, checkWindow } from "../src/rate-limit";
import type { GatewayEnv, RateLimitConfig } from "../src/types";

const config: RateLimitConfig = { enabled: true, limit: 2, windowSeconds: 60 };

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

afterEach(() => {
  warn.mockRestore();
  vi.resetModules();
});

function fakeNamespace(
  handler: (request: Request) => Promise<Response>
): DurableObjectNamespace {
  return {
    idFromName: (name: string) => name,
    get: () => ({ fetch: handler })
  } as unknown as DurableObjectNamespace;
}

describe("checkWindow", () => {
  it("allows requests under the limit", () => {
    expect(checkWindow([], 1000, 2, 60000)).toEqual({
      allowed: true,
      retryAfter: 0,
      hits: [1000],
      remaining: 1
    });

    expect(checkWindow([1000], 2000, 2, 60000)).toEqual({
      allowed: true,
      retryAfter: 0,
      hits: [1000, 2000],
      remaining: 0
    });
  });

  it("blocks requests at the limit", () => {
    const result = checkWindow([1000, 2000], 3000, 2, 60000);

    expect(result.allowed).toBe(false);
    expect(result.retryAfter).toBe(58);
    expect(result.hits).toEqual([1000, 2000]);
  });

  it("prunes hits outside the window", () => {
    const result = checkWindow([1000, 2000], 61000, 2, 60000);

    expect(result.allowed).toBe(true);
    expect(result.hits).toEqual([2000, 61000]);
  });
});

describe("allowRequest", () => {
  it("allows when rate limiting is disabled", async () => {
    const namespace = fakeNamespace(async () => {
      throw new Error("should not be called");
    });

    expect(
      await allowRequest({ RATE_LIMITER: namespace }, "client-a", {
        ...config,
        enabled: false
      })
    ).toEqual({ allowed: true, retryAfter: 0 });
  });

  it("allows when no namespace is bound", async () => {
    expect(await allowRequest({}, "client-a", config)).toEqual({
      allowed: true,
      retryAfter: 0
    });
  });

  it("passes limit and window to the durable object", async () => {
    const capture: { url?: string } = {};
    const namespace = fakeNamespace(async (request) => {
      capture.url = request.url;
      return new Response(JSON.stringify({ allowed: false, retryAfter: 7 }), {
        headers: { "content-type": "application/json" }
      });
    });

    const result = await allowRequest(
      { RATE_LIMITER: namespace },
      "client-a",
      config
    );

    expect(result).toEqual({ allowed: false, retryAfter: 7 });
    const url = new URL(capture.url ?? "");
    expect(url.searchParams.get("limit")).toBe("2");
    expect(url.searchParams.get("window")).toBe("60");
  });

  it("fails open when the durable object throws", async () => {
    const namespace = fakeNamespace(async () => {
      throw new Error("durable object unavailable");
    });

    expect(
      await allowRequest({ RATE_LIMITER: namespace }, "client-a", config)
    ).toEqual({ allowed: true, retryAfter: 0 });
  });

  it("fails open when the durable object returns an error", async () => {
    const namespace = fakeNamespace(
      async () => new Response("", { status: 500 })
    );

    expect(
      await allowRequest({ RATE_LIMITER: namespace }, "client-a", config)
    ).toEqual({ allowed: true, retryAfter: 0 });
  });
});

describe("allowRequest logging", () => {
  it("warns once when the binding is missing", async () => {
    vi.resetModules();
    const fresh = await import("../src/rate-limit");

    await fresh.allowRequest({}, "client-a", config);
    await fresh.allowRequest({}, "client-a", config);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("RATE_LIMITER");
  });

  it("warns once when the durable object fails", async () => {
    vi.resetModules();
    const fresh = await import("../src/rate-limit");

    const throwing = fakeNamespace(async () => {
      throw new Error("boom");
    });
    await fresh.allowRequest({ RATE_LIMITER: throwing }, "client-a", config);

    const erroring = fakeNamespace(
      async () => new Response("", { status: 500 })
    );
    await fresh.allowRequest({ RATE_LIMITER: erroring }, "client-a", config);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("boom");
  });

  it("does not warn when rate limiting is disabled", async () => {
    vi.resetModules();
    const fresh = await import("../src/rate-limit");

    await fresh.allowRequest({}, "client-a", { ...config, enabled: false });

    expect(warn).not.toHaveBeenCalled();
  });
});

function memoryState(initial?: number[]) {
  let stored = initial;
  let pending: Promise<void> | undefined;
  const state = {
    blockConcurrencyWhile: (callback: () => Promise<void>) => {
      pending = callback();
    },
    storage: {
      get: vi.fn(async () => stored),
      put: vi.fn(async (_key: string, value: number[]) => {
        stored = value;
      })
    }
  };
  return { state, ready: () => pending ?? Promise.resolve() };
}

describe("RateLimiter", () => {
  it("allows requests up to the limit and stores hits", async () => {
    const { state, ready } = memoryState();
    const limiter = new RateLimiter(state as unknown as DurableObjectState);
    await ready();

    const first = await limiter.fetch(
      new Request("https://rate-limit.internal/check?limit=2&window=60")
    );
    const firstBody = (await first.json()) as {
      allowed: boolean;
      remaining: number;
    };
    expect(first.status).toBe(200);
    expect(firstBody).toEqual({ allowed: true, retryAfter: 0, remaining: 1 });

    await limiter.fetch(
      new Request("https://rate-limit.internal/check?limit=2&window=60")
    );
    const third = await limiter.fetch(
      new Request("https://rate-limit.internal/check?limit=2&window=60")
    );
    const thirdBody = (await third.json()) as {
      allowed: boolean;
      retryAfter: number;
    };
    expect(thirdBody.allowed).toBe(false);
    expect(thirdBody.retryAfter).toBeGreaterThan(0);
    expect(state.storage.put).toHaveBeenCalled();
  });

  it("restores hits from storage", async () => {
    const { state, ready } = memoryState([Date.now()]);
    const limiter = new RateLimiter(state as unknown as DurableObjectState);
    await ready();

    const response = await limiter.fetch(
      new Request("https://rate-limit.internal/check?limit=1&window=60")
    );
    const body = (await response.json()) as { allowed: boolean };
    expect(body.allowed).toBe(false);
  });

  it("rejects invalid limit or window values", async () => {
    const { state, ready } = memoryState();
    const limiter = new RateLimiter(state as unknown as DurableObjectState);
    await ready();

    for (const query of [
      "limit=0&window=60",
      "limit=2&window=0",
      "limit=x&window=60"
    ]) {
      const response = await limiter.fetch(
        new Request(`https://rate-limit.internal/check?${query}`)
      );
      expect(response.status).toBe(400);
    }
  });
});
