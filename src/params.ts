import { GatewayError } from "./errors";

export const MAX_TARGETS = 20;

export function normalizeTargets(values: string[]): string[] {
    const targets = values
        .map((value) => value.trim())
        .filter(Boolean);
    const unique = Array.from(new Set(targets));

    // 一个请求最多解析这么多个实例，避免单次请求扇出过多上游调用
    if (unique.length > MAX_TARGETS) {
        throw new GatewayError(
            "BAD_REQUEST",
            `too many targets: max ${MAX_TARGETS}`,
            400,
        );
    }

    return unique;
}
