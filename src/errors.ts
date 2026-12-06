import type { ErrorCode } from "./types";

export class GatewayError extends Error {
    readonly code: ErrorCode;
    readonly status: number;

    constructor(code: ErrorCode, message: string, status = 400) {
        super(message);
        this.name = "GatewayError";
        this.code = code;
        this.status = status;
    }
}
