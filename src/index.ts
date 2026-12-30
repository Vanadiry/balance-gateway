import { Hono, type Context } from "hono";
import { collectResults, collectUnifiedResults } from "./batch";
import { getConfig } from "./config";
import { GatewayError } from "./errors";
import { authorize, type AccessGrant } from "./gateway-auth";
import { normalizeTargets } from "./params";
import { queryInstance } from "./query";
import { allowRequest, type RateLimitResult } from "./rate-limit";
import { resolveTargets } from "./targets";
import type { GatewayEnv } from "./types";

export const VERSION = "2.0.0";

const MAX_REQUEST_BYTES = 16 * 1024;
const BALANCE_PATHS = new Set(["/v1/balance", "/v1/balance/raw"]);

type Variables = { grant: AccessGrant };
type AppContext = Context<{ Bindings: GatewayEnv; Variables: Variables }>;

const app = new Hono<{ Bindings: GatewayEnv; Variables: Variables }>();

app.get("/healthz", (c) => {
  getConfig();
  return c.json({ ok: true, version: VERSION });
});

function rateLimited(c: AppContext, result: RateLimitResult): Response {
  c.header(
    "Retry-After",
    String(result.retryAfter > 0 ? result.retryAfter : 1)
  );
  return c.json(
    {
      ok: false,
      error: { code: "RATE_LIMITED", message: "Too many requests" }
    },
    429
  );
}

app.use("/v1/*", async (c, next) => {
  c.header("Cache-Control", "no-store");

  const path = c.req.path;
  const method = c.req.method;
  if (!BALANCE_PATHS.has(path) || (method !== "GET" && method !== "POST")) {
    await next();
    return;
  }

  const config = getConfig();

  let grant: AccessGrant;
  try {
    grant = authorize(c.env, c.req.raw.headers);
  } catch (error) {
    const ip = c.req.header("cf-connecting-ip")?.trim() || "unknown";
    const rate = await allowRequest(
      c.env,
      `auth-failure:${ip}`,
      config.rateLimit
    );
    if (!rate.allowed) {
      return rateLimited(c, rate);
    }
    throw error;
  }

  c.set("grant", grant);

  const rate = await allowRequest(
    c.env,
    `token:${grant.name}`,
    config.rateLimit
  );
  if (!rate.allowed) {
    return rateLimited(c, rate);
  }

  await next();
});

async function readJsonObject(c: AppContext): Promise<Record<string, unknown>> {
  const contentType = c.req.header("content-type")?.toLowerCase() ?? "";
  if (!contentType.startsWith("application/json")) {
    throw new GatewayError(
      "BAD_REQUEST",
      "content-type must be application/json",
      400
    );
  }

  const declared = c.req.header("content-length");
  if (declared !== null) {
    const size = Number(declared);
    if (Number.isFinite(size) && size > MAX_REQUEST_BYTES) {
      throw new GatewayError("BAD_REQUEST", "request body is too large", 400);
    }
  }

  const text = await c.req.text();
  if (new TextEncoder().encode(text).byteLength > MAX_REQUEST_BYTES) {
    throw new GatewayError("BAD_REQUEST", "request body is too large", 400);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new GatewayError(
      "BAD_REQUEST",
      "request body is not valid JSON",
      400
    );
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new GatewayError("BAD_REQUEST", "request body is not an object", 400);
  }
  return parsed as Record<string, unknown>;
}

async function handleBalance(c: AppContext) {
  if (c.req.method !== "GET" && c.req.method !== "POST") {
    return c.json(
      {
        ok: false,
        error: { code: "METHOD_NOT_ALLOWED", message: "Method not allowed" }
      },
      405
    );
  }

  const grant = c.get("grant");
  const config = getConfig();

  let raw: unknown;
  if (c.req.method === "GET") {
    raw = c.req.queries("target") ?? [];
  } else {
    const body = await readJsonObject(c);
    const target = body.target;
    if (typeof target === "string") {
      raw = [target];
    } else if (
      Array.isArray(target) &&
      target.every((value) => typeof value === "string")
    ) {
      raw = target;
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
