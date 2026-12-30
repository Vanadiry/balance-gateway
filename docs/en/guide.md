# Quick Start

> This document is machine-translated from the Chinese version and may contain inaccuracies.

[简体中文](../guide.md)

In any case, do not send any of your keys to public places.

## Deploy

For convenience, sign in to Cloudflare and GitHub first.  
Then link the two accounts according to the [GitHub integration](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/) documentation.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Vanadiry/balance-gateway)

Click the button above, or open [Deploy to Cloudflare](https://deploy.workers.cloudflare.com/?url=https://github.com/Vanadiry/balance-gateway), and the page will redirect to Cloudflare.

Follow the prompts and select the GitHub account you linked.  
I recommend checking "Create a dedicated Git repository", which creates a repository on GitHub and makes it easier to edit the configuration.

Fill in `GATEWAY_TOKEN`, which clients will use for authentication. It can be changed at any time.  
Leave everything else unchanged and deploy.

## Set Secrets

Open your Cloudflare Workers console, select the Worker you just created, and open its settings page.

In the "Runtime variables and secrets" section, choose "Add variable".  
"Key" is the name listed under "Required secrets" in the table below.  
"Value" is the key issued by your provider, and you need to check the "Secret" option at the end of that row.

<img src="../guide.png" alt="Secrets" height="300">

### Instances

Some instances are included by default and can be used without editing `config.json`.  
I recommend creating a separate billing-only key for each platform.  
If a platform is not included, feel free to [open an issue or PR](CONTRIBUTING.md).

| target | Platform/Docs | Required secrets |
| --- | --- | --- |
| `deepseek` | [DeepSeek](platforms/deepseek.md) | `DEEPSEEK_KEY` |
| `glm` | [Zhipu](platforms/glm.md) | `GLM_KEY` |
| `ark` | [Volcengine](platforms/volcengine.md) | `ARK_AK`, `ARK_SK` |
| `ali` | [Alibaba Cloud](platforms/aliyun.md) | `ALI_AK`, `ALI_SK` |
| `opencode-go` | [OpenCode Go](platforms/opencode-go.md) | `OPENCODE_GO_KEY` |

### Bind a Custom Domain

Worker domains are difficult to access from mainland China, so binding your own domain is recommended.  
This is optional. To configure one, refer to Cloudflare's custom domain guide.

## Calling

`target` takes an instance `id`. Separate multiple targets with commas or repeat the `target` parameter, up to 20 per request.

The gateway token `GATEWAY_TOKEN` can be passed in the following ways:

- `X-Gateway-Token` header: preferred by the gateway
- Bearer authentication: some clients automatically put the model API key here, so it is not recommended

### Endpoints

- `GET /v1/balance`, `POST /v1/balance`: return the unified balance format
- `GET /v1/balance/raw`, `POST /v1/balance/raw`: return the upstream response as-is
- `GET /healthz`: check that the service is online, no token required

The `kind` of a unified balance is `money` or `quota`. Example for a money balance:

```json
{
  "deepseek": { "kind": "money", "balance": 6.22 },
  "_errors": {}
}
```

For the `balance` and `detail` fields of a quota balance, see [OpenCode Go](platforms/opencode-go.md).

### Client Setup

Using Kelivo as an example, balance queries can be configured separately:

| Setting | Value |
| --- | --- |
| Fetch account balance | Enabled |
| Balance API path or full URL | `https://<your-host>/v1/balance?target=<instance-target>` |
| HTTP method | `GET` |
| Custom header key | `X-Gateway-Token` |
| Custom header value | The `GATEWAY_TOKEN` you created earlier |
| Balance value path | `<instance-id>.balance`, for example `deepseek.balance` |

### Programmatic Calls

```bash
curl "https://<your-host>/v1/balance?target=ark,ali" \
  -H "X-Gateway-Token: <GATEWAY_TOKEN>"
```

POST is also supported:

```bash
curl -X POST "https://<your-host>/v1/balance" \
  -H "X-Gateway-Token: <GATEWAY_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"target":["ark","ali"]}'
```
