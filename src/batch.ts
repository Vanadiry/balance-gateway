import { envelope } from "./envelope";
import type { ErrorCode, QueryResult } from "./types";

export interface BatchError {
    code: ErrorCode;
    message: string;
    status?: number;
}

export interface BatchResult {
    data: Record<string, unknown>;
    errors: Record<string, BatchError>;
}

export function collectResults(results: QueryResult[]): BatchResult {
    const data: Record<string, unknown> = {};
    const errors: Record<string, BatchError> = {};

    for (const result of results) {
        if (!result.ok) {
            errors[result.instance] = {
                code: result.error.code,
                message: result.error.message,
            };
            continue;
        }

        const status = result.response.status;
        if (status < 200 || status >= 300) {
            errors[result.instance] = {
                code: "UPSTREAM_ERROR",
                message: `Upstream HTTP ${status}`,
                status,
            };
            continue;
        }

        Object.assign(data, envelope(result.instance, result.response));
    }

    return { data, errors };
}
