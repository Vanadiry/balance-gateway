import { GatewayError } from "./errors";
import { getPreset } from "./presets/index";
import type { GatewayEnv, InstanceConfig } from "./types";

function readSecret(env: GatewayEnv, name: string): unknown {
  return Object.hasOwn(env, name) ? env[name] : undefined;
}

export function missingSecretNames(
  instance: InstanceConfig,
  env: GatewayEnv
): string[] {
  const preset = getPreset(instance.preset);
  if (!preset) return [];

  const missing = new Set<string>();
  for (const slot of preset.secretSlots) {
    const name = instance.secrets[slot];
    if (typeof name !== "string" || name.length === 0) continue;
    const value = readSecret(env, name);
    if (typeof value !== "string" || value.length === 0) {
      missing.add(name);
    }
  }
  return Array.from(missing);
}

export function resolveInstanceSecrets(
  instance: InstanceConfig,
  env: GatewayEnv
): Record<string, string> {
  const preset = getPreset(instance.preset);
  if (!preset) {
    throw new GatewayError(
      "CONFIG_ERROR",
      `unknown preset: ${instance.preset}`,
      503
    );
  }

  const result: Record<string, string> = {};
  const missing: string[] = [];
  for (const slot of preset.secretSlots) {
    const name = instance.secrets[slot];
    const value = typeof name === "string" ? readSecret(env, name) : undefined;
    if (typeof value !== "string" || value.length === 0) {
      missing.push(name ?? slot);
      continue;
    }
    result[slot] = value;
  }

  if (missing.length > 0) {
    console.warn(
      `instance ${instance.id} is missing secrets: ${missing.join(", ")}`
    );
    throw new GatewayError("CONFIG_ERROR", "Missing required secret", 503);
  }
  return result;
}
