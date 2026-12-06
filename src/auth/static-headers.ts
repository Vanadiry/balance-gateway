import { resolveSecrets } from "../secrets";
import type { AuthScheme } from "../types";

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const staticHeaders: AuthScheme = {
    name: "static-headers",

    validate(config) {
        if (!isRecord(config.headers)) {
            throw new Error("static-headers requires headers");
        }
        for (const [name, value] of Object.entries(config.headers)) {
            if (typeof value !== "string") {
                throw new Error(`headers.${name} is not a string`);
            }
        }
    },

    async sign({ config, env }) {
        const headers: Record<string, string> = {};
        for (const [name, value] of Object.entries(
            config.headers as Record<string, string>,
        )) {
            headers[name] = resolveSecrets(value, env);
        }
        return { headers };
    },
};
