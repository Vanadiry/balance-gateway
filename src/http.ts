import { GatewayError } from "./errors";
import type { RawResponse } from "./types";

export interface RequestSpec {
    url: string;
    method: "GET" | "POST";
    headers: Record<string, string>;
    body?: string;
}

const MAX_RESPONSE_CHARS = 64 * 1024;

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

    const body = await response.text();
    if (body.length > MAX_RESPONSE_CHARS) {
        throw new GatewayError("UPSTREAM_ERROR", "Upstream response is too large");
    }

    return {
        status: response.status,
        contentType: response.headers.get("content-type") ?? "application/json",
        body,
    };
}
