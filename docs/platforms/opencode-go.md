# OpenCode Go

[English](../en/platforms/opencode-go.md)

认证方式：API Key，Bearer  
上游端点：`https://opencode.ai/inference/go/v1/usage`

## 创建 API Key

1. 打开 [OpenCode 控制台](https://opencode.ai/console)
2. 在侧栏进入 API 下的 API Keys 页面
3. 点击创建 API 密钥，名称自定，例如 `balance-gateway`
4. 在显示过期时间、模型权限部分，选择自定义
5. 将“账单”设为“只读”，其他权限全部设为“无”
6. 创建并复制密钥

## 环境变量

```text
OPENCODE_GO_KEY=你的 OpenCode Go API Key
```

## 统一返回

OpenCode Go 返回配额类余额：

```jsonc
{
  "kind": "quota",
  "balance": 0.62, // 月窗口剩余比例
  "detail": {
    "rolling": { // 5 小时窗口
      "balance": 1, // 剩余比例，范围 0 到 1
      "resetsAt": "2026-12-29T19:07:54.000Z" // 重置时间，ISO 8601 UTC
    },
    "weekly": { // 周窗口
      "balance": 0.37,
      "resetsAt": "2027-01-04T00:00:00.000Z"
    },
    "monthly": { // 月窗口
      "balance": 0.62,
      "resetsAt": "2027-01-29T09:02:35.000Z"
    }
  }
}
```

统一接口取值：`<实例 id>.balance`，默认配置下为 `opencode-go.balance`。

## 原始响应

`/v1/balance/raw` 返回上游响应中的 `usage` 对象，`percent` 为已用百分比，`status` 为 `ok` 或 `rate-limited`。
