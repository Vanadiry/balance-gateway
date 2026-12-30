import { describe, expect, it } from "vitest";
import { authorize } from "../src/gateway-auth";
import type { GatewayEnv } from "../src/types";

const env: GatewayEnv = { GATEWAY_TOKEN: "gateway-token" };

describe("authorize", () => {
  it("prefers X-Gateway-Token over Authorization", () => {
    const headers = new Headers({
      "X-Gateway-Token": "gateway-token",
      Authorization: "Bearer wrong"
    });

    expect(authorize(env, headers)).toEqual({ name: "default", allow: "*" });
  });

  it("does not fall back to Bearer when X-Gateway-Token is wrong", () => {
    const headers = new Headers({
      "X-Gateway-Token": "wrong",
      Authorization: "Bearer gateway-token"
    });

    expect(() => authorize(env, headers)).toThrowError(/Invalid gateway token/);
  });

  it("accepts Bearer when X-Gateway-Token is absent", () => {
    const headers = new Headers({
      Authorization: "Bearer gateway-token"
    });

    expect(authorize(env, headers)).toEqual({ name: "default", allow: "*" });
  });

  it("rejects a missing token", () => {
    expect(() => authorize(env, new Headers())).toThrowError(
      /Missing gateway token/
    );
  });

  it("trims whitespace around the configured token", () => {
    const padded: GatewayEnv = { GATEWAY_TOKEN: "  gateway-token\n" };

    expect(
      authorize(padded, new Headers({ "X-Gateway-Token": "gateway-token" }))
    ).toEqual({ name: "default", allow: "*" });
  });

  it("treats a whitespace-only configured token as missing", () => {
    expect(() =>
      authorize(
        { GATEWAY_TOKEN: "   " },
        new Headers({ "X-Gateway-Token": "x" })
      )
    ).toThrowError(/not configured/);
  });
});

function withAllow(allow: unknown): GatewayEnv {
  return {
    ACCESS_TOKENS: JSON.stringify([{ name: "client", token: "t", allow }])
  };
}

function tokenHeaders(): Headers {
  return new Headers({ "X-Gateway-Token": "t" });
}

describe("ACCESS_TOKENS allow", () => {
  it("keeps an explicit instance list", () => {
    expect(authorize(withAllow(["ark", "ali"]), tokenHeaders())).toEqual({
      name: "client",
      allow: ["ark", "ali"]
    });
  });

  it("treats a star string as everything", () => {
    expect(authorize(withAllow("*"), tokenHeaders())).toEqual({
      name: "client",
      allow: "*"
    });
  });

  it("treats a star inside the list as everything", () => {
    expect(authorize(withAllow(["*"]), tokenHeaders())).toEqual({
      name: "client",
      allow: "*"
    });
  });

  it("defaults to everything when allow is omitted", () => {
    const env: GatewayEnv = {
      ACCESS_TOKENS: JSON.stringify([{ name: "client", token: "t" }])
    };

    expect(authorize(env, tokenHeaders())).toEqual({
      name: "client",
      allow: "*"
    });
  });

  it("rejects an empty allow list instead of allowing everything", () => {
    expect(() => authorize(withAllow([]), tokenHeaders())).toThrowError(
      /allow must not be empty/
    );
  });

  it("rejects non-string and unknown entries", () => {
    expect(() => authorize(withAllow([1]), tokenHeaders())).toThrowError(
      /must contain strings/
    );
    expect(() => authorize(withAllow(["Ark"]), tokenHeaders())).toThrowError(
      /invalid id/
    );
    expect(() => authorize(withAllow("ark"), tokenHeaders())).toThrowError(
      /not an array/
    );
  });

  it("validates mixed wildcard entries", () => {
    expect(() => authorize(withAllow(["*", 123]), tokenHeaders())).toThrowError(
      /must contain strings/
    );
    expect(() =>
      authorize(withAllow(["*", "ark"]), tokenHeaders())
    ).toThrowError(/must use "\*" alone/);
  });

  it("requires unique non-empty names", () => {
    const missing = {
      ACCESS_TOKENS: JSON.stringify([{ token: "t" }])
    };
    expect(() => authorize(missing, tokenHeaders())).toThrowError(
      /name is missing/
    );

    const duplicate = {
      ACCESS_TOKENS: JSON.stringify([
        { name: "client", token: "t" },
        { name: "client", token: "u" }
      ])
    };
    expect(() => authorize(duplicate, tokenHeaders())).toThrowError(
      /name is duplicated/
    );
  });

  it("trims whitespace around token entries", () => {
    const env: GatewayEnv = {
      ACCESS_TOKENS: JSON.stringify([{ name: "client", token: "  t \n" }])
    };

    expect(authorize(env, tokenHeaders())).toEqual({
      name: "client",
      allow: "*"
    });
  });

  it("rejects a whitespace-only token entry", () => {
    const env: GatewayEnv = {
      ACCESS_TOKENS: JSON.stringify([{ name: "client", token: "   " }])
    };

    expect(() => authorize(env, tokenHeaders())).toThrowError(
      /token is missing/
    );
  });
});
