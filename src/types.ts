export interface RateLimitConfig {
    enabled: boolean;
    limit: number;
    windowSeconds: number;
}

export interface GatewayEnv {
    GATEWAY_TOKEN?: string;
    ACCESS_TOKENS?: string;
    CONFIG?: string;
    RATE_LIMITER?: DurableObjectNamespace;
    [key: string]: unknown;
}

export interface AuthConfig {
    scheme: string;
    [key: string]: unknown;
}

export interface InstanceConfig {
    id: string;
    label?: string;
    enabled: boolean;
    endpoint: string;
    method: "GET" | "POST";
    query: Record<string, string>;
    headers: Record<string, string>;
    body?: string;
    auth: AuthConfig;
    timeoutMs: number;
    allowPrivate: boolean;
}

export interface GatewayConfig {
    rateLimit: RateLimitConfig;
    instances: InstanceConfig[];
}

export interface PreparedRequest {
    method: "GET" | "POST";
    url: URL;
    headers: Record<string, string>;
    body?: string;
}

export interface AuthResult {
    headers?: Record<string, string>;
    query?: Record<string, string>;
}

export interface AuthContext {
    request: PreparedRequest;
    config: AuthConfig;
    env: GatewayEnv;
    now: Date;
}

export interface AuthScheme {
    name: string;
    validate(config: AuthConfig): void;
    sign(context: AuthContext): Promise<AuthResult>;
}

export interface RawResponse {
    status: number;
    contentType: string;
    body: string;
}

export type ErrorCode =
    | "UNAUTHORIZED"
    | "FORBIDDEN"
    | "TARGET_NOT_FOUND"
    | "DISABLED"
    | "BAD_REQUEST"
    | "CONFIG_ERROR"
    | "UPSTREAM_ERROR"
    | "TIMEOUT"
    | "RATE_LIMITED"
    | "NOT_FOUND"
    | "INTERNAL_ERROR";

export interface QuerySuccess {
    instance: string;
    label: string;
    ok: true;
    response: RawResponse;
    fetchedAt: string;
}

export interface QueryFailure {
    instance: string;
    label: string;
    ok: false;
    error: { code: ErrorCode; message: string };
}

export type QueryResult = QuerySuccess | QueryFailure;
