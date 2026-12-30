import { bearerHeaders } from "../auth/bearer";
import { buildUrl } from "../request";
import type { Preset } from "../types";
import { asRecord, parseError, parseJsonObject, readNumber } from "./types";

export const deepseek: Preset = {
  name: "deepseek",
  secretSlots: ["token"],

  build({ secrets }) {
    return {
      method: "GET",
      url: buildUrl("https://api.deepseek.com/user/balance"),
      headers: bearerHeaders(secrets.token)
    };
  },

  parse(body) {
    const root = parseJsonObject(body);
    const infos = root.balance_infos;
    if (!Array.isArray(infos) || infos.length === 0) {
      parseError("balance_infos is missing");
    }
    const first = asRecord(infos[0], "balance_infos[0]");
    return {
      kind: "money",
      balance: readNumber(first.total_balance, "balance_infos[0].total_balance")
    };
  }
};
