import { signRpcHmacSha1 } from "../auth/rpc-hmac-sha1";
import { buildUrl } from "../request";
import type { Preset } from "../types";
import { asRecord, parseJsonObject, readNumber } from "./types";

export const ali: Preset = {
  name: "ali",
  secretSlots: ["accessKey", "secretKey"],

  async build({ secrets, now }) {
    const url = buildUrl("https://business.aliyuncs.com/", {
      Action: "QueryAccountBalance",
      Version: "2017-12-14"
    });
    const params: Record<string, string> = {};
    for (const [name, value] of url.searchParams) {
      params[name] = value;
    }
    const signed = await signRpcHmacSha1({
      method: "GET",
      params,
      accessKeyId: secrets.accessKey!,
      accessKeySecret: secrets.secretKey!,
      timestamp: now.toISOString().replace(/\.\d{3}Z$/, "Z"),
      nonce: crypto.randomUUID(),
      format: "JSON"
    });
    for (const [name, value] of Object.entries(signed)) {
      url.searchParams.set(name, value);
    }
    return {
      method: "GET",
      url,
      headers: {}
    };
  },

  parse(body) {
    const root = parseJsonObject(body);
    const data = asRecord(root.Data, "Data");
    return {
      kind: "money",
      balance: readNumber(data.AvailableAmount, "Data.AvailableAmount")
    };
  }
};
