// YAML 解析需要额外依赖，配置使用 JSON
import rawConfig from "../config.json";
import { findAuthScheme } from "./auth/index";
import { GatewayError } from "./errors";
import type {
    AuthConfig,
    GatewayConfig,
    GatewayEnv,
    InstanceConfig,
    RateLimitConfig,
} from "./types";

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;
const PRIVATE_HOSTS = [
    /^localhost$/i,
    /^127\./,
    /^10\./,
    /^192\.168\./,
    /^169\.254\./,
    /^172\.(1[6-9]|2\d|3[01])\./,
    /^\[?::1\]?$/,
];

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(index: number, message: string): never {
    throw new Error(`instances[${index}]: ${message}`);
}

function parseNumber(
    value: unknown,
    fallback: number,
    index: number,
    name: string,
    min: number,
): number {
    if (value === undefined) return fallback;
    if (typeof value !== "number" || !Number.isFinite(value) || value < min) {
        fail(index, `${name} is not a number >= ${min}`);
    }
    return value;
}

function parseStringMap(
    value: unknown,
    index: number,
    name: string,
): Record<string, string> {
    if (value === undefined) return {};

    if (!isRecord(value)) fail(index, `${name} is not an object`);

    const result: Record<string, string> = {};
    for (const [key, item] of Object.entries(value)) {
        if (typeof item !== "string") fail(index, `${name}.${key} is not a string`);
        result[key] = item;
    }
    return result;
}

function parseUrl(value: string, index: number): URL {
    try {
        return new URL(value);
    } catch {
        fail(index, "endpoint is not a valid URL");
    }
}

function validateEndpoint(raw: string, allowPrivate: boolean, index: number): void {
    const url = parseUrl(raw, index);
    const allowHttp = allowPrivate && url.protocol === "http:";

    if (url.protocol !== "https:" && !allowHttp) {
        fail(index, "endpoint is not https");
    }
    if (url.username || url.password) {
        fail(index, "endpoint contains credentials");
    }
    if (!allowPrivate && PRIVATE_HOSTS.some((pattern) => pattern.test(url.hostname))) {
        fail(index, "endpoint points to a private host");
    }
}

function parseAuth(value: unknown, index: number): AuthConfig {
    if (!isRecord(value)) fail(index, "auth is missing");

    const scheme = value.scheme;
    if (typeof scheme !== "string" || scheme.length === 0) {
        fail(index, "auth.scheme is missing");
    }

    const handler = findAuthScheme(scheme);
    if (!handler) {
        fail(index, `unknown auth scheme ${scheme}`);
    }

    const config = { ...value, scheme } as AuthConfig;
    try {
        handler.validate(config);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        fail(index, `auth: ${message}`);
    }

    return config;
}

function parseInstance(value: unknown, index: number): InstanceConfig {
    if (!isRecord(value)) fail(index, "not an object");

    const id = value.id;
    if (typeof id !== "string" || !ID_PATTERN.test(id)) {
        fail(index, "id does not match [a-z0-9][a-z0-9-]*");
    }

    const endpoint = value.endpoint;
    if (typeof endpoint !== "string" || endpoint.length === 0) {
        fail(index, "endpoint is missing");
    }

    const allowPrivate = value.allowPrivate === true;
    validateEndpoint(endpoint, allowPrivate, index);

    const method = value.method ?? "GET";
    if (method !== "GET" && method !== "POST") {
        fail(index, "method is not GET or POST");
    }

    const body = value.body;
    if (body !== undefined && typeof body !== "string") {
        fail(index, "body is not a string");
    }

    const label = value.label;
    if (label !== undefined && typeof label !== "string") {
        fail(index, "label is not a string");
    }

    return {
        id,
        label,
        enabled: value.enabled !== false,
        endpoint,
        method,
        query: parseStringMap(value.query, index, "query"),
        headers: parseStringMap(value.headers, index, "headers"),
        body,
        auth: parseAuth(value.auth, index),
        timeoutMs: parseNumber(value.timeoutMs, 8000, index, "timeoutMs", 1),
        allowPrivate,
    };
}

function parseRateLimit(value: unknown): RateLimitConfig {
    if (value === undefined) {
        return { enabled: true, limit: 10, windowSeconds: 60 };
    }
    if (!isRecord(value)) throw new Error("rateLimit is not an object");

    const enabled = value.enabled ?? true;
    if (typeof enabled !== "boolean") {
        throw new Error("rateLimit.enabled is not a boolean");
    }

    const limit = value.limit ?? 10;
    if (
        typeof limit !== "number" ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 10000
    ) {
        throw new Error("rateLimit.limit is not an integer between 1 and 10000");
    }

    const windowSeconds = value.windowSeconds ?? 60;
    if (
        typeof windowSeconds !== "number" ||
        !Number.isInteger(windowSeconds) ||
        windowSeconds < 1 ||
        windowSeconds > 86400
    ) {
        throw new Error(
            "rateLimit.windowSeconds is not an integer between 1 and 86400",
        );
    }

    return { enabled, limit, windowSeconds };
}

export function parseConfig(value: unknown): GatewayConfig {
    if (!isRecord(value)) throw new Error("config is not an object");

    const raw = value.instances;
    if (!Array.isArray(raw)) throw new Error("config.instances is not an array");

    const rateLimit = parseRateLimit(value.rateLimit);
    const seen = new Set<string>();
    const instances = raw.map((item, index) => {
        const instance = parseInstance(item, index);
        if (seen.has(instance.id)) {
            throw new Error(`instances[${index}]: duplicate id ${instance.id}`);
        }
        seen.add(instance.id);
        return instance;
    });

    return { rateLimit, instances };
}

let bundledConfig: GatewayConfig | null = null;
let bundledError: string | null = null;

try {
    bundledConfig = parseConfig(rawConfig);
} catch (error) {
    bundledError = error instanceof Error ? error.message : String(error);
    console.error(`invalid config: ${bundledError}`);
}

let overrideRaw: string | null = null;
let overrideConfig: GatewayConfig | null = null;
let overrideError: string | null = null;

function parseOverride(raw: string): GatewayConfig {
    if (overrideRaw === raw) {
        if (overrideConfig) return overrideConfig;
        throw new GatewayError("CONFIG_ERROR", overrideError ?? "Invalid CONFIG", 503);
    }

    try {
        const parsed = parseConfig(JSON.parse(raw) as unknown);
        overrideRaw = raw;
        overrideConfig = parsed;
        overrideError = null;
        return parsed;
    } catch (error) {
        overrideRaw = raw;
        overrideConfig = null;
        overrideError = error instanceof Error ? error.message : String(error);
        throw new GatewayError("CONFIG_ERROR", overrideError, 503);
    }
}

export function getConfig(env?: GatewayEnv): GatewayConfig {
    const raw = env?.CONFIG;
    if (typeof raw === "string" && raw.trim().length > 0) {
        return parseOverride(raw);
    }

    if (!bundledConfig) {
        throw new GatewayError("CONFIG_ERROR", bundledError ?? "Invalid config", 503);
    }
    return bundledConfig;
}

export function listInstances(source: GatewayConfig = getConfig()): InstanceConfig[] {
    return source.instances;
}

export function findInstance(
    id: string,
    source: GatewayConfig = getConfig(),
): InstanceConfig {
    const instance = source.instances.find((item) => item.id === id);
    if (!instance) {
        throw new GatewayError("TARGET_NOT_FOUND", `instance not found: ${id}`, 404);
    }
    if (!instance.enabled) {
        throw new GatewayError("DISABLED", `instance ${id} is disabled`, 403);
    }
    return instance;
}
