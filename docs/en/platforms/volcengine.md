# Volcengine

> This document is machine-translated from the Chinese version and may contain inaccuracies.

[简体中文](../../platforms/volcengine.md)

Authentication: IAM user AK/SK, `hmac-sha256-sigv4`  
Upstream endpoint: `https://billing.volcengineapi.com/`

## Create an IAM User

1. Open the access control user management page: <https://console.volcengine.com/iam/identitymanage/user>
2. Create a user, for example `balance`
3. Choose programmatic access as the access method
4. Save the displayed AccessKey ID and Secret AccessKey, which are the AK and SK

## Grant Read-Only Billing Permissions

1. Open the permissions page for that user
2. Add a permission and choose a system preset policy
3. Search for and check `BillingCenterReadOnlyAccess`
4. Confirm the authorization

## Environment Variables and Value Paths

```text
ARK_AK=your AccessKey ID
ARK_SK=your Secret AccessKey
```

Unified endpoint value: `<instance-id>.balance`, or `ark.balance` in the default configuration  
Raw response value: `Result.AvailableBalance`
