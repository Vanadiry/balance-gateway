import { getAuthScheme } from "./auth/index";
import { sendRequest } from "./http";
import { buildRequest } from "./request";
import type { GatewayEnv, InstanceConfig, RawResponse } from "./types";

function hasHeader(headers: Record<string, string>, name: string): boolean {
    return Object.keys(headers).some((key) => key.toLowerCase() === name);
}

export async function execute(
    instance: InstanceConfig,
    env: GatewayEnv,
): Promise<RawResponse> {
    const request = buildRequest(instance, env);
    const scheme = getAuthScheme(instance.auth.scheme);
    const result = await scheme.sign({
        request,
        config: instance.auth,
        env,
        now: new Date(),
    });

    for (const [name, value] of Object.entries(result.headers ?? {})) {
        request.headers[name] = value;
    }
    for (const [name, value] of Object.entries(result.query ?? {})) {
        request.url.searchParams.set(name, value);
    }

    if (request.method === "POST" && !hasHeader(request.headers, "content-type")) {
        request.headers["content-type"] = "application/json";
    }

    return sendRequest(
        {
            url: request.url.toString(),
            method: request.method,
            headers: request.headers,
            body: request.body,
        },
        instance.timeoutMs,
    );
}
