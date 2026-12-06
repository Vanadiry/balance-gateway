# Bearer

这是使用 Bearer 的通用文档。下述平台使用 API Key 直接接入。

如果你的客户端支持本项目来代为查询余额，那么也一定支持直接接入供应商。  
除非你希望统一管理余额，否则还是建议你直接接入供应商。

## 平台

### DeepSeek

上游端点：`https://api.deepseek.com/user/balance`
取值路径：`deepseek.balance_infos[0].total_balance`
环境变量：`DEEPSEEK_KEY`

DeepSeek 的 Key 不能限制权限，前往 [API Key 管理](https://platform.deepseek.com/api_keys)页面创建即可。

### 智谱

上游端点：`https://open.bigmodel.cn/api/biz/account/query-customer-account-report`
取值路径：`glm.data.availableBalance`
环境变量：`GLM_KEY`

智谱的 Key 不能限制权限，前往 [API Key 管理](https://www.bigmodel.cn/apikey/platform)页面创建即可。  
对于 Coding Plan，可能无法正常查询余额。

## 常见错误

| 错误 | 原因 |
| --- | --- |
| DeepSeek 401 | API Key 写错、被删除，或不是这个账号的 key |
| 智谱 `code: 401`、HTTP 200 | Key 失效，需要客户端判断 `code` |
| 智谱 `availableBalance` 为 0 | 用的是 Coding Plan Key |
| `Missing secret: DEEPSEEK_KEY` | `.dev.vars` 或 Worker Secret 没有对应变量 |
