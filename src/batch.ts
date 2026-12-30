import { envelope } from "./envelope";
import { GatewayError } from "./errors";
import { getPreset } from "./presets/index";
import type {
  ErrorCode,
  GatewayConfig,
  QueryResult,
  RawResponse,
  UnifiedBalance
} from "./types";

export interface BatchError {
  code: ErrorCode;
  message: string;
  status?: number;
}

export interface BatchResult {
  data: Record<string, unknown>;
  errors: Record<string, BatchError>;
}

// raw 接口把任何完成的上游响应原样放进实例 ID 下，包括 4xx 和 5xx
export function collectResults(results: QueryResult[]): BatchResult {
  const data: Record<string, unknown> = Object.create(null);
  const errors: Record<string, BatchError> = Object.create(null);

  for (const result of results) {
    if (!result.ok) {
      errors[result.instance] = {
        code: result.error.code,
        message: result.error.message
      };
      continue;
    }

    Object.assign(data, envelope(result.instance, result.response));

    const status = result.response.status;
    if (status < 200 || status >= 300) {
      errors[result.instance] = {
        code: "UPSTREAM_ERROR",
        message: `Upstream HTTP ${status}`,
        status
      };
    }
  }

  return { data, errors };
}

function parseResponse(
  instanceId: string,
  config: GatewayConfig,
  response: RawResponse
): { data?: UnifiedBalance; error?: BatchError } {
  const status = response.status;
  if (status < 200 || status >= 300) {
    return {
      error: {
        code: "UPSTREAM_ERROR",
        message: `Upstream HTTP ${status}`,
        status
      }
    };
  }

  const instance = config.instances.find((item) => item.id === instanceId);
  const preset = instance ? getPreset(instance.preset) : undefined;
  if (!preset) {
    return {
      error: {
        code: "CONFIG_ERROR",
        message: `unknown preset: ${instance?.preset ?? instanceId}`
      }
    };
  }

  try {
    return { data: preset.parse(response.body) };
  } catch (error) {
    if (error instanceof GatewayError) {
      return { error: { code: error.code, message: error.message } };
    }
    console.warn(
      `failed to parse response for ${instanceId}:`,
      error instanceof Error ? error.message : String(error)
    );
    return {
      error: {
        code: "PARSE_ERROR",
        message: "Failed to parse upstream response"
      }
    };
  }
}

// 统一接口把 2xx 响应按预设解析为统一格式
export function collectUnifiedResults(
  results: QueryResult[],
  config: GatewayConfig
): BatchResult {
  const data: Record<string, unknown> = Object.create(null);
  const errors: Record<string, BatchError> = Object.create(null);

  for (const result of results) {
    if (!result.ok) {
      errors[result.instance] = {
        code: result.error.code,
        message: result.error.message
      };
      continue;
    }

    const parsed = parseResponse(result.instance, config, result.response);
    if (parsed.error) {
      errors[result.instance] = parsed.error;
    } else if (parsed.data) {
      data[result.instance] = parsed.data;
    }
  }

  return { data, errors };
}
