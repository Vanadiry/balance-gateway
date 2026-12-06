import { Hono } from "hono";
import { collectResults } from "./batch";
import { findInstance, getConfig, listInstances } from "./config";
import { envelope } from "./envelope";
import { GatewayError } from "./errors";
import { authorize, type AccessGrant } from "./gateway-auth";
import { normalizeTargets } from "./params";
import { queryInstance } from "./query";
import { allowRequest } from "./rate-limit";
import { redactBody } from "./redact";
import type { GatewayEnv, InstanceConfig } from "./types";

const VERSION = "0.1.0";

type Variables = { grant: AccessGrant };

const app = new Hono<{ Bindings: GatewayEnv; Variables: Variables }>();

function endpointHint(instance: InstanceConfig): string {
    try {
        return new URL(instance.endpoint).host;
    } catch {
        return "unset";
    }
}

function visible(instance: InstanceConfig, grant: AccessGrant): boolean {
    return grant.allow === "*" || grant.allow.includes(instance.id);
}

async function readBody(c: {
    req: { method: string; json: () => Promise<unknown> };
}): Promise<Record<string, unknown>> {
    if (c.req.method === "GET") return {};
    return (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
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

app.get("/v1/instances", (c) => {
    const grant = c.get("grant");
    const config = getConfig();
    const data = listInstances(config)
        .filter((instance) => visible(instance, grant))
        .map((instance) => ({
            id: instance.id,
            label: instance.label ?? instance.id,
            enabled: instance.enabled,
            endpoint: endpointHint(instance),
        }));
    return c.json({ ok: true, data });
});

app.on(["GET", "POST"], "/v1/balance", async (c) => {
    const grant = c.get("grant");
    const config = getConfig();
    const body = await readBody(c);
    const rawTargets = c.req.query("targets") ?? body.targets;

    const targets = normalizeTargets(rawTargets);
    const instances =
        targets && targets.length > 0
            ? targets.map((id) => findInstance(id, config))
            : listInstances(config);

    const forbidden = instances.find((instance) => !visible(instance, grant));
    if (forbidden) {
        throw new GatewayError(
            "FORBIDDEN",
            `Token cannot access instance: ${forbidden.id}`,
            403,
        );
    }

    const results = await Promise.all(
        instances.map((instance) => queryInstance(instance, c.env)),
    );

    const { data, errors } = collectResults(results);
    return c.json({ ok: true, requestId: crypto.randomUUID(), data, errors });
});

app.on(["GET", "POST"], "/v1/balance/one", async (c) => {
    const grant = c.get("grant");
    const config = getConfig();
    const body = await readBody(c);
    const target =
        c.req.query("target") ??
        (typeof body.target === "string" ? body.target : undefined);

    if (!target) {
        throw new GatewayError("BAD_REQUEST", "Missing target", 400);
    }

    const instance = findInstance(target, config);
    if (!visible(instance, grant)) {
        throw new GatewayError(
            "FORBIDDEN",
            `Token cannot access instance: ${instance.id}`,
            403,
        );
    }

    const result = await queryInstance(instance, c.env);
    if (!result.ok) {
        throw new GatewayError(result.error.code, result.error.message, 502);
    }

    const status =
        result.response.status === 204 || result.response.status === 304
            ? 200
            : result.response.status;

    const response =
        result.response.status >= 200 && result.response.status < 300
            ? result.response
            : { ...result.response, body: redactBody(result.response.body, c.env) };

    return c.json(envelope(result.instance, response), status as 200);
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
        redactBody(error instanceof Error ? error.message : String(error), c.env),
    );
    return c.json(
        { ok: false, error: { code: "INTERNAL_ERROR", message: "Internal error" } },
        500,
    );
});

export { RateLimiter } from "./rate-limit";
export default app;
