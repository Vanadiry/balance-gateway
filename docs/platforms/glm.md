# 智谱

[English](../en/platforms/glm.md)

认证方式：API Key，Bearer  
上游端点：`https://open.bigmodel.cn/api/biz/account/query-customer-account-report`  

## 创建 API Key

智谱的 Key 不能限制权限，前往 [API Key 管理](https://www.bigmodel.cn/apikey/platform)页面创建即可。  
对于 Coding Plan，可能无法正常查询余额。

## 环境变量与取值

```text
GLM_KEY=你的 API Key
```

统一接口取值：`<实例 id>.balance`，默认配置下为 `glm.balance`  
原始响应取值：`data.availableBalance`
