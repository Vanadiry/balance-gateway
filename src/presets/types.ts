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
  if (typeof value === "string") {
    const text = value.trim();
    if (/^-?\d+(?:\.\d+)?$/.test(text)) {
      const parsed = Number(text);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return parseError(`${path} is not a number`);
}

export function readString(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    parseError(`${path} is not a string`);
  }
  return value;
}

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

export function readIsoDateString(value: unknown, path: string): string {
  const text = readString(value, path);
  if (!ISO_DATE_PATTERN.test(text) || Number.isNaN(Date.parse(text))) {
    parseError(`${path} is not an ISO 8601 UTC date`);
  }
  return text;
}

// 上游 percent 为已用百分比，统一输出剩余比例 0 到 1
export function remainingRatio(percent: number): number {
  const ratio = (100 - percent) / 100;
  return Math.min(1, Math.max(0, ratio));
}
