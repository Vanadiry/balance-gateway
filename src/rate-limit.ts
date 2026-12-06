import type { GatewayEnv, RateLimitConfig } from "./types";

export interface RateLimitResult {
    allowed: boolean;
    retryAfter: number;
}

export interface WindowResult extends RateLimitResult {
    hits: number[];
    remaining: number;
}

let missingBindingWarned = false;
let failureWarned = false;

function warnMissingBinding(): void {
    if (missingBindingWarned) return;
    missingBindingWarned = true;
    console.warn("RATE_LIMITER binding is missing; rate limiting is disabled");
}

function warnFailure(reason: unknown): void {
    if (failureWarned) return;
    failureWarned = true;
    const detail = reason instanceof Error ? reason.message : String(reason);
    console.warn(`rate limiter unavailable; allowing requests: ${detail}`);
}

// 滚动窗口，保留窗口内的命中时间
export function checkWindow(
    hits: number[],
    now: number,
    limit: number,
    windowMs: number,
): WindowResult {
    const recent = hits.filter((time) => now - time < windowMs);

    if (recent.length >= limit) {
        const oldest = recent[0];
        const retryAfter =
            oldest === undefined
                ? 1
                : Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
        return { allowed: false, retryAfter, hits: recent, remaining: 0 };
    }

    recent.push(now);
    return {
        allowed: true,
        retryAfter: 0,
        hits: recent,
        remaining: Math.max(0, limit - recent.length),
    };
}

export async function allowRequest(
    env: GatewayEnv,
    key: string,
    config: RateLimitConfig,
): Promise<RateLimitResult> {
    if (!config.enabled) return { allowed: true, retryAfter: 0 };

    const namespace = env.RATE_LIMITER;
    if (!namespace) {
        warnMissingBinding();
        return { allowed: true, retryAfter: 0 };
    }

    try {
        const stub = namespace.get(namespace.idFromName(key));
        const url = new URL("https://rate-limit.internal/check");
        url.searchParams.set("limit", String(config.limit));
        url.searchParams.set("window", String(config.windowSeconds));

        const response = await stub.fetch(new Request(url.toString()));
        if (!response.ok) {
            warnFailure(`durable object returned HTTP ${response.status}`);
            return { allowed: true, retryAfter: 0 };
        }

        const data = (await response.json()) as {
            allowed?: boolean;
            retryAfter?: number;
        };
        return {
            allowed: data.allowed === true,
            retryAfter: typeof data.retryAfter === "number" ? data.retryAfter : 0,
        };
    } catch (error) {
        warnFailure(error);
        return { allowed: true, retryAfter: 0 };
    }
}

export class RateLimiter implements DurableObject {
    private hits: number[] = [];

    constructor(private readonly state: DurableObjectState) {
        state.blockConcurrencyWhile(async () => {
            this.hits = (await state.storage.get<number[]>("hits")) ?? [];
        });
    }

    async fetch(request: Request): Promise<Response> {
        const url = new URL(request.url);
        const limit = Number(url.searchParams.get("limit"));
        const windowSeconds = Number(url.searchParams.get("window"));

        if (
            !Number.isInteger(limit) ||
            limit < 1 ||
            !Number.isInteger(windowSeconds) ||
            windowSeconds < 1
        ) {
            return json({ allowed: false, retryAfter: 0 }, 400);
        }

        const result = checkWindow(
            this.hits,
            Date.now(),
            limit,
            windowSeconds * 1000,
        );
        this.hits = result.hits;
        await this.state.storage.put("hits", this.hits);

        return json({
            allowed: result.allowed,
            retryAfter: result.retryAfter,
            remaining: result.remaining,
        });
    }
}

function json(value: unknown, status = 200): Response {
    return new Response(JSON.stringify(value), {
        status,
        headers: { "content-type": "application/json" },
    });
}
