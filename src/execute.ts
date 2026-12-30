import { GatewayError } from "./errors";
import { sendRequest } from "./http";
import { getPreset } from "./presets/index";
import { resolveInstanceSecrets } from "./secrets";
import type { GatewayEnv, InstanceConfig, RawResponse } from "./types";

const DEFAULT_TIMEOUT_MS = 8000;

export async function execute(
  instance: InstanceConfig,
  env: GatewayEnv
): Promise<RawResponse> {
  const preset = getPreset(instance.preset);
  if (!preset) {
    throw new GatewayError(
      "CONFIG_ERROR",
      `unknown preset: ${instance.preset}`,
      503
    );
  }

  const secrets = resolveInstanceSecrets(instance, env);
  const request = await preset.build({ secrets, now: new Date() });

  return sendRequest(
    {
      url: request.url.toString(),
      method: request.method,
      headers: request.headers,
      body: request.body
    },
    DEFAULT_TIMEOUT_MS
  );
}
