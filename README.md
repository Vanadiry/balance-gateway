# balance-gateway

多平台账号余额查询服务，在 Cloudflare Workers 部署。  
若要使用，你需要自行部署。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Vanadiry/balance-gateway)

## 功能

- 批量与单实例查询
- 多实例配置

### 运作方式

客户端携带网关令牌请求 Worker。  
Worker 根据实例 ID 读取对应凭据，计算签名，向平台查询余额并统一返回。

## 背景

各平台余额查询接口的认证方式不同...我很不喜欢。  
比如火山方舟和阿里云需要 HMAC 签名，而我的 AI Chat 客户端只能使用 Bearer 认证。

所以我做了这个。
