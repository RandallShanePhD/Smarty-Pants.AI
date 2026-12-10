# Attaching the SmartyPants MCP server to Gemini

This guide connects Gemini to the SmartyPants MCP server.

| Setting | Value |
| --- | --- |
| Server URL | `https://smarty-pants.io/mcp` |
| Transport | Streamable HTTP (stateless) |
| Authentication | `Authorization: Bearer <24-character API key>` or `X-API-Key: <key>` |
| Tools | `scan_url`, `scan_urls`, `get_usage` |

## Which Gemini surface should I use?

| Gemini surface | Works with a static API-key header? | How |
| --- | --- | --- |
| **Gemini CLI** | Yes | `gemini mcp add --transport http ... --header ...` |
| **Antigravity CLI / IDE / App** | Yes | `mcp_config.json` with `serverUrl` and `headers` |
| **Gemini API (Interactions API)** | Yes | `mcp_server` tool with `headers` |
| **Gemini app (consumer web/mobile)** | No — OAuth only | Needs an OAuth 2.1 front end |
| **Gemini Enterprise** | No — OAuth or no auth | Needs an OAuth 2.1 front end |

> On 18 June 2026 Google moved individual Gemini CLI users (free, Google AI
> Pro/Ultra) to **Antigravity CLI**. Gemini CLI still works with a Gemini API key
> or Gemini Code Assist Standard/Enterprise. If the `gemini` command is not
> available to you, use Antigravity or the Gemini API.

Before you start, have your SmartyPants API key ready. Every scan counts against
the account's monthly plan.

---

## Option 1: Gemini CLI (recommended for terminal users)

Gemini CLI supports remote MCP servers over Streamable HTTP with custom headers.

### Add the server

```bash
export SMARTYPANTS_API_KEY="your-24-character-key"

gemini mcp add --scope user --transport http \
  --header "Authorization: Bearer $SMARTYPANTS_API_KEY" \
  smartypants https://smarty-pants.io/mcp
```

- `--scope user` writes `~/.gemini/settings.json` so the server is available in
  every project. Omit it to write `.gemini/settings.json` in the current project.
- `--transport http` is required for Streamable HTTP. The default is `stdio`.
- `--trust` skips tool confirmations. Leave it off until you trust the server.
- Do not put underscores in the server name; `smartypants` is safe.

### Or edit `settings.json`

User scope: `~/.gemini/settings.json`; project scope: `.gemini/settings.json`.

```json
{
  "mcpServers": {
    "smartypants": {
      "httpUrl": "https://smarty-pants.io/mcp",
      "headers": {
        "Authorization": "Bearer ${SMARTYPANTS_API_KEY}"
      },
      "timeout": 120000
    }
  }
}
```

- `httpUrl` means Streamable HTTP. `url` means the older SSE transport, and
  `command` means a local stdio process. Use `httpUrl` here.
- `headers` applies to `url` and `httpUrl` servers.
- `timeout` is in milliseconds; the default is 600000 (10 minutes).
- `$VAR` and `${VAR}` expansion work in values.

### Verify and use

```bash
gemini mcp list
gemini
# inside the session:
/mcp
```

Ask:

> Scan `https://secure-login-verify.bank.tk/account` with SmartyPants.

If a tool needs approval, Gemini CLI asks before running it by default.

---

## Option 2: Antigravity CLI, IDE and App

Antigravity reads the same `mcpServers` schema in:

- Global: `~/.gemini/config/mcp_config.json`
- Workspace: `<workspace>/.agents/mcp_config.json`

Add this entry:

```json
{
  "mcpServers": {
    "smartypants": {
      "serverUrl": "https://smarty-pants.io/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_API_KEY"
      },
      "timeoutSeconds": 240
    }
  }
}
```

- Use `serverUrl` (or `url`). Antigravity does **not** support `httpUrl` or the
  legacy SSE transport for remote servers.
- `headers` is where the API key goes.
- `timeoutSeconds` applies to tool calls; the default is 180 seconds.
- `enabledTools` / `disabledTools` can restrict which tools are exposed.

Start the CLI and check the connection:

```bash
agy
/mcp list
```

The Antigravity App and IDE read the same schema, so the server is available
there too.

---

## Option 3: Gemini API (Interactions API)

The Interactions API can call a remote MCP server directly. Supply the server
URL and authentication headers in the `mcp_server` tool.

### Python

```python
import os

from google import genai

client = genai.Client()

interaction = client.interactions.create(
    model="gemini-2.5-flash",
    input="Scan https://example.com for phishing.",
    tools=[
        {
            "type": "mcp_server",
            "name": "smartypants",
            "url": "https://smarty-pants.io/mcp",
            "headers": {
                "Authorization": f"Bearer {os.environ['SMARTYPANTS_API_KEY']}"
            },
        }
    ],
)

print(interaction.output_text)
```

### REST

```bash
curl -X POST "https://generativelanguage.googleapis.com/v1beta/interactions" \
  -H "x-goog-api-key: $GEMINI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "gemini-2.5-flash",
    "input": "Scan https://example.com for phishing.",
    "tools": [{
      "type": "mcp_server",
      "name": "smartypants",
      "url": "https://smarty-pants.io/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_API_KEY"
      }
    }]
  }'
```

Notes:

- Remote MCP only supports Streamable HTTP; SSE servers are not supported.
- MCP server names must not contain `-`; use `smartypants` or another
  underscore-free name.
- `headers` are sent with every request to the server. Keep the key in an
  environment variable, not in source control.
- Use `allowed_tools` if you want to restrict the model, for example:

  ```json
  "allowed_tools": [
    {"mode": "auto", "tools": ["scan_url", "scan_urls", "get_usage"]}
  ]
  ```

- The Interactions API is the current interface for remote MCP. The older
  `generateContent` API does not provide this remote MCP tool.
- Some Gemini API docs still list remote MCP as unsupported on Gemini 3 models.
  Use a model documented for remote MCP (the examples above use
  `gemini-2.5-flash`) if a Gemini 3 call rejects the `mcp_server` tool.

---

## Option 4: Gemini app and Gemini Enterprise (OAuth required)

These surfaces currently authenticate MCP servers with **OAuth**, not a static
API key:

- **Gemini app:** `gemini.google.com` → **Settings → Connected Apps → Custom
  apps → Add a custom app**. Enter `https://smarty-pants.io/mcp`. If the server
  does not support Dynamic Client Registration, Gemini asks for an OAuth client
  ID and secret. Custom apps currently require a personal Google Account, age
  18+, US location, English, and **Keep Activity** on. They are added on the web
  and then work in the mobile app.
- **Gemini Enterprise:** an administrator adds the server as a custom MCP data
  store. It supports Streamable HTTP and authenticates with OAuth 2.0 or no
  authentication; API-key headers are not accepted.

Because the SmartyPants MCP server currently uses a static API key, these
surfaces cannot connect directly. To use them, put an **OAuth 2.1 front end** in
front of the MCP server that:

1. Signs the user in with OAuth (PKCE, DCR or CIMD as required).
2. Maps that user to their SmartyPants API key.
3. Injects `Authorization: Bearer <key>` on the upstream MCP request.

Without per-user mapping, everyone who connects shares one SmartyPants key and
one quota. Prefer Gemini CLI, Antigravity, or the Gemini API until OAuth support
exists.

Gemini Apps Developer Mode (`gemini.google.com/devmode`) is useful for testing a
custom MCP app and its tool schemas, but it also uses OAuth for authenticated
servers.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `401` / `Authentication failed` | Missing or malformed header | Send `Authorization: Bearer <key>` with the space |
| `invalid API key` | Key is wrong, revoked, or inactive | Check the 24-character key and account status |
| `429 Quota exceeded` | Monthly plan allowance reached | Upgrade the plan or wait for the next UTC month |
| Gemini CLI does not connect | Wrong transport key | Use `httpUrl`, not `url`, and `--transport http` |
| Gemini CLI ignores the header | Header flag missing | Add `--header "Authorization: Bearer $SMARTYPANTS_API_KEY"` |
| Antigravity does not connect | Used `httpUrl` | Use `serverUrl` (or `url`) instead |
| Tool name error in Gemini CLI | Underscore in server name | Rename the server without underscores |
| Every tool asks for approval | `trust` is off | Approve, or set `"trust": true` after reviewing the tools |
| Gemini app has no API-key field | OAuth-only surface | Use Gemini CLI/Antigravity/API, or add an OAuth front end |
| `Invalid Host header` | Proxy forwarded an unexpected `Host` | Ensure `smarty-pants.io` is in `SP_MCP_ALLOWED_HOSTS` |

---

## Security and usage

- Use a per-account API key. Do not commit it; `$VAR` / `${VAR}` expansion keeps
  it out of `settings.json`.
- Antigravity and Gemini CLI may store the header value in their config if you
  write it literally. Prefer environment references or restrict the file
  permissions.
- Every `scan_url` and every URL in `scan_urls` counts as one scan against the
  account's monthly plan. `get_usage` is read-only.
- Revoke and rotate a leaked key. Removing the MCP entry does not revoke it.

---

## References

- Gemini CLI configuration: <https://geminicli.com/docs/reference/configuration>
- Antigravity MCP configuration: <https://antigravity.google/docs/mcp>
- Gemini API function calling and MCP: <https://ai.google.dev/gemini-api/docs/function-calling>
