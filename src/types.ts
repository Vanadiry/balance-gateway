export type InstanceKind = "custom";

export interface GatewayEnv {
    GATEWAY_TOKEN?: string;
    ACCESS_TOKENS?: string;
    [key: string]: unknown;
}

export interface InstanceConfig {
    id: string;
    kind: InstanceKind;
    label?: string;
    enabled: boolean;
    endpoint: string;
    method: "GET" | "POST";
    headers: Record<string, string>;
    body?: string;
    resultPath: string;
    currency: string;
    fields: Record<string, string>;
    cacheTtl: number;
    timeoutMs: number;
    allowPrivate: boolean;
}

export interface GatewayConfig {
    instances: InstanceConfig[];
}

export interface BalanceSnapshot {
    available: string;
    currency: string;
    fields?: Record<string, string>;
}

export type Adapter = (
    instance: InstanceConfig,
    options: { env: GatewayEnv },
) => Promise<BalanceSnapshot>;

export type ErrorCode =
    | "UNAUTHORIZED"
    | "FORBIDDEN"
    | "TARGET_NOT_FOUND"
    | "DISABLED"
    | "BAD_REQUEST"
    | "CONFIG_ERROR"
    | "AUTH_FAILED"
    | "UPSTREAM_ERROR"
    | "MAPPING_ERROR"
    | "TIMEOUT"
    | "NOT_FOUND"
    | "INTERNAL_ERROR";

export interface QuerySuccess {
    instance: string;
    kind: InstanceKind;
    label: string;
    ok: true;
    balance: string;
    currency: string;
    fields?: Record<string, string>;
    cached: boolean;
    fetchedAt: string;
}

export interface QueryFailure {
    instance: string;
    kind: InstanceKind;
    label: string;
    ok: false;
    error: { code: ErrorCode; message: string };
}

export type QueryResult = QuerySuccess | QueryFailure;
