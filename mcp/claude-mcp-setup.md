# Attaching the SmartyPants MCP server to Claude

This guide shows how to connect Claude to the SmartyPants MCP server.

| Setting | Value |
| --- | --- |
| Server URL | `https://smarty-pants.io/mcp` |
| Transport | Streamable HTTP (stateless) |
| Authentication | Sign in with your SmartyPants email and password, or send your API key: `Authorization: Bearer <key>` or `X-API-Key: <key>` |
| Tools | `scan_url`, `scan_urls`, `get_usage` |

## Which Claude should I use?

| Claude surface | Sign in | API key | How |
| --- | --- | --- | --- |
| **Claude Code** | Yes | Yes | `claude mcp add --transport http ...`, then `claude mcp login`, or add `--header ...` |
| **Claude.ai web / Claude Desktop (connectors UI)** | Yes | Yes | Add a custom connector and sign in, or choose **API key** and paste the key |
| **Claude Desktop (fallback)** | No | Yes | Run the local `mcp-remote` bridge from `claude_desktop_config.json` |
| **Claude mobile** | Follows the claude.ai connector | Follows the claude.ai connector | Same connector as web |

## Before you start

- A SmartyPants account. Sign in with its email and password, or use its active
  **24-character API key**.
- The account's plan must have scans left this month. Every URL scanned counts against
  the account's monthly allowance.
- The server must be reachable at `https://smarty-pants.io/mcp` over public HTTPS.
  Claude.ai and the Claude Desktop connector connect **from Anthropic's cloud**,
  so a private/tailnet-only address will not work. The public endpoint is fine.

---

## Option 1: Claude Code (recommended for developers)

Claude Code supports remote HTTP MCP servers, sign-in, and static request headers
directly.

### Add it and sign in

```bash
claude mcp add --transport http smartypants --scope user https://smarty-pants.io/mcp
claude mcp login smartypants
```

Your browser opens a SmartyPants page. Enter your SmartyPants email and password
there, then click **Approve**. You can also sign in from `/mcp` inside a session.

### Add it with an API key

```bash
claude mcp add --transport http smartypants https://smarty-pants.io/mcp \
  --header "Authorization: Bearer YOUR_API_KEY"
```

Use `--scope user` to make it available in every project, or `--scope project`
to write a shareable `.mcp.json` in the repo (default is local/current project):

```bash
claude mcp add --transport http smartypants --scope user \
  https://smarty-pants.io/mcp \
  --header "Authorization: Bearer YOUR_API_KEY"
```

Check it:

```bash
claude mcp list
# or, inside a Claude Code session:
/mcp
```

Remove it:

```bash
claude mcp remove smartypants
```

### Add it with `.mcp.json`

If you prefer a file (for example, project scope shared with a team), use
environment-variable expansion so the key is not committed:

```json
{
  "mcpServers": {
    "smartypants": {
      "type": "http",
      "url": "https://smarty-pants.io/mcp",
      "headers": {
        "Authorization": "Bearer ${SMARTYPANTS_API_KEY}"
      }
    }
  }
}
```

Then export the key in your shell (and in the environment Claude Code runs in):

```bash
export SMARTYPANTS_API_KEY="your-24-character-key"
```

Notes:

- `"type": "http"` is required. An entry with a `url` but no `type` is treated as
  a stdio server and skipped. `"streamable-http"` is accepted as an alias.
- `${VAR}` and `${VAR:-default}` expansion works in `command`, `args`, `env`,
  `url`, and `headers`.
- Do not name the variable after one of Claude Code's own credentials (such as
  `ANTHROPIC_API_KEY`); those read as empty in remote `url`/`headers`. Use a
  distinct name like `SMARTYPANTS_API_KEY`.

### Use it in Claude Code

Start `claude`, run `/mcp` to confirm the server is connected, then ask:

> Scan https://secure-login-verify.bank.tk/account with SmartyPants.

---

## Option 2: Claude.ai and Claude Desktop (custom connector)

Use this for the web app, desktop app, and mobile. Connectors added on your
account follow you across those surfaces.

### Sign in (recommended)

1. If you already have a SmartyPants connector that uses an API key, remove it
   first.
2. Click **Plugins** in the left sidebar, then choose **Add → Add custom
   connector**. If your sidebar shows **Customize** instead, open
   **Customize → Connectors** first.
3. Enter `https://smarty-pants.io/mcp` as the server URL and name it
   `SmartyPants`.
4. For the sign-in method, keep **OAuth**. If you see boxes for a client ID and
   secret, leave them blank. Click **Add**.
5. When Claude shows **Connect**, click it. A SmartyPants page opens in your
   browser. Enter your SmartyPants email and password there, then click
   **Approve**.
6. In a chat, click **+ → Connectors**, turn on **SmartyPants**, and allow the
   tool calls.

You enter your password only on `smarty-pants.io`. Claude never sees your
password or your API key. On Team and Enterprise plans, an Owner adds the
connector once and each member signs in with their own SmartyPants account.

### Use an API key instead

1. Click **Plugins** in the left sidebar. If your sidebar shows **Customize**
   instead, open **Customize → Connectors**.
2. Choose **Add → Add custom connector**.
3. Set:
   - **Name:** `SmartyPants`
   - **MCP server URL:** `https://smarty-pants.io/mcp`
4. For the sign-in method, choose **API key** and paste your 24-character key.
5. Under **Send as**, choose **Authorization: Bearer**. Claude adds the word
   `Bearer` for you, so enter the key alone.

   If your dialog has no **API key** choice, choose **No sign-in**, open
   **Request headers** (it may be under **Advanced**), and add:
   - **Header:** `Authorization`
   - **Value:** `Bearer YOUR_API_KEY` — include the word `Bearer` and the space
   - **Required:** on

   Or use the `X-API-Key` header with just the key as the value.
6. Save and connect.
7. In a chat, click **+ → Connectors**, turn on **SmartyPants**, and allow the
   tool calls.

Important caveats for API keys:

- If your dialog offers **API key**, do not choose **No sign-in**: that hides the
  place to enter a header.
- On Team and Enterprise plans, an Owner adds the connector for the organization.
- A connector's request header is a **single stored credential**. If several
  people share one organization connector, they all share one API key and one
  usage allowance. For per-person usage, have each person sign in instead.
- Authentication settings cannot be edited after the connector is added. To
  change the key, remove the connector and add it again.
- Claude rejects servers on `localhost` or private IPs because it connects from
  its own cloud. `https://smarty-pants.io/mcp` is public and works.
- Claude gives a tool call about **150,000 characters** of output and **240
  seconds**; keep batches modest.

---

## Option 3: Claude Desktop via `mcp-remote` (static-header fallback)

If you cannot add a custom connector, Claude Desktop can still reach the
remote server through the `mcp-remote` bridge. The bridge runs locally and
forwards requests (and the header) to `https://smarty-pants.io/mcp`.

1. Install **Node.js 18 or newer** (`npx --version` should work).
2. Open **Settings → Developer → Edit Config** in Claude Desktop, or edit:
   - macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - Windows: `%APPDATA%\Claude\claude_desktop_config.json`
3. Add this entry under `mcpServers`:

```json
{
  "mcpServers": {
    "smartypants": {
      "command": "npx",
      "args": [
        "-y", "mcp-remote",
        "https://smarty-pants.io/mcp",
        "--transport", "http-only",
        "--header", "Authorization:${SMARTYPANTS_AUTH}"
      ],
      "env": {
        "SMARTYPANTS_AUTH": "Bearer YOUR_API_KEY"
      }
    }
  }
}
```

4. Save, then **fully quit and reopen** Claude Desktop.

Notes:

- The `Authorization:${SMARTYPANTS_AUTH}` form (no space after the colon) avoids
  a Windows argument-escaping bug; the actual value in `env` may contain spaces.
- Keeping the key in `env` keeps it out of the process arguments. For stronger
  hygiene, write the header to a file and use
  `"--header-file", "/path/to/headers.txt"` instead.
- If `npx` is not found, use its absolute path in `command`.

---

## Verify the connection

**Claude Code:** `claude mcp list`, or `/mcp` inside a session.

**Claude.ai / Desktop:** a tools indicator appears in the chat input. Ask:

> What SmartyPants tools do you have?

You should see `scan_url`, `scan_urls`, and `get_usage`.

**Direct check (optional):**

```bash
curl -sS -X POST https://smarty-pants.io/mcp \
  -H "Authorization: Bearer $SMARTYPANTS_API_KEY" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"0"}}}'
```

A JSON-RPC result containing `smartypants` and its capabilities means the
endpoint and key were accepted.

---

## Using the tools

Ask Claude naturally:

- “Scan `https://secure-login-verify.bank.tk/account` for phishing.”
- “Scan these URLs and tell me which are malicious: …”
- “How many scans have I used this month?”

Result fields:

| Field | Meaning |
| --- | --- |
| `action` | What to do: `block`, `warn` (ask first) or `allow` |
| `is_malicious` | True only when the action is `block` |
| `probability` / `malicious_percent` | Model score |
| `threshold` | Block threshold used |
| `warn_threshold` | Score at which warnings start |
| `source` | `whitelist`, `blacklist`, or `model` |
| `matched_rule` | The list rule that matched, when applicable |

`scan_urls` sends a batch; each URL in the batch counts as one scan.
`get_usage` is read-only and does not consume the allowance.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Claude asks you to sign in again, or sign-in fails | The connection expired, or the password was reset or mistyped | Disconnect the connector and connect again; after several failed attempts, sign-in pauses for up to 15 minutes |
| `Authentication failed: missing API key` | No `Authorization` / `X-API-Key` header | Add the header; in the web connector choose **API key** |
| `Authentication failed: invalid API key` | Wrong key, revoked key, or key not found | Check the 24-character key and that the account is active |
| `401` / `403` | Malformed `Authorization` value | Enter `Bearer YOUR_API_KEY` with the space, or use `X-API-Key` |
| `429 Quota exceeded` | Monthly plan allowance reached | Upgrade the account plan or wait for the next UTC month |
| Connection closed / `444` | Wrong path, wrong host, or GeoIP block | Use exactly `https://smarty-pants.io/mcp`; no trailing slash |
| No **Request headers** in the connector dialog | **No sign-in** was chosen while **API key** is offered | Choose **API key** and paste the key there |
| Connector cannot reach the server | URL is localhost/private, or a redirect | Use the public HTTPS URL; the server must not redirect |
| `Invalid Host header` / `421` | Proxy forwarded an unexpected `Host` | Ensure NGINX sends `Host $host` and the value is in `SP_MCP_ALLOWED_HOSTS` |
| `Invalid Origin header` | A client sent an unlisted `Origin` | Add it to `SP_MCP_ALLOWED_ORIGINS` (for example `https://claude.ai,https://claude.com`) |
| Tools not visible in a chat | Connector not enabled for that conversation | Use **+ → Connectors** and turn on SmartyPants |
| Claude Code says “url but no type” | Missing `"type": "http"` | Add `"type": "http"` to the entry |
| `mcp-remote` fails to start | Old Node, `npx` not on PATH, or bad JSON | Install Node 18+, use the absolute `npx` path, validate the JSON, restart fully |
| Works in Claude Code but not web | Different auth paths | The web connector stores its own header; remove it and add it again with **API key** |

---

## Security and limits

- Use a per-account API key. Do not commit it; use environment expansion in
  `.mcp.json` and `env` in Desktop configs.
- Revoke and rotate a key if it leaks. Removing the connector or MCP entry does
  not revoke the key.
- The web connector’s request header is a fixed shared credential. Use sign-in
  when each person needs their own account.
- Resetting your SmartyPants password signs out every connected app.
- The MCP server does not cache scan results and does not retry POSTs, so usage
  is counted exactly once per scan request.
- Only `/mcp` is exposed publicly; `/health` and `/ready` are internal probes.
