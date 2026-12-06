import type { RawResponse } from "./types";

function parseBody(body: string): unknown {
    try {
        return JSON.parse(body) as unknown;
    } catch {
        return body;
    }
}

export function envelope(
    id: string,
    response: RawResponse,
): Record<string, unknown> {
    return { [id]: parseBody(response.body) };
}
