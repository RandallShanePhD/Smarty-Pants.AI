# Smarty-Pants.AI — Agentic Malicious URL & Phishing Detection MCP Server

Sub-millisecond to sub-50ms **malicious URL detection**, **phishing link scanning**, and **agentic URL threat intelligence** for AI workflows, security teams, and developers.

Instead of relying solely on slow, reactive blocklists, **Smarty-Pants.AI** evaluates URLs across hundreds of latent signals—including content, redirects, certificates, and behavior—using a bespoke decision model to return calibrated risk scores, categories, and plain-English reasoning before anyone or any autonomous agent clicks a link.

## Why Smarty-Pants.AI

* **Zero-day & proactive detection:** Catch brand-new phishing kits and malicious domains hours before traditional blocklists catch up.
* **Low-latency verdicts:** REST API averages **1.28ms** per URL and the hosted MCP server averages **4.37ms** per URL, with streaming support for deeper agent investigations.
* **Machine-readable & explainable:** Every verdict ships with structured probabilities/risk scores and clear evidence that human analysts and AI agents can act on directly.
* **Built for scale:** Supports single URL checks, batch scanning (`/batch` up to 100 URLs or `scan_urls` via MCP), webhooks, and high-availability production pipelines.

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

* **`scan_url`**: Scan a single URL for phishing or malware risk (`url`, plus an optional `temperature` decision threshold from `0.0` to `1.0` where higher is stricter).
* **`scan_urls`**: Scan multiple URLs in a single request (`urls`, plus an optional `temperature` decision threshold from `0.0` to `1.0`).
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
  "threshold": 0.6,
  "source": "model"
}
```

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