import { GatewayError } from "./errors";
import type { GatewayEnv } from "./types";

export interface AccessGrant {
    name: string;
    allow: string[] | "*";
}

interface TokenGrant extends AccessGrant {
    token: string;
}

// 常量时间比较，避免时序侧信道
export function safeEqual(a: string, b: string): boolean {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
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

function parseAccessTokens(raw: string): TokenGrant[] {
    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch {
        throw new GatewayError("CONFIG_ERROR", "ACCESS_TOKENS is not valid JSON", 503);
    }
    if (!Array.isArray(parsed)) {
        throw new GatewayError("CONFIG_ERROR", "ACCESS_TOKENS is not an array", 503);
    }

    return parsed.map((entry, index) => {
        if (typeof entry !== "object" || entry === null) {
            throw new GatewayError("CONFIG_ERROR", `ACCESS_TOKENS[${index}] is invalid`, 503);
        }
        const item = entry as Record<string, unknown>;
        if (typeof item.token !== "string" || item.token.length === 0) {
            throw new GatewayError("CONFIG_ERROR", `ACCESS_TOKENS[${index}].token is missing`, 503);
        }

        const allow = item.allow;
        return {
            token: item.token,
            name: typeof item.name === "string" ? item.name : `token-${index}`,
            allow:
                Array.isArray(allow) && allow.length > 0
                    ? allow.filter((value): value is string => typeof value === "string")
                    : "*",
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

    const single = env.GATEWAY_TOKEN;
    if (typeof single !== "string" || single.length === 0) {
        throw new GatewayError("CONFIG_ERROR", "GATEWAY_TOKEN is not configured", 503);
    }
    if (!safeEqual(token, single)) {
        throw new GatewayError("UNAUTHORIZED", "Invalid gateway token", 401);
    }
    return { name: "default", allow: "*" };
}
