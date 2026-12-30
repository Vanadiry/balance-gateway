# 阿里云（中国）

[English](../en/platforms/aliyun.md)

认证方式：RAM 用户的 AK/SK，`rpc-hmac-sha1`  
上游端点：`https://business.aliyuncs.com/`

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

统一接口取值：`<实例 id>.balance`，默认配置下为 `ali.balance`  
原始响应取值：`Data.AvailableAmount`
