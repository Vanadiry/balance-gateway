import { GatewayError } from "../errors";
import type { AuthScheme } from "../types";
import { bearer } from "./bearer";
import { hmacSha256SigV4 } from "./hmac-sha256-sigv4";
import { rpcHmacSha1 } from "./rpc-hmac-sha1";
import { staticHeaders } from "./static-headers";

const schemes = new Map<string, AuthScheme>([
    [staticHeaders.name, staticHeaders],
    [bearer.name, bearer],
    [rpcHmacSha1.name, rpcHmacSha1],
    [hmacSha256SigV4.name, hmacSha256SigV4],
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

export function listAuthSchemes(): string[] {
    return Array.from(schemes.keys());
}
