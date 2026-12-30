# DeepSeek

> This document is machine-translated from the Chinese version and may contain inaccuracies.

[简体中文](../../platforms/deepseek.md)

Authentication: API Key, Bearer  
Upstream endpoint: `https://api.deepseek.com/user/balance`  

## Create a Quota-Limited API Key

1. Sign in to the DeepSeek platform projects page: <https://platform.deepseek.com/projects>
2. Create a project, with any name such as `balance-gateway`
3. Open the project settings page, enable the project monthly spending limit and set it to 1 CNY
4. Go to the API Keys page: <https://platform.deepseek.com/api_keys>
5. Select the project you just created and create an API key

## Environment Variables and Value Paths

```text
DEEPSEEK_KEY=your project API key
```

Unified endpoint value: `<instance-id>.balance`, or `deepseek.balance` in the default configuration  
Raw response value: `balance_infos[0].total_balance`
