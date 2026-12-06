import { GatewayError } from "./errors";
import { execute } from "./execute";
import type { ErrorCode, GatewayEnv, InstanceConfig, QueryResult } from "./types";

function normalizeError(error: unknown): { code: ErrorCode; message: string } {
    if (error instanceof GatewayError) {
        return { code: error.code, message: error.message };
    }
    if (error instanceof Error) {
        if (error.name === "TimeoutError" || error.name === "AbortError") {
            return { code: "TIMEOUT", message: "Upstream request timed out" };
        }
        return { code: "UPSTREAM_ERROR", message: error.message };
    }
    return { code: "UPSTREAM_ERROR", message: String(error) };
}

export async function queryInstance(
    instance: InstanceConfig,
    env: GatewayEnv,
): Promise<QueryResult> {
    const label = instance.label ?? instance.id;
    try {
        const response = await execute(instance, env);
        return {
            instance: instance.id,
            label,
            ok: true,
            response,
            fetchedAt: new Date().toISOString(),
        };
    } catch (error) {
        return {
            instance: instance.id,
            label,
            ok: false,
            error: normalizeError(error),
        };
    }
}
