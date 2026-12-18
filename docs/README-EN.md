# balance-gateway

> **Note**: This file is machine-translated and may lag behind the Chinese README.
> Because all preset providers are Chinese, their documentation is only available in Chinese.
> Treat the [Chinese README](../README.md) as the source of truth.

A multi-provider account balance gateway for Cloudflare Workers.  
You need to deploy it yourself.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Vanadiry/balance-gateway)

Read the [quick start](guide.md) first, and see [configuration](config.md) for instances.

## Features

- Batch and single-instance queries
- Instances, authentication schemes and rate limiting are all config-driven
- Multiple client tokens with per-instance permissions
- Built-in instances for DeepSeek, Zhipu, Volcengine and Alibaba Cloud

### How it works

Clients send a gateway token to the Worker.  
The Worker reads the credentials for the instance ID, signs the request, queries the provider and returns the results together.

The project is designed to proxy requests and forward the returned values, so it can do more than balance queries.  
But I would not recommend doing anything else, to avoid violating some providers' ToS.

## Background

Balance APIs differ in how they authenticate, and I really dislike it.  
Volcengine and Alibaba Cloud require HMAC signatures, while my AI chat client only supports Bearer authentication.

So I built this.

## Contributing and License

Thank you for contributing to balance-gateway. Please read [CONTRIBUTING](../CONTRIBUTING.md).  
This repository is licensed under the [GNU Affero General Public License v3.0](../LICENSE) (AGPL-3.0-only). Contributions submitted to balance-gateway are released under the same license.  

Copyright (C) 2026 Vanadiry
