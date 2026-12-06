import { GatewayError } from "../errors";
import type { AuthScheme } from "../types";
import { bearer } from "./bearer";
import { staticHeaders } from "./static-headers";

const schemes = new Map<string, AuthScheme>([
    [staticHeaders.name, staticHeaders],
    [bearer.name, bearer],
]);

export function findAuthScheme(name: string): AuthScheme | undefined {
    return schemes.get(name);
}

export function getAuthScheme(name: string): AuthScheme {
    const scheme = findAuthScheme(name);
    if (!scheme) {
        throw new GatewayError("CONFIG_ERROR", `unknown auth scheme: ${name}`, 503);
    }
    return scheme;
}
