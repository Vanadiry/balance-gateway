export interface RateLimitConfig {
  enabled: boolean;
  limit: number;
  windowSeconds: number;
}

export interface GatewayEnv {
  GATEWAY_TOKEN?: string;
  ACCESS_TOKENS?: string;
  RATE_LIMITER?: DurableObjectNamespace;
  [key: string]: unknown;
}

export interface InstanceConfig {
  id: string;
  preset: string;
  secrets: Record<string, string>;
}

export interface GatewayConfig {
  rateLimit: RateLimitConfig;
  instances: InstanceConfig[];
}

export interface UnifiedWindow {
  balance: number;
  resetsAt: string;
}

export interface MoneyBalance {
  kind: "money";
  balance: number;
}

export interface QuotaBalance {
  kind: "quota";
  balance: number;
  detail: {
    rolling: UnifiedWindow;
    weekly: UnifiedWindow;
    monthly: UnifiedWindow;
  };
}

export type UnifiedBalance = MoneyBalance | QuotaBalance;

export interface PresetContext {
  secrets: Record<string, string>;
  now: Date;
}

export interface Preset {
  name: string;
  secretSlots: readonly string[];
  build(context: PresetContext): PreparedRequest | Promise<PreparedRequest>;
  parse(body: string): UnifiedBalance;
}

export interface PreparedRequest {
  method: "GET" | "POST";
  url: URL;
  headers: Record<string, string>;
  body?: string;
}

export interface RawResponse {
  status: number;
  body: string;
}

export type ErrorCode =
  | "UNAUTHORIZED"
  | "TARGET_NOT_FOUND"
  | "BAD_REQUEST"
  | "CONFIG_ERROR"
  | "PARSE_ERROR"
  | "UPSTREAM_ERROR"
  | "TIMEOUT"
  | "RATE_LIMITED"
  | "NOT_FOUND"
  | "METHOD_NOT_ALLOWED"
  | "INTERNAL_ERROR";

export interface QuerySuccess {
  instance: string;
  ok: true;
  response: RawResponse;
}

export interface QueryFailure {
  instance: string;
  ok: false;
  error: { code: ErrorCode; message: string };
}

export type QueryResult = QuerySuccess | QueryFailure;
