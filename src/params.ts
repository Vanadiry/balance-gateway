import { GatewayError } from "./errors";
import { isValidId } from "./ids";

export const MAX_TARGETS = 20;

// target 大小写不敏感，支持逗号分隔，边解析边校验和去重
export function normalizeTargets(values: string[]): string[] {
  const seen = new Set<string>();
  for (const value of values) {
    for (const part of value.split(",")) {
      const target = part.trim().toLowerCase();
      if (target.length === 0) continue;

      if (!isValidId(target)) {
        throw new GatewayError(
          "BAD_REQUEST",
          "target must match [a-z0-9][a-z0-9_-]{0,62}",
          400
        );
      }

      seen.add(target);
      if (seen.size > MAX_TARGETS) {
        throw new GatewayError(
          "BAD_REQUEST",
          `too many targets: max ${MAX_TARGETS}`,
          400
        );
      }
    }
  }
  return Array.from(seen);
}
