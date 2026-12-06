import { GatewayError } from "./errors";
import type { GatewayEnv } from "./types";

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
