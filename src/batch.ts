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
    const data: Record<string, unknown> = Object.create(null);
    const errors: Record<string, BatchError> = Object.create(null);

    for (const result of results) {
        if (!result.ok) {
            errors[result.instance] = {
                code: result.error.code,
                message: result.error.message,
            };
            continue;
        }

        // 任何完成的上游响应都原样放进实例 ID 下，包括 4xx 和 5xx
        Object.assign(data, envelope(result.instance, result.response));

        const status = result.response.status;
        if (status < 200 || status >= 300) {
            errors[result.instance] = {
                code: "UPSTREAM_ERROR",
                message: `Upstream HTTP ${status}`,
                status,
            };
        }
    }

    return { data, errors };
}
