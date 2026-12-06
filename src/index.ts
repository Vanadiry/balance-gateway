import { Hono } from "hono";
import { collectResults, type BatchError } from "./batch";
import { findInstance, getConfig } from "./config";
import { GatewayError } from "./errors";
import { authorize, type AccessGrant } from "./gateway-auth";
import { normalizeTargets } from "./params";
import { queryInstance } from "./query";
import { allowRequest } from "./rate-limit";
import type { GatewayConfig, GatewayEnv, InstanceConfig } from "./types";

const VERSION = "0.1.0";

type Variables = { grant: AccessGrant };

const app = new Hono<{ Bindings: GatewayEnv; Variables: Variables }>();

function visible(instance: InstanceConfig, grant: AccessGrant): boolean {
    return grant.allow === "*" || grant.allow.includes(instance.id);
}

function resolveTargets(
    ids: string[],
    config: GatewayConfig,
    grant: AccessGrant,
): { instances: InstanceConfig[]; errors: Record<string, BatchError> } {
    const instances: InstanceConfig[] = [];
    const errors: Record<string, BatchError> = {};

    for (const id of ids) {
        try {
            const instance = findInstance(id, config);
            if (!visible(instance, grant)) {
                errors[id] = {
                    code: "FORBIDDEN",
                    message: `Token cannot access instance: ${id}`,
                };
                continue;
            }
            instances.push(instance);
        } catch (error) {
            if (error instanceof GatewayError) {
                errors[id] = { code: error.code, message: error.message };
            } else {
                errors[id] = { code: "INTERNAL_ERROR", message: String(error) };
            }
        }
    }

    return { instances, errors };
}

app.get("/healthz", (c) => c.json({ ok: true, version: VERSION }));

app.use("/v1/*", async (c, next) => {
    c.header("Cache-Control", "no-store");

    const grant = authorize(c.env, c.req.raw.headers);
    c.set("grant", grant);

    const rate = await allowRequest(c.env, grant.name, getConfig().rateLimit);
    if (!rate.allowed) {
        c.header("Retry-After", String(rate.retryAfter > 0 ? rate.retryAfter : 1));
        return c.json(
            { ok: false, error: { code: "RATE_LIMITED", message: "Too many requests" } },
            429,
        );
    }

    await next();
});

app.on(["GET", "POST"], "/v1/balance", async (c) => {
    const grant = c.get("grant");
    const config = getConfig();

    let raw: unknown;
    if (c.req.method === "GET") {
        raw = c.req.queries("target") ?? [];
    } else {
        const body = (await c.req.json().catch(() => ({}))) as { target?: unknown };
        raw = body.target;
        if (!Array.isArray(raw) || raw.some((value) => typeof value !== "string")) {
            throw new GatewayError("BAD_REQUEST", "target is not a string array", 400);
        }
    }

    const targets = normalizeTargets(raw as string[]);
    if (targets.length === 0) {
        throw new GatewayError("BAD_REQUEST", "target is empty", 400);
    }

    const { instances, errors } = resolveTargets(targets, config, grant);
    const results = await Promise.all(
        instances.map((instance) => queryInstance(instance, c.env)),
    );
    const collected = collectResults(results);

    return c.json(
        { ...collected.data, _errors: { ...errors, ...collected.errors } },
        200,
    );
});

app.notFound((c) =>
    c.json({ ok: false, error: { code: "NOT_FOUND", message: "Not found" } }, 404),
);

app.onError((error, c) => {
    if (error instanceof GatewayError) {
        return c.json(
            { ok: false, error: { code: error.code, message: error.message } },
            error.status as 400,
        );
    }

    console.error(
        "unhandled error:",
        error instanceof Error ? error.message : String(error),
    );
    return c.json(
        { ok: false, error: { code: "INTERNAL_ERROR", message: "Internal error" } },
        500,
    );
});

export { RateLimiter } from "./rate-limit";
export default app;
