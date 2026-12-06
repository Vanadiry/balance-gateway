import { describe, expect, it } from "vitest";
import { authorize } from "../src/gateway-auth";
import type { GatewayEnv } from "../src/types";

const env: GatewayEnv = { GATEWAY_TOKEN: "gateway-token" };

describe("authorize", () => {
    it("prefers X-Gateway-Token over Authorization", () => {
        const headers = new Headers({
            "X-Gateway-Token": "gateway-token",
            Authorization: "Bearer wrong",
        });

        expect(authorize(env, headers)).toEqual({ name: "default", allow: "*" });
    });

    it("does not fall back to Bearer when X-Gateway-Token is wrong", () => {
        const headers = new Headers({
            "X-Gateway-Token": "wrong",
            Authorization: "Bearer gateway-token",
        });

        expect(() => authorize(env, headers)).toThrowError(/Invalid gateway token/);
    });

    it("accepts Bearer when X-Gateway-Token is absent", () => {
        const headers = new Headers({
            Authorization: "Bearer gateway-token",
        });

        expect(authorize(env, headers)).toEqual({ name: "default", allow: "*" });
    });

    it("rejects a missing token", () => {
        expect(() => authorize(env, new Headers())).toThrowError(
            /Missing gateway token/,
        );
    });
});
