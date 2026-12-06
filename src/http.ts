import { GatewayError } from "./errors";

export interface RequestSpec {
    url: string;
    method: "GET" | "POST";
    headers: Record<string, string>;
    body?: string;
}

const MAX_RESPONSE_CHARS = 64 * 1024;

export async function sendJson(
    spec: RequestSpec,
    timeoutMs: number,
): Promise<unknown> {
    const response = await fetch(spec.url, {
        method: spec.method,
        headers: spec.headers,
        body: spec.body,
        signal: AbortSignal.timeout(timeoutMs),
    });

    if (response.status === 401 || response.status === 403) {
        throw new GatewayError(
            "AUTH_FAILED",
            `Upstream rejected the credentials, HTTP ${response.status}`,
        );
    }
    if (!response.ok) {
        throw new GatewayError("UPSTREAM_ERROR", `Upstream HTTP ${response.status}`);
    }

    const text = await response.text();
    if (text.length > MAX_RESPONSE_CHARS) {
        throw new GatewayError("UPSTREAM_ERROR", "Upstream response is too large");
    }

    try {
        return JSON.parse(text) as unknown;
    } catch {
        throw new GatewayError("UPSTREAM_ERROR", "Upstream response is not valid JSON");
    }
}
