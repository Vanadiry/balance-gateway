import { adapters } from "./adapters/index";
import { withCache } from "./cache";
import { GatewayError } from "./errors";
import type {
    BalanceSnapshot,
    ErrorCode,
    GatewayEnv,
    InstanceConfig,
    QueryResult,
} from "./types";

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
    options: { refresh: boolean; env: GatewayEnv },
): Promise<QueryResult> {
    const label = instance.label ?? instance.id;
    try {
        const ttl = options.refresh ? 0 : instance.cacheTtl;
        const { value, cached } = await withCache<BalanceSnapshot>(
            `balance:${instance.id}`,
            ttl,
            async () => {
                const adapter = adapters[instance.kind];
                if (!adapter) {
                    throw new GatewayError(
                        "CONFIG_ERROR",
                        `kind ${instance.kind} is not implemented yet`,
                        503,
                    );
                }
                return adapter(instance, { env: options.env });
            },
        );

        return {
            instance: instance.id,
            kind: instance.kind,
            label,
            ok: true,
            balance: value.available,
            currency: value.currency,
            fields: value.fields,
            cached,
            fetchedAt: new Date().toISOString(),
        };
    } catch (error) {
        return {
            instance: instance.id,
            kind: instance.kind,
            label,
            ok: false,
            error: normalizeError(error),
        };
    }
}
