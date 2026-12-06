# 火山引擎

认证方式：IAM 用户的 AK/SK，`hmac-sha256-sigv4`
上游端点：`https://api.deepseek.com/user/balance`

## 创建 IAM 用户

1. 打开访问控制用户管理页：<https://console.volcengine.com/iam/identitymanage/user>
2. 创建用户，例如 `balance`
3. 访问方式选择编程访问
4. 保存显示的 AccessKey ID 和 Secret AccessKey，即 AK 和 SK

## 授予只读费用权限

1. 进入该用户的权限页面
2. 添加权限，选择系统预设策略
3. 搜索并勾选 `BillingCenterReadOnlyAccess`
4. 确认授权

## 环境变量与取值

```text
ARK_AK=你的 AccessKey ID
ARK_SK=你的 Secret AccessKey
```

取值路径：`ark.Result.AvailableBalance`。

## 常见错误

| 错误 | 原因 |
| --- | --- |
| `InvalidAccessKey` | AK 不存在，或不属于这个 IAM 用户 |
| `SignatureDoesNotMatch` | SK、region、service 或签名参数不一致 |
| `NoPermission` | IAM 用户缺少 `BillingCenterReadOnlyAccess` |
| `Missing secret: ARK_AK` | `.dev.vars` 或 Worker Secret 没有对应变量 |
