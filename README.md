# Smarty-Pants.AI — Agentic Malicious URL & Phishing Detection MCP Server

Sub-millisecond to sub-5ms **malicious URL detection**, **phishing link scanning**, and **agentic URL threat intelligence** for AI workflows, security teams, and developers.

Instead of relying solely on slow, reactive blocklists, **Smarty-Pants.AI** evaluates 88 latent signals in each URL—including its structure, wording, brand names, host, and domain popularity—using a bespoke decision model to return a calibrated risk score and a malicious-or-not verdict before anyone or any autonomous agent clicks a link.

A scan never opens the URL, so it does not check page content, redirects, or certificates.

## Why Smarty-Pants.AI

* **Zero-day & proactive detection:** Catch brand-new phishing kits and malicious domains hours before traditional blocklists catch up.
* **Low-latency verdicts:** REST API averages **1.28ms** per URL and the hosted MCP server averages **4.37ms** per URL.
* **Machine-readable:** Every verdict is structured JSON with the probability, the decision threshold, and whether the model or a list rule decided, so human analysts and AI agents can act on it directly.
* **Built for scale:** Supports single URL checks, batch scanning (`/batch` up to 100 URLs or `scan_urls` via MCP) and high-availability production pipelines.

## Getting an API Key

1. Sign up for a free account at **[smarty-pants.ai](https://smarty-pants.ai)** and generate an API key from your dashboard.
2. Start on the free tier with **1,000 free scans/month** (no credit card required).
3. Export your key in your local shell environment:

```bash
export SMARTY_PANTS_API_KEY="your-smarty-pants-api-key"
```

## cURL Quick Start

```bash
curl -sS -X POST "https://smarty-pants.io/scan" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${SMARTY_PANTS_API_KEY}" \
  -d '{
    "url": "https://example-suspicious-login.com"
  }'
```

## Connecting via MCP

Connect MCP-compatible clients (such as Claude, Gemini, Cursor, or VS Code) directly to the hosted Smarty-Pants.AI MCP server at **`https://smarty-pants.io/mcp`** using your `X-API-Key` header.


### Available MCP Tools

* **`scan_url`**: Scan a single URL for phishing or malware risk (`url`, plus an optional `temperature` block threshold from `0.0` to `1.0`; a lower value flags more URLs, a higher value flags fewer).
* **`scan_urls`**: Scan multiple URLs in a single request (`urls`, plus the same optional `temperature`).
* **`get_usage`**: Retrieve account monthly usage and remaining plan allowance for a given `year` and `month`.

### MCP Client Configuration Example

Add the remote MCP server with your API key header in your client's MCP configuration:

```json
{
  "mcpServers": {
    "smarty-pants-ai": {
      "url": "https://smarty-pants.io/mcp",
      "headers": {
        "X-API-Key": "${SMARTY_PANTS_API_KEY}"
      }
    }
  }
}
```

### Cursor Plugin and Cline

This repository is also a Cursor plugin: `.cursor-plugin/plugin.json` describes it and `.mcp.json` holds the server connection. It reads your key from `SMARTY_PANTS_API_KEY`, and no key is stored here.

For Cline, ask it to follow [`llms-install.md`](llms-install.md).

### Claude Code Plugin

The [`smarty-pants` plugin](plugins/smarty-pants) checks each link before Claude Code's web fetch tool, or a supported browser tool, opens it. If a link is flagged, Claude Code asks you first. Unlike an MCP tool, it doesn't depend on the model choosing to run it.

```bash
claude plugin marketplace add RandallShanePhD/Smarty-Pants.AI
```

```bash
claude plugin install smarty-pants@smarty-pants-ai
```

## Connecting via REST API

Call the REST API directly from any HTTP client, backend service, email gateway, or SOC pipeline using `https://smarty-pants.io` and your `X-API-Key` header.

### Single URL Scan (`POST /scan`)

```bash
curl -sS -X POST "https://smarty-pants.io/scan" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${SMARTY_PANTS_API_KEY}" \
  -d '{
    "url": "http://evil.co/1"
  }'
```

Example JSON response:

```json
{
  "url": "http://evil.co/1",
  "probability": 0.987787,
  "malicious_percent": 98.78,
  "is_malicious": true,
  "action": "block",
  "threshold": 0.95,
  "warn_threshold": 0.8,
  "source": "model"
}
```

Follow `action`: `block` means don't open the link, `warn` means ask a person first, and `allow` means no risk was flagged. `is_malicious` is true only for `block`.

### Batch URL Scan (`POST /batch`)

Scan up to 100 URLs in a single call:

```bash
curl -sS -X POST "https://smarty-pants.io/batch" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${SMARTY_PANTS_API_KEY}" \
  -d '{
    "urls": [
      "https://example.com",
      "http://evil.co/1"
    ]
  }'
```

## Links & Support

* **Website & Docs:** [https://smarty-pants.ai](https://smarty-pants.ai)
* **Support:** `ops@smarty-pants.ai`
