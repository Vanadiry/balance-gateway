# DeepSeek

[English](../en/platforms/deepseek.md)

认证方式：API Key，Bearer  
上游端点：`https://api.deepseek.com/user/balance`  

## 创建有额度限制的 API

1. 登录 DeepSeek 开放平台项目页：<https://platform.deepseek.com/projects>
2. 创建一个项目，名称自定，例如 `balance-gateway`
3. 进入项目设置页，启用项目月消费额度，并设置为 1 元
4. 进入 API Keys 页：<https://platform.deepseek.com/api_keys>
5. 选中刚才创建的项目，并创建 API Keys

## 环境变量与取值

```text
DEEPSEEK_KEY=你的项目 API Key
```

统一接口取值：`<实例 id>.balance`，默认配置下为 `deepseek.balance`  
原始响应取值：`balance_infos[0].total_balance`
