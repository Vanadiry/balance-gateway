import { Hono, type Context } from "hono";
import { collectResults, collectUnifiedResults } from "./batch";
import { getConfig } from "./config";
import { GatewayError } from "./errors";
import { authorize, type AccessGrant } from "./gateway-auth";
import { normalizeTargets } from "./params";
import { queryInstance } from "./query";
import { allowRequest } from "./rate-limit";
import { resolveTargets } from "./targets";
import type { GatewayEnv } from "./types";

export const VERSION = "2.0.0";

type Variables = { grant: AccessGrant };
type AppContext = Context<{ Bindings: GatewayEnv; Variables: Variables }>;

const app = new Hono<{ Bindings: GatewayEnv; Variables: Variables }>();

app.get("/healthz", (c) => c.json({ ok: true, version: VERSION }));

app.use("/v1/*", async (c, next) => {
  c.header("Cache-Control", "no-store");

  const grant = authorize(c.env, c.req.raw.headers);
  c.set("grant", grant);

  const rate = await allowRequest(c.env, grant.name, getConfig().rateLimit);
  if (!rate.allowed) {
    c.header("Retry-After", String(rate.retryAfter > 0 ? rate.retryAfter : 1));
    return c.json(
      {
        ok: false,
        error: { code: "RATE_LIMITED", message: "Too many requests" }
      },
      429
    );
  }

  await next();
});

async function handleBalance(c: AppContext) {
  const grant = c.get("grant");
  const config = getConfig();

  let raw: unknown;
  if (c.req.method === "GET") {
    raw = c.req.queries("target") ?? [];
  } else {
    const body = (await c.req.json().catch(() => ({}))) as { target?: unknown };
    if (typeof body.target === "string") {
      raw = [body.target];
    } else if (
      Array.isArray(body.target) &&
      body.target.every((value) => typeof value === "string")
    ) {
      raw = body.target;
    } else {
      throw new GatewayError(
        "BAD_REQUEST",
        "target is not a string array",
        400
      );
    }
  }

  const targets = normalizeTargets(raw as string[]);
  if (targets.length === 0) {
    throw new GatewayError("BAD_REQUEST", "target is empty", 400);
  }

  const { instances, errors } = resolveTargets(targets, config, grant, c.env);
  const results = await Promise.all(
    instances.map((instance) => queryInstance(instance, c.env))
  );
  const collected =
    c.req.path === "/v1/balance/raw"
      ? collectResults(results)
      : collectUnifiedResults(results, config);

  return c.json(
    { ...collected.data, _errors: { ...errors, ...collected.errors } },
    200
  );
}

app.on(["GET", "POST"], "/v1/balance", handleBalance);
app.on(["GET", "POST"], "/v1/balance/raw", handleBalance);

app.notFound((c) =>
  c.json({ ok: false, error: { code: "NOT_FOUND", message: "Not found" } }, 404)
);

app.onError((error, c) => {
  if (error instanceof GatewayError) {
    return c.json(
      { ok: false, error: { code: error.code, message: error.message } },
      error.status as 400
    );
  }

  console.error(
    "unhandled error:",
    error instanceof Error ? error.message : String(error)
  );
  return c.json(
    { ok: false, error: { code: "INTERNAL_ERROR", message: "Internal error" } },
    500
  );
});

export { RateLimiter } from "./rate-limit";
export default app;
