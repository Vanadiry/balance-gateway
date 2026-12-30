import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.doUnmock("../config.json");
  vi.restoreAllMocks();
  vi.resetModules();
});

describe("invalid bundled config", () => {
  it("returns CONFIG_ERROR and fails health checks", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.resetModules();
    vi.doMock("../config.json", () => ({
      default: {
        instances: [
          {
            id: "Invalid",
            preset: "deepseek",
            secrets: { token: "DEEPSEEK_KEY" }
          }
        ]
      }
    }));

    const { getConfig } = await import("../src/config");
    try {
      getConfig();
      throw new Error("expected getConfig to fail");
    } catch (error) {
      expect(error).toMatchObject({
        code: "CONFIG_ERROR",
        status: 503,
        message: "Invalid config"
      });
    }

    const { default: app } = await import("../src/index");
    const response = await app.request("/healthz", {}, {});
    const body = (await response.json()) as {
      error: { code: string };
    };

    expect(response.status).toBe(503);
    expect(body.error.code).toBe("CONFIG_ERROR");
  });
});
