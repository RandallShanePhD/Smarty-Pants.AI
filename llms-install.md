# Installing Smarty-Pants.AI (instructions for Cline and other AI agents)

This is a hosted remote MCP server. There is nothing to clone, build or run locally.

1. Ask the user for their Smarty-Pants.AI API key (24 characters). If they don't have one, send them to https://smarty-pants.ai to create a free account and key. Never make up a key.
2. Add this entry under `mcpServers` in `cline_mcp_settings.json`, keeping any existing servers. Replace `YOUR_API_KEY` with the user's key:

```json
{
  "mcpServers": {
    "smarty-pants-ai": {
      "type": "streamableHttp",
      "url": "https://smarty-pants.io/mcp",
      "headers": {
        "X-API-Key": "YOUR_API_KEY"
      }
    }
  }
}
```

Use the URL exactly as shown, with no trailing slash. Keep `"type": "streamableHttp"`, because Cline otherwise falls back to the older SSE transport.

3. Check the connection: the server should list `scan_url`, `scan_urls` and `get_usage`. Call `get_usage`, which confirms the key works and does not use up a scan.

Keep the key out of source control.
