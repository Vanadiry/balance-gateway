# 配置

`config.json` 控制程序如何发出查询请求。  
已经默认配置了一些实例，你可以直接使用，参见[快速开始](guide.md)。

## 实例

每个实例描述一个上游请求。示例：

```jsonc
{
  "instances": [
    {
      "id": "ark", // 唯一 ID，用于 target 指定
      "endpoint": "https://billing.volcengineapi.com/", // 上游地址
      "query": { // URL 查询参数
          "Action": "QueryBalanceAcct",
          "Version": "2022-01-01"
      },
      "auth": { // 签名方式和凭据
        "scheme": "hmac-sha256-sigv4",
        "accessKey": "{{ARK_AK}}", // 引用 Worker Secret
        "secretKey": "{{ARK_SK}}",
        "region": "cn-beijing",
        "service": "billing"
      }
    }
  ]
}
```

这段配置会由程序签名，并发出下述请求（以 curl 展示）：

```bash
curl "https://billing.volcengineapi.com/?Action=QueryBalanceAcct&Version=2022-01-01" \
  -H "X-Date: 20261206T120000Z" \
  -H "Authorization: HMAC-SHA256 Credential=<ARK_AK>/..., SignedHeaders=host;x-date, Signature=<...>"
```

### 字段

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 实例 ID，`target` 用它。小写字母、数字和 `-`，最长 63 |
| `endpoint` | 是 | 上游完整地址，必须 https；`allowPrivate` 为 true 时可用 http |
| `method` | 否 | `GET` 或 `POST`，默认 `GET` |
| `query` | 否 | URL 查询参数，值可用 `{{NAME}}` |
| `headers` | 否 | 请求头，值可用 `{{NAME}}` |
| `body` | 否 | POST 请求体，可用 `{{NAME}}` |
| `auth` | 是 | 认证方案，见下 |
| `timeoutMs` | 否 | 上游超时毫秒，默认 8000 |
| `enabled` | 否 | `false` 时保留配置但拒绝查询，返回 `DISABLED` |
| `allowPrivate` | 否 | 允许 http 和私网地址，仅本地调试用 |

`{{NAME}}` 引用 Worker Secret 或本地 `.dev.vars` 里的同名变量。  
对于引用了但没有配置的实例视为关闭，查询返回 `DISABLED`，不会请求上游。

### 认证方案

| 方案 | 用途 | 参数 |
| --- | --- | --- |
| `static-headers` | 固定请求头 | `headers` |
| `bearer` | `Authorization: Bearer <token>` | `token`；可选 `header`、`prefix` |
| `rpc-hmac-sha1` | RPC 风格 HMAC-SHA1 | `accessKey`、`secretKey`；可选参数名覆盖 |
| `hmac-sha256-sigv4` | SigV4 风格 HMAC-SHA256 | `accessKey`、`secretKey`、`region`、`service` |

平台示例：

- [火山引擎](platforms/volcengine.md)：`hmac-sha256-sigv4`
- [阿里云](platforms/aliyun.md)：`rpc-hmac-sha1`
- [DeepSeek](platforms/bearer.md)：`bearer`

### 限流

默认滚动 60 秒时间内，每个 `GATEWAY_TOKEN` 允许发出 10 次请求：

```json
{
  "rateLimit": {
    "limit": 10,
    "windowSeconds": 60,
    "enabled": false // 若要关闭限流，仅填写此项
  }
}
```

`RATE_LIMITER` 绑定缺失或 Durable Object 异常时，网关会放行请求。

### 访问令牌

`GATEWAY_TOKEN` 适合单个客户端。多个客户端时改用 `ACCESS_TOKENS`。  
值为 JSON 数据，依旧使用“密钥”配置项：

```json
[
  { "name": "app1", "token": "随机字符串", "allow": ["ark", "ali"] },
  { "name": "app2", "token": "另一字符串", "allow": ["*"] }
]
```

`allow` 控制这个令牌允许查询哪些实例。  
不写或 `"*"` 或 `["*"]` 表示全部；空数组视为配置错误，不会放行。

配置 `ACCESS_TOKENS` 后，`GATEWAY_TOKEN` 不再生效。  
限流按 `name` 独立计算。

## 重新部署

如果你修改了 `config.json`，或者更新了项目，你需要重新部署。  
通常情况下，Cloudflare 会自动部署。如果没有触发，需要前往 Workers 控制台手动部署。
