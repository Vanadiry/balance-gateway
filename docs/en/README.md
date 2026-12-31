# balance-gateway

> This document is machine-translated from the Chinese version and may contain inaccuracies.

[简体中文](../../README.md)

A multi-provider account balance gateway deployed on Cloudflare Workers.  
To use it, you need to deploy it yourself.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Vanadiry/balance-gateway)

Read the [Quick Start](guide.md) for deployment and [Configuration](config.md) for instance settings.

## Features

- Batch and single-instance queries
- Built-in DeepSeek, Zhipu, Volcengine, Alibaba Cloud and OpenCode Go
- Unified balance and raw response endpoints
- Multiple client tokens with per-instance permissions

### How it works

Clients send a gateway token to the Worker.  
The Worker reads the preset and secrets for the instance ID, builds and signs the request with the preset, and queries the upstream balance.  
`/v1/balance` returns the unified balance format, and `/v1/balance/raw` returns the upstream response as-is.

The project is designed to proxy requests and forward returned values, so it can do more than balance queries.  
But I would not recommend doing anything else, to avoid violating some providers' ToS.

## Background

Balance APIs across platforms use different authentication methods... I really do not like it.  
For example, Volcengine Ark and Alibaba Cloud require HMAC signatures, while my AI chat client only supports Bearer authentication.

So I built this.

## Contributing and License

Thank you for contributing to balance-gateway. Please read the [Contributing Guide](CONTRIBUTING.md).  
This repository is licensed under the [GNU Affero General Public License v3.0](../../LICENSE) (AGPL-3.0-only), and contributions submitted to balance-gateway are released under the same license by default.  

Copyright © 2026-2027 Vanadiry
