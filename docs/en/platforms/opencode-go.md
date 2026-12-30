# OpenCode Go

> This document is machine-translated from the Chinese version and may contain inaccuracies.

[简体中文](../../platforms/opencode-go.md)

Authentication: API Key, Bearer  
Upstream endpoint: `https://opencode.ai/inference/go/v1/usage`

## Create an API Key

1. Open the [OpenCode Console](https://opencode.ai/console)
2. In the sidebar, go to the API Keys page under API
3. Click Create API Key and choose a name such as `balance-gateway`
4. In the expiration and model permissions section, choose Custom
5. Set Billing to Read only and all other permissions to None
6. Create and copy the key

## Environment Variables

```text
OPENCODE_GO_KEY=your OpenCode Go API key
```

## Unified Response

OpenCode Go returns a quota balance:

```jsonc
{
  "kind": "quota",
  "balance": 0.62, // Remaining ratio of the monthly window
  "detail": {
    "rolling": { // 5-hour window
      "balance": 1, // Remaining ratio, 0 to 1
      "resetsAt": "2026-12-29T19:07:54.000Z" // Reset time, ISO 8601 UTC
    },
    "weekly": { // Weekly window
      "balance": 0.37,
      "resetsAt": "2027-01-04T00:00:00.000Z"
    },
    "monthly": { // Monthly window
      "balance": 0.62,
      "resetsAt": "2027-01-29T09:02:35.000Z"
    }
  }
}
```

Unified endpoint value: `<instance-id>.balance`, or `opencode-go.balance` in the default configuration.

## Raw Response

`/v1/balance/raw` returns the upstream `usage` object, where `percent` is the used percentage and `status` is `ok` or `rate-limited`.
