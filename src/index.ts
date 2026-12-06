import { Hono } from "hono";
import { authorize, type AccessGrant } from "./gateway-auth";
import { collectResults } from "./batch";
import { findInstance, getConfig, listInstances } from "./config";
import { envelope } from "./envelope";
import { GatewayError } from "./errors";
import { queryInstance } from "./query";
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

app.get("/healthz", (c) => c.json({ ok: true, version: VERSION }));

app.use("/v1/*", async (c, next) => {
    c.set("grant", authorize(c.env, c.req.raw.headers));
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

app.post("/v1/balance", async (c) => {
    const grant = c.get("grant");
    const config = getConfig();
    const body = (await c.req.json().catch(() => ({}))) as {
        targets?: unknown;
        refresh?: unknown;
    };
    const targets = Array.isArray(body.targets)
        ? body.targets.filter((value): value is string => typeof value === "string")
        : undefined;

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
        instances.map((instance) =>
            queryInstance(instance, {
                refresh: body.refresh === true,
                env: c.env,
            }),
        ),
    );

    const { data, errors } = collectResults(results);
    return c.json({ ok: true, requestId: crypto.randomUUID(), data, errors });
});

app.post("/v1/balance/one", async (c) => {
    const grant = c.get("grant");
    const config = getConfig();
    const body = (await c.req.json().catch(() => ({}))) as { target?: unknown };
    const target =
        c.req.query("target") ?? (typeof body.target === "string" ? body.target : undefined);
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

    const result = await queryInstance(instance, {
        refresh: c.req.query("refresh") === "1",
        env: c.env,
    });
    if (!result.ok) {
        throw new GatewayError(result.error.code, result.error.message, 502);
    }

    const status =
        result.response.status === 204 || result.response.status === 304
            ? 200
            : result.response.status;

    return c.json(envelope(result.instance, result.response), status as 200);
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

export default app;
