import { GatewayError } from "./errors";
import { isValidId } from "./ids";

export const MAX_TARGETS = 20;

// target 大小写不敏感，支持逗号分隔，校验后去重并限制数量
export function normalizeTargets(values: string[]): string[] {
  const targets: string[] = [];
  for (const value of values) {
    for (const part of value.split(",")) {
      const target = part.trim().toLowerCase();
      if (target.length > 0) targets.push(target);
    }
  }

  // 先校验格式，避免任意字符串进入错误聚合的 key
  for (const target of targets) {
    if (!isValidId(target)) {
      throw new GatewayError(
        "BAD_REQUEST",
        "target must match [a-z0-9][a-z0-9_-]{0,62}",
        400
      );
    }
  }

  const unique = Array.from(new Set(targets));

  // 一个请求最多解析这么多个实例，避免单次请求扇出过多上游调用
  if (unique.length > MAX_TARGETS) {
    throw new GatewayError(
      "BAD_REQUEST",
      `too many targets: max ${MAX_TARGETS}`,
      400
    );
  }

  return unique;
}
