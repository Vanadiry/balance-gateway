# balance-gateway

多平台账号余额查询服务，在 Cloudflare Workers 部署。  
若要使用，你需要自行部署。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Vanadiry/balance-gateway)

请务必阅读[快速开始](docs/guide.md)来了解如何部署，实例配置见[配置](docs/config.md)。  
English: [README-EN](docs/README-EN.md)

## 功能

- 批量与单实例查询
- 内置 DeepSeek、智谱、火山引擎、阿里云、OpenCode Go
- 统一的余额与原始响应接口
- 多客户端令牌，可按实例授权

### 运作方式

客户端携带网关令牌请求 Worker。  
Worker 根据实例 ID 读取对应预设与密钥，按预设构造并签名请求，向上游查询余额。  
`/v1/balance` 返回统一余额格式，`/v1/balance/raw` 原样返回上游响应。

项目设计为代理请求并转发返回值，因此不止可以查询余额。  
但我不建议做别的，防止违反一些平台的 ToS。

## 背景

各平台余额查询接口的认证方式不同...我很不喜欢。  
比如火山方舟和阿里云需要 HMAC 签名，而我的 AI Chat 客户端只能使用 Bearer 认证。

所以我做了这个。

## 贡献和许可

感谢你愿意为 balance-gateway 贡献数据，请阅读[贡献指南](CONTRIBUTING.md)。  
本仓库内容使用 [GNU Affero General Public License v3.0](LICENSE) 许可（AGPL-3.0-only），为 balance-gateway 提交的贡献内容默认以相同协议发布。  

Copyright (C) 2026 Vanadiry
