import { GatewayError } from "../errors";
import { sendJson, type RequestSpec } from "../http";
import { readPath } from "../path";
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

    const data = await sendJson(spec, instance.timeoutMs);
    const value = readPath(data, instance.resultPath);
    if (typeof value !== "string" && typeof value !== "number") {
        throw new GatewayError(
            "MAPPING_ERROR",
            `Result path is not a string or number: ${instance.resultPath}`,
        );
    }

    const fields: Record<string, string> = {};
    for (const [name, path] of Object.entries(instance.fields)) {
        try {
            const extra = readPath(data, path);
            if (typeof extra === "string" || typeof extra === "number") {
                fields[name] = String(extra);
            }
        } catch {
            // 可选字段缺失时忽略
        }
    }

    return {
        available: String(value),
        currency: instance.currency,
        fields,
    };
};
