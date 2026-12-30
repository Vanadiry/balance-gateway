import { describe, expect, it } from "vitest";
import { getPreset, listPresets } from "../src/presets/index";
import { opencodeGo } from "../src/presets/opencode-go";

function usage(percent: {
  rolling: number;
  weekly: number;
  monthly: number;
}): string {
  return JSON.stringify({
    usage: {
      rolling: {
        status: "ok",
        percent: percent.rolling,
        resetsAt: "2026-12-29T19:07:54.000Z"
      },
      weekly: {
        status: "ok",
        percent: percent.weekly,
        resetsAt: "2027-01-04T00:00:00.000Z"
      },
      monthly: {
        status: "ok",
        percent: percent.monthly,
        resetsAt: "2027-01-29T09:02:35.000Z"
      }
    }
  });
}

describe("preset registry", () => {
  it("lists all built-in presets", () => {
    expect([...listPresets()].sort()).toEqual(
      ["ali", "ark", "deepseek", "glm", "opencode-go"].sort()
    );
    expect(getPreset("opencode-go")).toBe(opencodeGo);
    expect(getPreset("missing")).toBeUndefined();
  });
});

describe("opencode-go preset", () => {
  it("builds a bearer request to the usage endpoint", async () => {
    const request = await opencodeGo.build({
      secrets: { token: "oc-key" },
      now: new Date()
    });

    expect(request.method).toBe("GET");
    expect(request.url.toString()).toBe(
      "https://opencode.ai/inference/go/v1/usage"
    );
    expect(request.headers).toEqual({ Authorization: "Bearer oc-key" });
  });

  it("converts used percent into remaining ratios", () => {
    const parsed = opencodeGo.parse(
      usage({ rolling: 30, weekly: 100, monthly: 50 })
    );

    expect(parsed).toEqual({
      kind: "quota",
      balance: 0.5,
      detail: {
        rolling: {
          balance: 0.7,
          resetsAt: "2026-12-29T19:07:54.000Z"
        },
        weekly: {
          balance: 0,
          resetsAt: "2027-01-04T00:00:00.000Z"
        },
        monthly: {
          balance: 0.5,
          resetsAt: "2027-01-29T09:02:35.000Z"
        }
      }
    });
  });

  it("uses the monthly window for the top-level balance", () => {
    const parsed = opencodeGo.parse(
      usage({ rolling: 0, weekly: 1, monthly: 2 })
    );

    expect(parsed).toMatchObject({ kind: "quota", balance: 0.98 });
  });

  it("treats rate-limited windows without percent as exhausted", () => {
    const body = JSON.stringify({
      usage: {
        rolling: {
          status: "rate-limited",
          resetsAt: "2026-12-29T19:07:54.000Z"
        },
        weekly: {
          status: "ok",
          percent: 0,
          resetsAt: "2027-01-04T00:00:00.000Z"
        },
        monthly: {
          status: "ok",
          percent: 0,
          resetsAt: "2027-01-29T09:02:35.000Z"
        }
      }
    });

    expect(opencodeGo.parse(body)).toMatchObject({
      kind: "quota",
      balance: 1,
      detail: { rolling: { balance: 0 } }
    });
  });

  it("rejects invalid reset times", () => {
    const body = JSON.stringify({
      usage: {
        rolling: { status: "ok", percent: 0, resetsAt: "not-a-date" },
        weekly: {
          status: "ok",
          percent: 0,
          resetsAt: "2027-01-04T00:00:00.000Z"
        },
        monthly: {
          status: "ok",
          percent: 0,
          resetsAt: "2027-01-29T09:02:35.000Z"
        }
      }
    });

    try {
      opencodeGo.parse(body);
      throw new Error("expected parse to fail");
    } catch (error) {
      expect(error).toMatchObject({ code: "PARSE_ERROR" });
    }
  });

  it("rejects unexpected response shapes with PARSE_ERROR", () => {
    for (const body of [
      "not json",
      "{}",
      JSON.stringify({ usage: { rolling: { percent: 0 } } }),
      JSON.stringify({
        usage: {
          rolling: { percent: "x", resetsAt: "2026-01-01T00:00:00Z" },
          weekly: { percent: 0, resetsAt: "2026-01-01T00:00:00Z" },
          monthly: { percent: 0, resetsAt: "2026-01-01T00:00:00Z" }
        }
      })
    ]) {
      try {
        opencodeGo.parse(body);
        throw new Error("expected parse to fail");
      } catch (error) {
        expect(error).toMatchObject({ code: "PARSE_ERROR" });
      }
    }
  });
});
