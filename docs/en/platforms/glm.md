# Zhipu

> This document is machine-translated from the Chinese version and may contain inaccuracies.

[简体中文](../../platforms/glm.md)

Authentication: API Key, Bearer  
Upstream endpoint: `https://open.bigmodel.cn/api/biz/account/query-customer-account-report`  

## Create an API Key

Zhipu keys cannot restrict permissions. Create one on the [API Key management](https://www.bigmodel.cn/apikey/platform) page.  
For Coding Plan, balance queries may not work.

## Environment Variables and Value Paths

```text
GLM_KEY=your API key
```

Unified endpoint value: `<instance-id>.balance`, or `glm.balance` in the default configuration  
Raw response value: `data.availableBalance`
