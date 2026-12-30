# Alibaba Cloud (China)

> This document is machine-translated from the Chinese version and may contain inaccuracies.

[简体中文](../../platforms/aliyun.md)

Authentication: RAM user AK/SK, `rpc-hmac-sha1`  
Upstream endpoint: `https://business.aliyuncs.com/`

## Create a RAM User

1. Open the RAM user management page: <https://ram.console.aliyun.com/users>
2. Create a user, for example `balance`
3. Check the option to use permanent AccessKey access
4. Save the displayed AccessKey ID and AccessKey Secret, which are the AK and SK

## Grant Read-Only Billing Permissions

1. In the user list actions, choose to add a permission
2. Search for and check the system policy `AliyunBSSReadOnlyAccess`
3. Confirm the authorization

## Environment Variables and Value Paths

```text
ALI_AK=your AccessKey ID
ALI_SK=your AccessKey Secret
```

Unified endpoint value: `<instance-id>.balance`, or `ali.balance` in the default configuration  
Raw response value: `Data.AvailableAmount`
