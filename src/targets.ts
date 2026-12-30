import type { BatchError } from "./batch";
import { findInstance } from "./config";
import { GatewayError } from "./errors";
import type { AccessGrant } from "./gateway-auth";
import { missingSecretNames } from "./secrets";
import type { GatewayConfig, GatewayEnv, InstanceConfig } from "./types";

function visible(instance: InstanceConfig, grant: AccessGrant): boolean {
  return grant.allow === "*" || grant.allow.includes(instance.id);
}

export function resolveTargets(
  ids: string[],
  config: GatewayConfig,
  grant: AccessGrant,
  env: GatewayEnv
): { instances: InstanceConfig[]; errors: Record<string, BatchError> } {
  const instances: InstanceConfig[] = [];
  const errors: Record<string, BatchError> = Object.create(null);

  for (const id of ids) {
    try {
      const instance = findInstance(id, config);
      if (!visible(instance, grant)) {
        errors[id] = {
          code: "TARGET_NOT_FOUND",
          message: `instance not found: ${id}`
        };
        continue;
      }

      const missing = missingSecretNames(instance, env);
      if (missing.length > 0) {
        console.warn(
          `instance ${id} is missing secrets: ${missing.join(", ")}`
        );
        errors[id] = {
          code: "CONFIG_ERROR",
          message: "Missing required secret"
        };
        continue;
      }

      instances.push(instance);
    } catch (error) {
      if (error instanceof GatewayError) {
        errors[id] = { code: error.code, message: error.message };
      } else {
        console.warn(
          `failed to resolve target ${id}:`,
          error instanceof Error ? error.message : String(error)
        );
        errors[id] = { code: "INTERNAL_ERROR", message: "Internal error" };
      }
    }
  }

  return { instances, errors };
}
