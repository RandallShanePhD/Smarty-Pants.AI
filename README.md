# Smarty-Pants.AI
Connection templates and example agents for Smarty-Pants.AI sub-50ms URL threat detection.
# Smarty-Pants.AI — Connection Templates & Example Agents

Sub-50ms malicious URL detection—MCP configs, REST examples, and sample AI agents for **Smarty-Pants.AI**[cite: 1].

Instead of relying solely on slow, reactive blocklists, Smarty-Pants.AI evaluates URLs and behavioral/network signals to return structured, machine-readable verdicts and plain-English reasoning—helping both human teams and autonomous AI agents avoid malicious links before clicking[cite: 1].

## Getting an API Key

1. Sign up for a free account at **[smarty-pants.ai](https://smarty-pants.ai)** and generate an API key from your dashboard.
2. Start on the free tier with **1,000 free scans/month** (no credit card required)[cite: 1].
3. Export your key in your local shell environment:

```bash
export SMARTY_PANTS_API_KEY="your-smarty-pants-api-key"
```

## CURL Quick Start 

```bash
curl -sS -X POST "[https://smarty-pants.io/scan](https://smarty-pants.io/scan)" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${SMARTY_PANTS_API_KEY}" \
  -d '{
    "url": "[https://example-suspicious-login.com](https://example-suspicious-login.com)"
  }'
```


Please reach out with any issues: ops@smarty-pants.ai
