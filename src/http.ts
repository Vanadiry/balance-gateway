import { GatewayError } from "./errors";
import type { RawResponse } from "./types";

export interface RequestSpec {
    url: string;
    method: "GET" | "POST";
    headers: Record<string, string>;
    body?: string;
}

export const MAX_RESPONSE_BYTES = 64 * 1024;

// 按上限读取，避免把超大响应完整缓冲进内存
async function readBody(response: Response): Promise<string> {
    const declared = response.headers.get("content-length");
    if (declared !== null) {
        const size = Number(declared);
        if (Number.isFinite(size) && size > MAX_RESPONSE_BYTES) {
            throw new GatewayError("UPSTREAM_ERROR", "Upstream response is too large");
        }
    }

    if (!response.body) return "";

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            total += value.byteLength;
            if (total > MAX_RESPONSE_BYTES) {
                await reader.cancel().catch(() => undefined);
                throw new GatewayError("UPSTREAM_ERROR", "Upstream response is too large");
            }
            chunks.push(value);
        }
    } finally {
        reader.releaseLock();
    }

    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
        merged.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return new TextDecoder().decode(merged);
}

export async function sendRequest(
    spec: RequestSpec,
    timeoutMs: number,
): Promise<RawResponse> {
    const response = await fetch(spec.url, {
        method: spec.method,
        headers: spec.headers,
        body: spec.body,
        signal: AbortSignal.timeout(timeoutMs),
    });

    const body = await readBody(response);

    return {
        status: response.status,
        contentType: response.headers.get("content-type") ?? "application/json",
        body,
    };
}