# 快速开始

[English](en/guide.md)

无论如何，都不要将你的任何 Key 发送到公开位置。

## 部署

为了方便后续操作，建议你事先登录 Cloudflare 和 GitHub。  
并根据 [GitHub integration](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/) 文档，将你上述两个账号互相关联。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Vanadiry/balance-gateway)

点击上面的按钮，或访问“[在 Cloudflare 部署](https://deploy.workers.cloudflare.com/?url=https://github.com/Vanadiry/balance-gateway)”，页面会转到 Cloudflare。

按照提示，选择你已经关联的 GitHub 账户。  
推荐勾选“创建专用 Git 存储库”，这会在你的 GitHub 创建一个仓库，这便于你修改配置。

填写 `GATEWAY_TOKEN`，后续客户端将通过它作为身份认证。此项可以随时修改。  
其他不需要处理，直接部署即可。

## 设置密钥

前往你的 Cloudflare Workers 控制台，选中刚才创建的 Worker，进入设置页面。

在“运行时变量和密钥”部分，选择“添加变量”。  
“密钥”为下述表格中“所需密钥”对应的名称。  
“值”为你供应商下发的 Key，需要勾选此行末尾的“密钥”选框。

<img src="guide.png" alt="密钥" height="300">

### 实例

默认附带了一些实例，无须修改 `config.json` 即可使用。  
建议你对每个平台单独创建一个只有费用权限的 Key。  
遇到没有收录的平台，欢迎[提 issue 或 PR](../CONTRIBUTING.md)。

| target | 平台/文档 | 所需密钥 |
| --- | --- | --- |
| `deepseek` | [DeepSeek](platforms/deepseek.md) | `DEEPSEEK_KEY` |
| `glm` | [智谱](platforms/glm.md) | `GLM_KEY` |
| `ark` | [火山引擎](platforms/volcengine.md) | `ARK_AK`、`ARK_SK` |
| `ali` | [阿里云](platforms/aliyun.md) | `ALI_AK`、`ALI_SK` |
| `opencode-go` | [OpenCode Go](platforms/opencode-go.md) | `OPENCODE_GO_KEY` |

### 绑定域名

由于 Worker 域名在中国大陆不易访问，推荐你绑定自己的域名。  
这是可选项。若要配置，请参考 Cloudflare 的域名绑定指南。

## 调用

`target` 取实例 `id`，可以用逗号分隔或重复传 `target` 参数，单次最多 20 个。

网关令牌 `GATEWAY_TOKEN` 支持以下传入方式：

- `X-Gateway-Token` 请求头：程序优先使用此项，推荐
- Bearer 认证：部分客户端会自动在这里带入模型 API 密钥，不推荐使用

### 接口

- `GET /v1/balance`、`POST /v1/balance`：返回统一余额格式
- `GET /v1/balance/raw`、`POST /v1/balance/raw`：原样返回上游响应
- `GET /healthz`：确认服务在线，不需要令牌

统一余额的 `kind` 为 `money` 或 `quota`。金额类示例：

```json
{
  "deepseek": { "kind": "money", "balance": 6.22 },
  "_errors": {}
}
```

配额类的 `balance` 与 `detail` 见 [OpenCode Go](platforms/opencode-go.md)。

### 客户端调用

以 Kelivo 为例，余额查询可以单独配置：

| 配置项 | 填写 |
| --- | --- |
| 获取账户余额 | 开启 |
| 余额 API 路径或完整网址 | `https://<你的地址>/v1/balance?target=<实例target>` |
| HTTP 方法 | `GET` |
| 自定义 Headers（Key） | `X-Gateway-Token` |
| 自定义 Headers（Value） | 刚才创建的 `GATEWAY_TOKEN` |
| 余额取值 | `<实例id>.balance`，例如 `deepseek.balance` |

### 程序调用

```bash
curl "https://<你的地址>/v1/balance?target=ark,ali" \
  -H "X-Gateway-Token: <GATEWAY_TOKEN>"
```

也支持 POST：

```bash
curl -X POST "https://<你的地址>/v1/balance" \
  -H "X-Gateway-Token: <GATEWAY_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"target":["ark","ali"]}'
```
