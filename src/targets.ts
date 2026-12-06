import type { BatchError } from "./batch";
import { findInstance } from "./config";
import { GatewayError } from "./errors";
import type { AccessGrant } from "./gateway-auth";
import { missingSecrets } from "./secrets";
import type { GatewayConfig, GatewayEnv, InstanceConfig } from "./types";

function visible(instance: InstanceConfig, grant: AccessGrant): boolean {
    return grant.allow === "*" || grant.allow.includes(instance.id);
}

export function resolveTargets(
    ids: string[],
    config: GatewayConfig,
    grant: AccessGrant,
    env: GatewayEnv,
): { instances: InstanceConfig[]; errors: Record<string, BatchError> } {
    const instances: InstanceConfig[] = [];
    const errors: Record<string, BatchError> = Object.create(null);

    for (const id of ids) {
        try {
            const instance = findInstance(id, config);
            if (!visible(instance, grant)) {
                errors[id] = {
                    code: "FORBIDDEN",
                    message: `Token cannot access instance: ${id}`,
                };
                continue;
            }

            const missing = missingSecrets(
                {
                    query: instance.query,
                    headers: instance.headers,
                    body: instance.body,
                    auth: instance.auth,
                },
                env,
            );
            if (missing.length > 0) {
                errors[id] = {
                    code: "DISABLED",
                    message: `missing secret: ${missing.join(", ")}`,
                };
                continue;
            }

            instances.push(instance);
        } catch (error) {
            if (error instanceof GatewayError) {
                errors[id] = { code: error.code, message: error.message };
            } else {
                errors[id] = { code: "INTERNAL_ERROR", message: String(error) };
            }
        }
    }

    return { instances, errors };
}
