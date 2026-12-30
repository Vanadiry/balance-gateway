import { GatewayError } from "./errors";
import { ID_PATTERN } from "./ids";
import type { GatewayEnv } from "./types";

export interface AccessGrant {
  name: string;
  allow: string[] | "*";
}

interface TokenGrant extends AccessGrant {
  token: string;
}

// 不按长度提前返回，减少长度差异造成的时序信号
export function safeEqual(a: string, b: string): boolean {
  const max = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < max; i += 1) {
    diff |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0);
  }
  return diff === 0;
}

function readToken(headers: Headers): string | undefined {
  const direct = headers.get("x-gateway-token");
  if (direct) return direct.trim();

  const authorization = headers.get("authorization");
  if (!authorization) return undefined;

  const match = /^Bearer\s+(.+)$/i.exec(authorization.trim());
  return match?.[1]?.trim();
}

// 未写 allow 时默认放行全部；写了就必须是 "*" 或非空的实例 ID 数组
function parseAllow(value: unknown, index: number): string[] | "*" {
  if (value === undefined) return "*";
  if (value === "*") return "*";

  if (!Array.isArray(value)) {
    throw new GatewayError(
      "CONFIG_ERROR",
      `ACCESS_TOKENS[${index}].allow is not an array`,
      503
    );
  }
  if (value.length === 0) {
    throw new GatewayError(
      "CONFIG_ERROR",
      `ACCESS_TOKENS[${index}].allow must not be empty`,
      503
    );
  }

  const ids: string[] = [];
  let hasWildcard = false;
  for (const item of value) {
    if (typeof item !== "string") {
      throw new GatewayError(
        "CONFIG_ERROR",
        `ACCESS_TOKENS[${index}].allow must contain strings`,
        503
      );
    }
    if (item === "*") {
      hasWildcard = true;
      continue;
    }
    if (!ID_PATTERN.test(item)) {
      throw new GatewayError(
        "CONFIG_ERROR",
        `ACCESS_TOKENS[${index}].allow contains an invalid id`,
        503
      );
    }
    ids.push(item);
  }

  if (hasWildcard) {
    if (ids.length > 0) {
      throw new GatewayError(
        "CONFIG_ERROR",
        `ACCESS_TOKENS[${index}].allow must use "*" alone for all instances`,
        503
      );
    }
    return "*";
  }
  return ids;
}

function parseAccessTokens(raw: string): TokenGrant[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new GatewayError(
      "CONFIG_ERROR",
      "ACCESS_TOKENS is not valid JSON",
      503
    );
  }
  if (!Array.isArray(parsed)) {
    throw new GatewayError(
      "CONFIG_ERROR",
      "ACCESS_TOKENS is not an array",
      503
    );
  }

  const names = new Set<string>();
  return parsed.map((entry, index) => {
    if (typeof entry !== "object" || entry === null) {
      throw new GatewayError(
        "CONFIG_ERROR",
        `ACCESS_TOKENS[${index}] is invalid`,
        503
      );
    }
    const item = entry as Record<string, unknown>;
    const token = typeof item.token === "string" ? item.token.trim() : "";
    if (token.length === 0) {
      throw new GatewayError(
        "CONFIG_ERROR",
        `ACCESS_TOKENS[${index}].token is missing`,
        503
      );
    }
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (name.length === 0) {
      throw new GatewayError(
        "CONFIG_ERROR",
        `ACCESS_TOKENS[${index}].name is missing`,
        503
      );
    }
    if (names.has(name)) {
      throw new GatewayError(
        "CONFIG_ERROR",
        `ACCESS_TOKENS[${index}].name is duplicated`,
        503
      );
    }
    names.add(name);

    return {
      token,
      name,
      allow: parseAllow(item.allow, index)
    };
  });
}

// 校验客户端令牌
// 优先使用 ACCESS_TOKENS，支持按实例授权，否则回落到 GATEWAY_TOKEN
// 未配置任何令牌时直接拒绝
export function authorize(env: GatewayEnv, headers: Headers): AccessGrant {
  const token = readToken(headers);
  if (!token) {
    throw new GatewayError("UNAUTHORIZED", "Missing gateway token", 401);
  }

  const multi = env.ACCESS_TOKENS;
  if (typeof multi === "string" && multi.trim().length > 0) {
    for (const grant of parseAccessTokens(multi)) {
      if (safeEqual(token, grant.token)) {
        return { name: grant.name, allow: grant.allow };
      }
    }
    throw new GatewayError("UNAUTHORIZED", "Invalid gateway token", 401);
  }

  const single =
    typeof env.GATEWAY_TOKEN === "string" ? env.GATEWAY_TOKEN.trim() : "";
  if (single.length === 0) {
    throw new GatewayError(
      "CONFIG_ERROR",
      "GATEWAY_TOKEN is not configured",
      503
    );
  }
  if (!safeEqual(token, single)) {
    throw new GatewayError("UNAUTHORIZED", "Invalid gateway token", 401);
  }
  return { name: "default", allow: "*" };
}
