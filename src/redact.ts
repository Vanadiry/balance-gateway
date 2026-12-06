import type { GatewayEnv } from "./types";

const PATTERNS = [
    /AKLT[A-Za-z0-9]{8,}/g,
    /LTAI[A-Za-z0-9]{8,}/g,
    /sk-[A-Za-z0-9_-]{8,}/g,
];

const MIN_SECRET_LENGTH = 8;

// 先按已知前缀脱敏，再替换环境变量里的真实值
export function redactBody(body: string, env: GatewayEnv): string {
    let result = body;
    for (const pattern of PATTERNS) {
        result = result.replace(pattern, "***");
    }

    const secrets = Array.from(
        new Set(
            Object.values(env).filter(
                (value): value is string =>
                    typeof value === "string" && value.length >= MIN_SECRET_LENGTH,
            ),
        ),
    ).sort((left, right) => right.length - left.length);

    for (const secret of secrets) {
        result = result.split(secret).join("***");
    }

    return result;
}
