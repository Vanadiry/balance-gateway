import type { Adapter, InstanceKind } from "../types";
import { customHttp } from "./custom-http";

// 未注册的 kind 会返回 CONFIG_ERROR，用于尚未接入的预设
export const adapters: Partial<Record<InstanceKind, Adapter>> = {
    custom: customHttp,
};
