import { resolveSecrets } from "./secrets";
import type { GatewayEnv, InstanceConfig, PreparedRequest } from "./types";

export function buildRequest(
    instance: InstanceConfig,
    env: GatewayEnv,
): PreparedRequest {
    const url = new URL(instance.endpoint);

    for (const [name, value] of Object.entries(instance.query)) {
        url.searchParams.set(name, resolveSecrets(value, env));
    }

    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(instance.headers)) {
        headers[name] = resolveSecrets(value, env);
    }

    const body = instance.body === undefined ? undefined : resolveSecrets(instance.body, env);

    return {
        method: instance.method,
        url,
        headers,
        body,
    };
}
