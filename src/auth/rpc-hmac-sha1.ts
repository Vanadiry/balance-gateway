const DEFAULT_ACCESS_KEY_PARAM = "AccessKeyId";
const DEFAULT_FORMAT_PARAM = "Format";
const DEFAULT_NONCE_PARAM = "SignatureNonce";
const DEFAULT_SIGNATURE_PARAM = "Signature";
const DEFAULT_TIMESTAMP_PARAM = "Timestamp";
const SIGNATURE_METHOD = "HMAC-SHA1";
const SIGNATURE_VERSION = "1.0";

export interface RpcSignInput {
  method: string;
  params: Record<string, string>;
  accessKeyId: string;
  accessKeySecret: string;
  timestamp: string;
  nonce: string;
  format?: string;
  timestampParam?: string;
  nonceParam?: string;
  signatureParam?: string;
  accessKeyParam?: string;
  formatParam?: string;
}

// 阿里云 RPC 签名要求的 percent-encode，比 encodeURIComponent 多编码 !'()*
export function percentEncode(value: string): string {
  return encodeURIComponent(value)
    .replace(
      /[!'()*]/g,
      (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`
    )
    .replace(/%7E/g, "~");
}

export function canonicalQuery(params: Record<string, string>): string {
  return Object.keys(params)
    .sort()
    .map((key) => `${percentEncode(key)}=${percentEncode(params[key])}`)
    .join("&");
}

async function hmacSha1Base64(key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(key),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    new TextEncoder().encode(message)
  );
  const bytes = new Uint8Array(signature);
  return btoa(String.fromCharCode(...bytes));
}

export async function signRpcHmacSha1(
  input: RpcSignInput
): Promise<Record<string, string>> {
  const signatureParam = input.signatureParam ?? DEFAULT_SIGNATURE_PARAM;
  const params: Record<string, string> = { ...input.params };
  delete params[signatureParam];

  params[input.accessKeyParam ?? DEFAULT_ACCESS_KEY_PARAM] = input.accessKeyId;
  params.SignatureMethod = SIGNATURE_METHOD;
  params.SignatureVersion = SIGNATURE_VERSION;
  params[input.timestampParam ?? DEFAULT_TIMESTAMP_PARAM] = input.timestamp;
  params[input.nonceParam ?? DEFAULT_NONCE_PARAM] = input.nonce;
  if (input.format !== undefined) {
    params[input.formatParam ?? DEFAULT_FORMAT_PARAM] = input.format;
  }

  const canonical = canonicalQuery(params);
  const stringToSign = `${input.method.toUpperCase()}&${percentEncode("/")}&${percentEncode(canonical)}`;
  const signature = await hmacSha1Base64(
    `${input.accessKeySecret}&`,
    stringToSign
  );

  return { ...params, [signatureParam]: signature };
}
