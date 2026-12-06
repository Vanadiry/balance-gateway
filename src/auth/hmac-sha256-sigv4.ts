import { GatewayError } from "../errors";
import { resolveSecrets } from "../secrets";
import type { AuthScheme } from "../types";

const DEFAULT_AUTHORIZATION_HEADER = "Authorization";
const DEFAULT_ALGORITHM_LABEL = "HMAC-SHA256";
const DEFAULT_DATE_HEADER = "X-Date";
const DEFAULT_SCOPE_TERMINATOR = "request";
const EMPTY_SHA256 =
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

export interface SigV4Input {
    method: string;
    url: URL;
    headers: Record<string, string>;
    body?: string;
    accessKeyId: string;
    secretKey: string;
    region: string;
    service: string;
    now: Date;
    dateHeader?: string;
    signedHeaders?: string[];
    algorithmLabel?: string;
    authorizationHeader?: string;
    scopeTerminator?: string;
}

export interface SigV4Output {
    xDate: string;
    authorization: string;
    headers: Record<string, string>;
}

function toHex(bytes: Uint8Array): string {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(input: string): Promise<string> {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
    return toHex(new Uint8Array(digest));
}

async function hmac(key: string | Uint8Array, message: string): Promise<Uint8Array> {
    const rawKey = typeof key === "string" ? new TextEncoder().encode(key) : key;
    const cryptoKey = await crypto.subtle.importKey(
        "raw",
        rawKey as BufferSource,
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign"],
    );
    const signature = await crypto.subtle.sign(
        "HMAC",
        cryptoKey,
        new TextEncoder().encode(message),
    );
    return new Uint8Array(signature);
}

export function percentEncode(value: string): string {
    return encodeURIComponent(value)
        .replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`)
        .replace(/%7E/g, "~");
}

export function canonicalQuery(url: URL): string {
    const entries = Array.from(url.searchParams.entries());
    entries.sort((left, right) => {
        if (left[0] !== right[0]) return left[0] < right[0] ? -1 : 1;
        if (left[1] !== right[1]) return left[1] < right[1] ? -1 : 1;
        return 0;
    });
    return entries
        .map(([name, value]) => `${percentEncode(name)}=${percentEncode(value)}`)
        .join("&");
}

export function formatDate(date: Date): string {
    return date.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
}

function headerValue(headers: Record<string, string>, name: string): string | undefined {
    const lower = name.toLowerCase();
    for (const [key, value] of Object.entries(headers)) {
        if (key.toLowerCase() === lower) return value.trim();
    }
    return undefined;
}

function uniqueHeaders(names: string[]): string[] {
    const result: string[] = [];
    for (const name of names) {
        const lower = name.toLowerCase();
        if (!result.includes(lower)) result.push(lower);
    }
    return result;
}

export async function signSigV4(input: SigV4Input): Promise<SigV4Output> {
    const dateHeader = input.dateHeader ?? DEFAULT_DATE_HEADER;
    const authorizationHeader =
        input.authorizationHeader ?? DEFAULT_AUTHORIZATION_HEADER;
    const algorithmLabel = input.algorithmLabel ?? DEFAULT_ALGORITHM_LABEL;
    const scopeTerminator = input.scopeTerminator ?? DEFAULT_SCOPE_TERMINATOR;
    const xDate = formatDate(input.now);
    const shortDate = xDate.slice(0, 8);

    const signed = uniqueHeaders([
        ...(input.signedHeaders ?? ["host", dateHeader.toLowerCase()]),
        "host",
        dateHeader.toLowerCase(),
    ]);
    const headerValues: Record<string, string> = {
        ...input.headers,
        host: input.url.host,
        [dateHeader.toLowerCase()]: xDate,
    };

    const canonicalHeaders = signed
        .map((name) => {
            const value = headerValue(headerValues, name);
            if (value === undefined) {
                throw new GatewayError(
                    "CONFIG_ERROR",
                    `signed header ${name} is missing`,
                    503,
                );
            }
            return `${name}:${value}\n`;
        })
        .join("");

    const payloadHash =
        input.body === undefined || input.body === ""
            ? EMPTY_SHA256
            : await sha256Hex(input.body);

    const canonicalRequest = [
        input.method.toUpperCase(),
        input.url.pathname || "/",
        canonicalQuery(input.url),
        canonicalHeaders,
        signed.join(";"),
        payloadHash,
    ].join("\n");

    const scope = `${shortDate}/${input.region}/${input.service}/${scopeTerminator}`;
    const stringToSign = [
        algorithmLabel,
        xDate,
        scope,
        await sha256Hex(canonicalRequest),
    ].join("\n");

    const kDate = await hmac(input.secretKey, shortDate);
    const kRegion = await hmac(kDate, input.region);
    const kService = await hmac(kRegion, input.service);
    const kSigning = await hmac(kService, scopeTerminator);
    const signature = toHex(await hmac(kSigning, stringToSign));
    const authorization =
        `${algorithmLabel} Credential=${input.accessKeyId}/${scope}, ` +
        `SignedHeaders=${signed.join(";")}, Signature=${signature}`;

    return {
        xDate,
        authorization,
        headers: {
            [dateHeader]: xDate,
            [authorizationHeader]: authorization,
        },
    };
}

function requireString(config: Record<string, unknown>, name: string): void {
    if (typeof config[name] !== "string" || (config[name] as string).length === 0) {
        throw new Error(`hmac-sha256-sigv4 requires ${name}`);
    }
}

export const hmacSha256SigV4: AuthScheme = {
    name: "hmac-sha256-sigv4",

    validate(config) {
        for (const name of ["accessKey", "secretKey", "region", "service"]) {
            requireString(config, name);
        }
        for (const name of [
            "dateHeader",
            "algorithmLabel",
            "authorizationHeader",
            "scopeTerminator",
        ]) {
            if (config[name] !== undefined && typeof config[name] !== "string") {
                throw new Error(`${name} is not a string`);
            }
        }
        if (config.signedHeaders !== undefined) {
            if (
                !Array.isArray(config.signedHeaders) ||
                config.signedHeaders.some((name) => typeof name !== "string")
            ) {
                throw new Error("signedHeaders is not a string array");
            }
        }
    },

    async sign({ request, config, env, now }) {
        const result = await signSigV4({
            method: request.method,
            url: request.url,
            headers: request.headers,
            body: request.body,
            accessKeyId: resolveSecrets(config.accessKey as string, env),
            secretKey: resolveSecrets(config.secretKey as string, env),
            region: config.region as string,
            service: config.service as string,
            now,
            dateHeader: config.dateHeader as string | undefined,
            signedHeaders: config.signedHeaders as string[] | undefined,
            algorithmLabel: config.algorithmLabel as string | undefined,
            authorizationHeader: config.authorizationHeader as string | undefined,
            scopeTerminator: config.scopeTerminator as string | undefined,
        });
        return { headers: result.headers };
    },
};
