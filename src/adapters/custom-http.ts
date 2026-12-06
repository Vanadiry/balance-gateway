import { GatewayError } from "../errors";
import { sendRequest, type RequestSpec } from "../http";
import type { Adapter, GatewayEnv } from "../types";

const PLACEHOLDER = /\{\{([A-Za-z0-9_]+)\}\}/g;

// 把 {{SECRET_NAME}} 替换为 Worker 环境变量里的值
export function resolveSecrets(value: string, env: GatewayEnv): string {
    return value.replace(PLACEHOLDER, (_, name: string) => {
        const secret = env[name];
        if (typeof secret !== "string" || secret.length === 0) {
            throw new GatewayError("CONFIG_ERROR", `Missing secret: ${name}`, 503);
        }
        return secret;
    });
}

export const customHttp: Adapter = async (instance, { env }) => {
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(instance.headers)) {
        headers[name] = resolveSecrets(value, env);
    }

    const spec: RequestSpec = {
        url: instance.endpoint,
        method: instance.method,
        headers,
    };

    if (instance.method === "POST") {
        spec.body = instance.body === undefined ? "" : resolveSecrets(instance.body, env);
        const hasContentType = Object.keys(headers).some(
            (name) => name.toLowerCase() === "content-type",
        );
        if (!hasContentType) {
            headers["content-type"] = "application/json";
        }
    }

    return sendRequest(spec, instance.timeoutMs);
};
