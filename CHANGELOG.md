# Changelog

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

- 移除 `CONFIG` 环境变量
- 移除未使用的 `label`、`fetchedAt`、`contentType` 字段和脱敏模块

## [v0.1.0] - 2026-12-06

### Added

- 初始的认证管线、实例配置、查询路由和 CI
