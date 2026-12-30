import { describe, expect, it } from "vitest";
import { collectResults, collectUnifiedResults } from "../src/batch";
import { parseConfig } from "../src/config";
import type { QueryResult } from "../src/types";

function success(instance: string, body: string, status = 200): QueryResult {
  return {
    instance,
    ok: true,
    response: { status, body }
  };
}

function failure(
  instance: string,
  code: "TIMEOUT" | "CONFIG_ERROR"
): QueryResult {
  return {
    instance,
    ok: false,
    error: { code, message: code }
  };
}

const config = parseConfig({
  instances: [
    { id: "deepseek", preset: "deepseek", secrets: { token: "KEY" } },
    { id: "opencode-go", preset: "opencode-go", secrets: { token: "KEY" } }
  ]
});

describe("collectResults", () => {
  it("puts successful bodies into data by instance id", () => {
    const result = collectResults([
      success("ark", '{"data":{"availableBalance":"1.00"}}'),
      success("glm", '{"data":{"availableBalance":"2.00"}}')
    ]);

    expect(result.data).toEqual({
      ark: { data: { availableBalance: "1.00" } },
      glm: { data: { availableBalance: "2.00" } }
    });
    expect(result.errors).toEqual({});
  });

  it("forwards upstream non-2xx bodies and records the status", () => {
    const result = collectResults([success("ark", '{"error":"no"}', 401)]);

    expect(result.data).toEqual({ ark: { error: "no" } });
    expect(result.errors).toEqual({
      ark: { code: "UPSTREAM_ERROR", message: "Upstream HTTP 401", status: 401 }
    });
  });

  it("forwards a non-JSON upstream error body as a string", () => {
    const result = collectResults([success("html", "<html>bad</html>", 502)]);

    expect(result.data).toEqual({ html: "<html>bad</html>" });
    expect(result.errors).toEqual({
      html: {
        code: "UPSTREAM_ERROR",
        message: "Upstream HTTP 502",
        status: 502
      }
    });
  });

  it("keeps per-instance failures isolated", () => {
    const result = collectResults([
      success("ok", '{"value":1}'),
      failure("slow", "TIMEOUT"),
      failure("broken", "CONFIG_ERROR")
    ]);

    expect(result.data).toEqual({ ok: { value: 1 } });
    expect(result.errors).toEqual({
      slow: { code: "TIMEOUT", message: "TIMEOUT" },
      broken: { code: "CONFIG_ERROR", message: "CONFIG_ERROR" }
    });
  });

  it("keeps non-JSON success bodies as strings", () => {
    const result = collectResults([success("html", "<html></html>")]);

    expect(result.data).toEqual({ html: "<html></html>" });
  });
});

describe("collectUnifiedResults", () => {
  it("parses successful responses into unified balances", () => {
    const result = collectUnifiedResults(
      [
        success(
          "deepseek",
          JSON.stringify({
            balance_infos: [{ currency: "CNY", total_balance: "6.22" }]
          })
        ),
        success(
          "opencode-go",
          JSON.stringify({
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
          })
        )
      ],
      config
    );

    expect(result.data).toEqual({
      deepseek: { kind: "money", balance: 6.22 },
      "opencode-go": {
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
      }
    });
    expect(result.errors).toEqual({});
  });

  it("records non-2xx responses without data", () => {
    const result = collectUnifiedResults(
      [success("deepseek", '{"error":"no"}', 401)],
      config
    );

    expect(result.data).toEqual({});
    expect(result.errors).toEqual({
      deepseek: {
        code: "UPSTREAM_ERROR",
        message: "Upstream HTTP 401",
        status: 401
      }
    });
  });

  it("records parse failures as PARSE_ERROR", () => {
    const result = collectUnifiedResults(
      [success("deepseek", '{"unexpected":true}')],
      config
    );

    expect(result.data).toEqual({});
    expect(result.errors.deepseek).toMatchObject({ code: "PARSE_ERROR" });
  });

  it("keeps execution failures isolated", () => {
    const result = collectUnifiedResults(
      [
        success(
          "deepseek",
          JSON.stringify({ balance_infos: [{ total_balance: "1.00" }] })
        ),
        failure("slow", "TIMEOUT")
      ],
      config
    );

    expect(result.data).toEqual({
      deepseek: { kind: "money", balance: 1 }
    });
    expect(result.errors).toEqual({
      slow: { code: "TIMEOUT", message: "TIMEOUT" }
    });
  });
});
