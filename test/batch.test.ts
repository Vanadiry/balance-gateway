import { describe, expect, it } from "vitest";
import { collectResults } from "../src/batch";
import type { QueryResult } from "../src/types";

function success(
    instance: string,
    body: string,
    status = 200,
): QueryResult {
    return {
        instance,
        label: instance,
        ok: true,
        response: { status, contentType: "application/json", body },
        fetchedAt: "2026-12-06T00:00:00.000Z",
    };
}

function failure(instance: string, code: "TIMEOUT" | "CONFIG_ERROR"): QueryResult {
    return {
        instance,
        label: instance,
        ok: false,
        error: { code, message: code },
    };
}

describe("collectResults", () => {
    it("puts successful bodies into data by instance id", () => {
        const result = collectResults([
            success("ark", '{"data":{"availableBalance":"1.00"}}'),
            success("glm", '{"data":{"availableBalance":"2.00"}}'),
        ]);

        expect(result.data).toEqual({
            ark: { data: { availableBalance: "1.00" } },
            glm: { data: { availableBalance: "2.00" } },
        });
        expect(result.errors).toEqual({});
    });

    it("forwards upstream non-2xx bodies and records the status", () => {
        const result = collectResults([success("ark", '{"error":"no"}', 401)]);

        expect(result.data).toEqual({ ark: { error: "no" } });
        expect(result.errors).toEqual({
            ark: { code: "UPSTREAM_ERROR", message: "Upstream HTTP 401", status: 401 },
        });
    });

    it("forwards a non-JSON upstream error body as a string", () => {
        const result = collectResults([success("html", "<html>bad</html>", 502)]);

        expect(result.data).toEqual({ html: "<html>bad</html>" });
        expect(result.errors).toEqual({
            html: { code: "UPSTREAM_ERROR", message: "Upstream HTTP 502", status: 502 },
        });
    });

    it("keeps per-instance failures isolated", () => {
        const result = collectResults([
            success("ok", '{"value":1}'),
            failure("slow", "TIMEOUT"),
            failure("broken", "CONFIG_ERROR"),
        ]);

        expect(result.data).toEqual({ ok: { value: 1 } });
        expect(result.errors).toEqual({
            slow: { code: "TIMEOUT", message: "TIMEOUT" },
            broken: { code: "CONFIG_ERROR", message: "CONFIG_ERROR" },
        });
    });

    it("keeps non-JSON success bodies as strings", () => {
        const result = collectResults([success("html", "<html></html>")]);

        expect(result.data).toEqual({ html: "<html></html>" });
    });
});
