import { GatewayError } from "./errors";

const SEGMENT = /^([^\[\]]+)((?:\[\d+\])*)$/;

// 读取 data.items[0].balance 这类路径
export function readPath(value: unknown, path: string): unknown {
    let current = value;

    for (const segment of path.split(".")) {
        if (!segment) throw missing(path);

        const match = SEGMENT.exec(segment);
        const key = match?.[1];
        if (!key) throw missing(path);
        if (typeof current !== "object" || current === null || !(key in current)) {
            throw missing(path);
        }

        current = (current as Record<string, unknown>)[key];

        for (const index of (match?.[2] ?? "").matchAll(/\[(\d+)\]/g)) {
            const position = Number(index[1]);
            if (!Array.isArray(current) || position >= current.length) {
                throw missing(path);
            }
            current = current[position];
        }
    }

    return current;
}

function missing(path: string): GatewayError {
    return new GatewayError("MAPPING_ERROR", `Result path not found: ${path}`);
}
