import { bearerHeaders } from "../auth/bearer";
import { buildUrl } from "../request";
import type { Preset } from "../types";
import { asRecord, parseJsonObject, readNumber } from "./types";

export const glm: Preset = {
  name: "glm",
  secretSlots: ["token"],

  build({ secrets }) {
    return {
      method: "GET",
      url: buildUrl(
        "https://open.bigmodel.cn/api/biz/account/query-customer-account-report"
      ),
      headers: bearerHeaders(secrets.token)
    };
  },

  parse(body) {
    const root = parseJsonObject(body);
    const data = asRecord(root.data, "data");
    return {
      kind: "money",
      balance: readNumber(data.availableBalance, "data.availableBalance")
    };
  }
};
