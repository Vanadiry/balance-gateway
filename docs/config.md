# 配置

[English](en/config.md)

`config.json` 控制实例、限流和访问令牌。每个实例绑定一个内置预设。  
修改配置后需要重新部署。

## 实例

每个实例声明预设和预设所需的密钥名称。示例：

```jsonc
{
  "rateLimit": { "limit": 10, "windowSeconds": 60 },
  "instances": [
    { "id": "deepseek", "preset": "deepseek", "secrets": { "token": "DEEPSEEK_KEY" } },
    { "id": "ark", "preset": "ark", "secrets": { "accessKey": "ARK_AK", "secretKey": "ARK_SK" } }
  ]
}
```

### 字段

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | 是 | 实例 ID，客户端用它作为 `target` |
| `preset` | 是 | 预设名称，见下表 |
| `secrets` | 是 | 预设密钥槽位到 Worker Secret 名称的映射 |

`id` 只能包含小写字母、数字、下划线和连字符，首字符为小写字母或数字，最长 63。`_errors` 是保留字，不能作为 `id`。

### 预设

| `preset` | 密钥槽位 | 默认实例 | 说明 |
| --- | --- | --- | --- |
| `deepseek` | `token` | `deepseek` | DeepSeek 余额 |
| `glm` | `token` | `glm` | 智谱余额 |
| `ark` | `accessKey`、`secretKey` | `ark` | 火山引擎余额 |
| `ali` | `accessKey`、`secretKey` | `ali` | 阿里云余额 |
| `opencode-go` | `token` | `opencode-go` | OpenCode Go 套餐额度 |

### 密钥

`secrets` 的值是 Worker Secret 或本地 `.dev.vars` 中的变量名。  
预设需要的槽位必须在 `secrets` 中全部声明，没有默认密钥名，也没有回退。  
同一预设可以配置多个实例，每个实例使用不同的 `id` 和密钥名称。

配置缺少必需槽位时，配置校验失败，返回 `CONFIG_ERROR`。  
槽位已声明但对应 Worker Secret 缺失或为空时，该实例查询返回 `CONFIG_ERROR`。

## 限流

默认滚动 60 秒内，每个 `GATEWAY_TOKEN` 允许 10 次请求：

```json
{
  "rateLimit": { "limit": 10, "windowSeconds": 60, "enabled": false }
}
```

`RATE_LIMITER` 绑定缺失或 Durable Object 异常时，网关会放行请求。

## 访问令牌

单个客户端使用 `GATEWAY_TOKEN`，多个客户端改用 `ACCESS_TOKENS`。  
`ACCESS_TOKENS` 的值是 JSON 数组，写入 Worker Secret：

```json
[
  { "name": "app1", "token": "随机字符串", "allow": ["ark", "ali"] },
  { "name": "app2", "token": "另一字符串", "allow": ["*"] }
]
```

`allow` 控制令牌允许查询的实例。不写、写 `"*"` 或写 `["*"]` 表示全部；空数组视为配置错误，不会放行。  
配置 `ACCESS_TOKENS` 后，`GATEWAY_TOKEN` 不再生效。  
限流按 `name` 独立计算。
