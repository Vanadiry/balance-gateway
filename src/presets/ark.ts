import { signSigV4 } from "../auth/hmac-sha256-sigv4";
import { buildUrl } from "../request";
import type { Preset } from "../types";
import { asRecord, parseJsonObject, readNumber } from "./types";

export const ark: Preset = {
  name: "ark",
  secretSlots: ["accessKey", "secretKey"],

  async build({ secrets, now }) {
    const url = buildUrl("https://billing.volcengineapi.com/", {
      Action: "QueryBalanceAcct",
      Version: "2022-01-01"
    });
    const signed = await signSigV4({
      method: "GET",
      url,
      headers: {},
      accessKeyId: secrets.accessKey!,
      secretKey: secrets.secretKey!,
      region: "cn-beijing",
      service: "billing",
      now
    });
    return {
      method: "GET",
      url,
      headers: signed.headers
    };
  },

  parse(body) {
    const root = parseJsonObject(body);
    const result = asRecord(root.Result, "Result");
    return {
      kind: "money",
      balance: readNumber(result.AvailableBalance, "Result.AvailableBalance")
    };
  }
};
