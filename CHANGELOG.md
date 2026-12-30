# Changelog

## [v2.0.1] - 2026-12-30

### Fixed

- POST 请求体为 null 或格式不合法时返回 400
- 鉴权失败请求计入限流
- 配置校验拒绝 null 字段、未知字段、非法密钥名和混合通配授权
- 缺少密钥和上游异常不再向响应暴露内部名称或错误信息
- 无权限实例与不存在实例返回相同错误
- 限制请求体大小并提前拒绝超量 target
- 健康检查在配置损坏时返回错误
- 上游请求不再跟随重定向

### Changed

- 缺失 Worker Secret 时返回通用错误信息
- `/v1/balance` 的限流键改为令牌前缀，鉴权失败按来源独立限流

## [v2.0.0] - 2026-12-30

> 本次变更了配置文件格式，请重读[配置](docs/config.md)文档并重写配置文件

### Breaking Changes

- `/v1/balance` 改为返回统一余额格式，原始响应迁移至 `/v1/balance/raw`
- `config.json` 仅支持预设实例，移除自定义配置
- 实例 ID 格式改为 `^[a-z0-9][a-z0-9_-]{0,62}$`

### Added

- 统一余额格式支持金额类 `money` 与配额类 `quota`
- 新增 `opencode-go` 预设与默认实例
- target 支持逗号分隔、大小写不敏感，POST 支持逗号分隔字符串
- 新增 `PARSE_ERROR` 错误码
- 优化 DeepSeek API key 文档

### Removed

- 移除自定义认证方案配置

## [v1.0.0] - 2026-12-06

### Added

- 统一余额查询接口 `/v1/balance`，支持 GET 和 POST，按实例 ID 聚合返回
- 认证方案：`static-headers`、`bearer`、`rpc-hmac-sha1`、`hmac-sha256-sigv4`
- 配置驱动的实例定义，内置 DeepSeek、智谱、火山引擎、阿里云
- 滚动窗口限流
- 按实例授权的 `ACCESS_TOKENS` 多客户端令牌
- `/healthz` 健康检查

### Changed

- 配置只读仓库里的 `config.json`
- 响应结构统一为 `{"<id>": 上游响应, "_errors": {...}}`
- 单个请求最多 20 个 target，重复的自动合并
- 网关令牌和客户端令牌比对前裁剪首尾空白
- 空授权数组改为配置错误，不再放行全部
- 新增快速开始、配置说明、平台接入和贡献指南

### Fixed

- 上游响应超过 64KB 时中断读取，不再先完整缓冲
- 校验 target 格式，避免特殊键进入错误聚合
- 限流绑定缺失或 Durable Object 异常时打印一次告警
- 非 2xx 的上游响应体不再被丢弃

### Removed

- 移除未使用的 `label`、`fetchedAt`、`contentType` 字段和脱敏模块

## [v0.1.0] - 2026-12-06

### Added

- 初始的认证管线、实例配置、查询路由和 CI
