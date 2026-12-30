import { GatewayError } from "../errors";

// 上游响应结构不符合预设时统一抛 PARSE_ERROR
export function parseError(message: string): never {
  throw new GatewayError("PARSE_ERROR", message, 502);
}

export function asRecord(
  value: unknown,
  path: string
): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    parseError(`${path} is not an object`);
  }
  return value as Record<string, unknown>;
}

export function parseJsonObject(body: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    parseError("Upstream response is not valid JSON");
  }
  return asRecord(parsed, "response");
}

export function readNumber(value: unknown, path: string): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return parseError(`${path} is not a number`);
}

export function readString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    parseError(`${path} is not a string`);
  }
  return value;
}

// 上游 percent 为已用百分比，统一输出剩余比例 0 到 1
export function remainingRatio(percent: number): number {
  const ratio = (100 - percent) / 100;
  return Math.min(1, Math.max(0, ratio));
}
