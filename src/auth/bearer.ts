import { resolveSecrets } from "../secrets";
import type { AuthScheme } from "../types";

export const bearer: AuthScheme = {
    name: "bearer",

    validate(config) {
        if (typeof config.token !== "string" || config.token.length === 0) {
            throw new Error("bearer requires token");
        }
        if (config.header !== undefined && typeof config.header !== "string") {
            throw new Error("header is not a string");
        }
        if (config.prefix !== undefined && typeof config.prefix !== "string") {
            throw new Error("prefix is not a string");
        }
    },

    async sign({ config, env }) {
        const token = resolveSecrets(config.token as string, env);
        const header = typeof config.header === "string" ? config.header : "Authorization";
        const prefix = typeof config.prefix === "string" ? config.prefix : "Bearer ";
        return { headers: { [header]: `${prefix}${token}` } };
    },
};
