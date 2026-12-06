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

// 收集实例配置里引用但环境变量里不存在的 Secret
export function missingSecrets(value: unknown, env: GatewayEnv): string[] {
    const missing = new Set<string>();
    const pattern = /\{\{([A-Za-z0-9_]+)\}\}/g;

    const visit = (input: unknown): void => {
        if (typeof input === "string") {
            for (const match of input.matchAll(pattern)) {
                const name = match[1];
                if (!name) continue;
                const secret = env[name];
                if (typeof secret !== "string" || secret.length === 0) {
                    missing.add(name);
                }
            }
            return;
        }

        if (Array.isArray(input)) {
            for (const item of input) visit(item);
            return;
        }

        if (typeof input === "object" && input !== null) {
            for (const item of Object.values(input)) visit(item);
        }
    };

    visit(value);
    return Array.from(missing);
}
