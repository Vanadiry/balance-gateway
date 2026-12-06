import { describe, expect, it } from "vitest";
import { envelope } from "../src/envelope";
import type { RawResponse } from "../src/types";

function response(body: string, status = 200): RawResponse {
    return { status, contentType: "application/json", body };
}

describe("envelope", () => {
    it("wraps a JSON object under the instance id", () => {
        expect(
            envelope("ark-main", response('{"data":{"availableBalance":"1.00"}}')),
        ).toEqual({
            "ark-main": {
                data: { availableBalance: "1.00" },
            },
        });
    });

    it("wraps an array under the instance id", () => {
        expect(envelope("list", response("[1,2]"))).toEqual({ list: [1, 2] });
    });

    it("keeps non-JSON bodies as strings", () => {
        expect(envelope("html", response("<html></html>"))).toEqual({
            html: "<html></html>",
        });
    });
});
