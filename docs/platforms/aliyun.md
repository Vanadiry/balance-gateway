# 阿里云（中国）

认证方式：RAM 用户的 AK/SK，`rpc-hmac-sha1`
上游端点：`https://api.deepseek.com/user/balance`

## 创建 RAM 用户

1. 打开 RAM 用户管理页：<https://ram.console.aliyun.com/users>
2. 创建用户，例如 `balance`
3. 勾选使用永久 AccessKey 访问
4. 保存显示的 AccessKey ID 和 AccessKey Secret，即 AK 和 SK

## 授予只读费用权限

1. 在用户列表的操作列选择新增授权
2. 搜索并勾选系统策略 `AliyunBSSReadOnlyAccess`
3. 确认授权

## 环境变量与取值

```text
ALI_AK=你的 AccessKey ID
ALI_SK=你的 AccessKey Secret
```

取值路径：`ali.Data.AvailableAmount`。

## 常见错误

| 错误 | 原因 |
| --- | --- |
| `NotAuthorized`、`NoPermission` | RAM 用户缺少 `AliyunBSSReadOnlyAccess` |
| `InvalidAccessKeyId.NotFound` | AK 写错，或不属于这个 RAM 用户 |
| `SignatureDoesNotMatch` | SK 写错，或签名参数不一致 |
| `AuthSiteFail` | 账号站点和 endpoint 不匹配 |
| `Missing secret: ALI_AK` | `.dev.vars` 或 Worker Secret 没有对应变量 |
