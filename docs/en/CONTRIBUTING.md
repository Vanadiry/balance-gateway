# Contributing

> This document is machine-translated from the Chinese version and may contain inaccuracies.

[简体中文](../../CONTRIBUTING.md)

Thank you for using this project.  
If you find a bug or need a new feature, please open an issue. If you want to submit a PR, read this guide first.

## Environment

Requires Node `^20.19` or `>=22.12`, and pnpm 12.

```bash
pnpm install
cp .dev.vars.example .dev.vars
pnpm dev
```

During local development, the program reads keys from `.dev.vars`, which replaces Worker Secrets in production.  
For keys of each platform and configuration, see the related documents under the doc directory.

Do not commit your `.dev.vars`.

## PR

To add a new preset or default configuration, include the upstream provider's documentation link in the PR and make sure you have tested it against the real service.  
Before submitting, make sure the tests pass.

A preset handles request construction, signing and response parsing for its platform, while signing algorithms and shared utilities live in internal modules.  
To add a platform, add a preset under `src/presets/` and register it, then update `config.schema.json`, the default configuration and the platform documentation.

## Security

For security vulnerabilities, please use GitHub vulnerability reporting.  
Do not send your API keys in issues or other public places.

## License

This project is licensed under AGPL-3.0-only. Submitting a PR means you agree that your contribution is released under the same license.
