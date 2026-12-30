# Configuration

> This document is machine-translated from the Chinese version and may contain inaccuracies.

[简体中文](../config.md)

`config.json` controls instances and rate limiting. Each instance binds to a built-in preset.  
Access tokens are configured through Worker Secrets. Redeploy after changing the configuration.

## Instances

Each instance declares a preset and the secret names that preset needs. Example:

```jsonc
{
  "rateLimit": { "limit": 10, "windowSeconds": 60 },
  "instances": [
    { "id": "deepseek", "preset": "deepseek", "secrets": { "token": "DEEPSEEK_KEY" } },
    { "id": "ark", "preset": "ark", "secrets": { "accessKey": "ARK_AK", "secretKey": "ARK_SK" } }
  ]
}
```

### Fields

| Field | Required | Description |
| --- | --- | --- |
| `id` | Yes | Instance ID, used by clients as `target` |
| `preset` | Yes | Preset name, see the table below |
| `secrets` | Yes | Mapping from preset secret slots to Worker Secret names |

`id` can contain lowercase letters, digits, underscores and hyphens, must start with a lowercase letter or digit, and can be at most 63 characters long. `_errors` is reserved and cannot be used as an `id`.

### Presets

| `preset` | Secret slots | Default instance | Description |
| --- | --- | --- | --- |
| `deepseek` | `token` | `deepseek` | DeepSeek balance |
| `glm` | `token` | `glm` | Zhipu balance |
| `ark` | `accessKey`, `secretKey` | `ark` | Volcengine balance |
| `ali` | `accessKey`, `secretKey` | `ali` | Alibaba Cloud balance |
| `opencode-go` | `token` | `opencode-go` | OpenCode Go quota |

### Secrets

Values in `secrets` are variable names from Worker Secrets, must start with a letter or underscore, and contain only letters, digits and underscores.  
`GATEWAY_TOKEN`, `ACCESS_TOKENS` and `RATE_LIMITER` are reserved names and cannot be used.  
Every slot a preset needs must be declared in `secrets`, with no default secret name and no fallback.  
The same preset can be configured for multiple instances, each with a different `id` and secret names.

A missing required slot fails configuration validation and returns `CONFIG_ERROR`.  
When a slot is declared but the corresponding Worker Secret is missing or empty, queries for that instance return `CONFIG_ERROR`.

## Rate Limiting

By default each `GATEWAY_TOKEN` can make 10 requests within a rolling 60 seconds:

```json
{
  "rateLimit": { "limit": 10, "windowSeconds": 60, "enabled": false }
}
```

When the `RATE_LIMITER` binding is missing or the Durable Object fails, the gateway allows requests through.

## Access Tokens

Use `GATEWAY_TOKEN` for a single client, or `ACCESS_TOKENS` for multiple clients.  
`ACCESS_TOKENS` is a JSON array stored in a Worker Secret (do not put it in config!):

```json
[
  { "name": "app1", "token": "random-string", "allow": ["ark", "ali"] },
  { "name": "app2", "token": "another-string", "allow": ["*"] }
]
```

`name` must be non-empty and unique.  
`allow` controls which instances a token can query. Omitting it, writing only `"*"`, or writing `["*"]` allows all instances.  
When `ACCESS_TOKENS` is configured, `GATEWAY_TOKEN` no longer takes effect.  
Rate limits are counted independently by `name`.
