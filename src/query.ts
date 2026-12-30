import { GatewayError } from "./errors";
import { execute } from "./execute";
import type {
  ErrorCode,
  GatewayEnv,
  InstanceConfig,
  QueryResult
} from "./types";

function isTimeoutError(error: unknown): boolean {
  let current: unknown = error;
  while (current instanceof Error) {
    if (current.name === "TimeoutError" || current.name === "AbortError") {
      return true;
    }
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

function normalizeError(error: unknown): { code: ErrorCode; message: string } {
  if (error instanceof GatewayError) {
    return { code: error.code, message: error.message };
  }
  if (isTimeoutError(error)) {
    return { code: "TIMEOUT", message: "Upstream request timed out" };
  }
  console.warn(
    "upstream request failed:",
    error instanceof Error ? error.message : String(error)
  );
  return { code: "UPSTREAM_ERROR", message: "Upstream request failed" };
}

export async function queryInstance(
  instance: InstanceConfig,
  env: GatewayEnv
): Promise<QueryResult> {
  try {
    const response = await execute(instance, env);
    return {
      instance: instance.id,
      ok: true,
      response
    };
  } catch (error) {
    return {
      instance: instance.id,
      ok: false,
      error: normalizeError(error)
    };
  }
}
