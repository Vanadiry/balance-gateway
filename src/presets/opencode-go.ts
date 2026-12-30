import { bearerHeaders } from "../auth/bearer";
import { buildUrl } from "../request";
import type { Preset, UnifiedWindow } from "../types";
import {
  asRecord,
  parseJsonObject,
  readNumber,
  readString,
  remainingRatio
} from "./types";

function parseWindow(
  usage: Record<string, unknown>,
  name: string
): UnifiedWindow {
  const value = asRecord(usage[name], `usage.${name}`);
  return {
    balance: remainingRatio(readNumber(value.percent, `usage.${name}.percent`)),
    resetsAt: readString(value.resetsAt, `usage.${name}.resetsAt`)
  };
}

export const opencodeGo: Preset = {
  name: "opencode-go",
  secretSlots: ["token"],

  build({ secrets }) {
    return {
      method: "GET",
      url: buildUrl("https://opencode.ai/inference/go/v1/usage"),
      headers: bearerHeaders(secrets.token)
    };
  },

  parse(body) {
    const root = parseJsonObject(body);
    const usage = asRecord(root.usage, "usage");
    const rolling = parseWindow(usage, "rolling");
    const weekly = parseWindow(usage, "weekly");
    const monthly = parseWindow(usage, "monthly");

    return {
      kind: "quota",
      balance: monthly.balance,
      detail: { rolling, weekly, monthly }
    };
  }
};
