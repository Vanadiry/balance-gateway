# 贡献指南

[English](docs/en/CONTRIBUTING.md)

感谢你使用本项目。  
如发现漏洞，或需要新的功能，请提出 Issue。若要提交 PR，请先阅读本指南。

## 环境

需要 Node `^20.19` 或 `>=22.12`，以及 pnpm 12。

```bash
pnpm install
cp .dev.vars.example .dev.vars
pnpm dev
```

本地开发时，程序读取 `.dev.vars` 中的 Key，用于替代生产环境的 Worker Secret。  
获取各个平台的 Key，以及配置程序，请查看 doc 目录下相关文档。

请勿提交你的 `.dev.vars`。

## PR

如需添加新的预设或默认配置，需要在 PR 中附带上游供应商的文档链接，并确保你实际测试通过。  
提交前，需确保测试通过。

预设负责该平台的请求构造、签名和响应解析，签名算法与通用工具放在内部模块。  
新增平台时在 `src/presets/` 添加预设并登记到注册表，同时更新 `config.schema.json`、默认配置和平台文档。

## 安全

如有安全漏洞，请使用 GitHub 漏洞报告。  
不要在 Issue 等公开位置发送你的 API Key。

## 许可证

项目使用 AGPL-3.0-only。提交 PR 即表示同意你的贡献按同一许可证发布。
