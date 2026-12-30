// YAML 解析需要额外依赖，配置使用 JSON
import rawConfig from "../config.json";
import { GatewayError } from "./errors";
import { ID_PATTERN, RESERVED_IDS } from "./ids";
import { getPreset } from "./presets/index";
import type {
  GatewayConfig,
  InstanceConfig,
  Preset,
  RateLimitConfig
} from "./types";

const INSTANCE_FIELDS = new Set(["id", "preset", "secrets"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(index: number, message: string): never {
  throw new Error(`instances[${index}]: ${message}`);
}

function parseRateLimit(value: unknown): RateLimitConfig {
  if (value === undefined) {
    return { enabled: true, limit: 10, windowSeconds: 60 };
  }
  if (!isRecord(value)) throw new Error("rateLimit is not an object");

  const enabled = value.enabled ?? true;
  if (typeof enabled !== "boolean") {
    throw new Error("rateLimit.enabled is not a boolean");
  }

  const limit = value.limit ?? 10;
  if (
    typeof limit !== "number" ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 10000
  ) {
    throw new Error("rateLimit.limit is not an integer between 1 and 10000");
  }

  const windowSeconds = value.windowSeconds ?? 60;
  if (
    typeof windowSeconds !== "number" ||
    !Number.isInteger(windowSeconds) ||
    windowSeconds < 1 ||
    windowSeconds > 86400
  ) {
    throw new Error(
      "rateLimit.windowSeconds is not an integer between 1 and 86400"
    );
  }

  return { enabled, limit, windowSeconds };
}

function parseSecrets(
  value: unknown,
  preset: Preset,
  index: number
): Record<string, string> {
  if (!isRecord(value)) fail(index, "secrets is not an object");

  const secrets: Record<string, string> = {};
  for (const [slot, name] of Object.entries(value)) {
    if (!preset.secretSlots.includes(slot)) {
      fail(index, `unknown secret slot ${slot}`);
    }
    if (typeof name !== "string" || name.trim().length === 0) {
      fail(index, `secrets.${slot} is not a non-empty string`);
    }
    secrets[slot] = name;
  }

  for (const slot of preset.secretSlots) {
    if (!(slot in secrets)) {
      fail(index, `missing secret slot ${slot}`);
    }
  }
  return secrets;
}

function parseInstance(value: unknown, index: number): InstanceConfig {
  if (!isRecord(value)) fail(index, "not an object");

  for (const field of Object.keys(value)) {
    if (!INSTANCE_FIELDS.has(field)) {
      fail(index, `unknown field ${field}`);
    }
  }

  const id = value.id;
  if (typeof id !== "string") {
    fail(index, "id does not match [a-z0-9][a-z0-9_-]{0,62}");
  }
  if (RESERVED_IDS.has(id)) {
    fail(index, "id is reserved");
  }
  if (!ID_PATTERN.test(id)) {
    fail(index, "id does not match [a-z0-9][a-z0-9_-]{0,62}");
  }

  const presetName = value.preset;
  if (typeof presetName !== "string" || presetName.length === 0) {
    fail(index, "preset is missing");
  }
  const preset = getPreset(presetName);
  if (!preset) {
    fail(index, `unknown preset ${presetName}`);
  }

  return {
    id,
    preset: presetName,
    secrets: parseSecrets(value.secrets, preset, index)
  };
}

export function parseConfig(value: unknown): GatewayConfig {
  if (!isRecord(value)) throw new Error("config is not an object");

  const raw = value.instances;
  if (!Array.isArray(raw)) throw new Error("config.instances is not an array");

  const rateLimit = parseRateLimit(value.rateLimit);
  const seen = new Set<string>();
  const instances = raw.map((item, index) => {
    const instance = parseInstance(item, index);
    if (seen.has(instance.id)) {
      throw new Error(`instances[${index}]: duplicate id ${instance.id}`);
    }
    seen.add(instance.id);
    return instance;
  });

  return { rateLimit, instances };
}

let bundledConfig: GatewayConfig | null = null;
let bundledError: string | null = null;

try {
  bundledConfig = parseConfig(rawConfig);
} catch (error) {
  bundledError = error instanceof Error ? error.message : String(error);
  console.error(`invalid config: ${bundledError}`);
}

// 配置只来自仓库里的 config.json
export function getConfig(): GatewayConfig {
  if (!bundledConfig) {
    throw new GatewayError(
      "CONFIG_ERROR",
      bundledError ?? "Invalid config",
      503
    );
  }
  return bundledConfig;
}

export function listInstances(
  source: GatewayConfig = getConfig()
): InstanceConfig[] {
  return source.instances;
}

export function findInstance(
  id: string,
  source: GatewayConfig = getConfig()
): InstanceConfig {
  const instance = source.instances.find((item) => item.id === id);
  if (!instance) {
    throw new GatewayError(
      "TARGET_NOT_FOUND",
      `instance not found: ${id}`,
      404
    );
  }
  return instance;
}
