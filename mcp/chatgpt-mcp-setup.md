# Attaching the SmartyPants MCP server to ChatGPT

This guide connects ChatGPT to the SmartyPants MCP server.

| Setting | Value |
| --- | --- |
| Server URL | `https://smarty-pants.io/mcp` |
| Transport | Streamable HTTP (stateless) |
| Authentication | Sign in (ChatGPT web), or `Authorization: Bearer <24-character API key>` or `X-API-Key: <key>` |
| Tools | `scan_url`, `scan_urls`, `get_usage` |

## Which ChatGPT surface should I use?

| ChatGPT surface | Works with a static API-key header? | How |
| --- | --- | --- |
| **ChatGPT desktop app** | Yes | Settings → MCP servers, or `~/.codex/config.toml` |
| **Codex CLI / IDE extension** | Yes | `~/.codex/config.toml` or `codex mcp add` |
| **ChatGPT web (Plugins)** | No, sign in instead | Add a custom MCP server and sign in (Option 3) |
| **OpenAI Responses API** | Yes | `mcp` tool with `headers` |
| **OpenAI Agents SDK** | Yes | `MCPServerStreamableHttp` with `headers` |

**ChatGPT on the web cannot send a fixed API-key header.** Sign in with your
SmartyPants email and password there instead. The desktop app and Codex use your
API key.

Have your SmartyPants API key ready before you start, or your email and password
for ChatGPT web. Every scan counts against
the account's monthly plan.

---

## Option 1: ChatGPT desktop app (recommended for most users)

The ChatGPT desktop app, Codex CLI, and the Codex IDE extension share the same
configuration file: `~/.codex/config.toml` (`%USERPROFILE%\.codex\config.toml`
on Windows).

### Add through the app

1. Open **Settings → MCP servers** and select **Add server**.
2. Enter these details:
   - Name: `smartypants`
   - Transport: **Streamable HTTP**
   - URL: `https://smarty-pants.io/mcp`
   - Authentication: **Bearer token**, value: your SmartyPants API key
3. Save, then select **Restart**.
4. Type `/mcp` in the composer to confirm the server and its tools are listed.

If your version has no token field, use the config file below.

### Add through `config.toml`

```toml
[mcp_servers.smartypants]
url = "https://smarty-pants.io/mcp"
bearer_token_env_var = "SMARTYPANTS_API_KEY"
tool_timeout_sec = 240
```

`bearer_token_env_var` tells Codex to read the environment variable and send
`Authorization: Bearer <token>`. Store only the raw key in the variable; Codex
adds the `Bearer ` prefix.

> GUI apps on macOS do not inherit your shell environment. If the desktop app
> cannot see `SMARTYPANTS_API_KEY`, either set it with
> `launchctl setenv SMARTYPANTS_API_KEY "your-key"` and restart the app, or use
> `http_headers` instead.

### Direct header alternatives

```toml
[mcp_servers.smartypants]
url = "https://smarty-pants.io/mcp"
http_headers = { "Authorization" = "Bearer YOUR_API_KEY" }
tool_timeout_sec = 240
```

```toml
[mcp_servers.smartypants]
url = "https://smarty-pants.io/mcp"
env_http_headers = { "Authorization" = "SMARTYPANTS_AUTH" }
tool_timeout_sec = 240
```

With `env_http_headers`, the environment variable contains the **entire header
value**, including `Bearer `:

```bash
export SMARTYPANTS_AUTH="Bearer your-24-character-key"
```

- `http_headers` stores the key in plaintext in `config.toml`. If you use it,
  run `chmod 600 ~/.codex/config.toml`.
- `env_http_headers` keeps the key out of the file, but the value must include
  `Bearer ` because Codex sends it verbatim.
- `tool_timeout_sec` defaults to 60 seconds. Scans can be slower; 240 seconds is
  a safer ceiling.
- `enabled_tools` / `disabled_tools` can restrict the exposed tools.
- `startup_timeout_sec` controls how long Codex waits for the server to start.

### Verify

```bash
codex mcp list
codex
# inside the session:
/mcp
```

Ask:

> Scan `https://secure-login-verify.bank.tk/account` with SmartyPants.

Codex may ask you to approve tool calls. The SmartyPants tools are not annotated
as read-only, so approve `scan_url`, `scan_urls`, or `get_usage` when prompted.
Each URL in a `scan_urls` call counts as one scan.

---

## Option 2: Codex CLI

Codex CLI reads and writes the same `~/.codex/config.toml`.

```bash
export SMARTYPANTS_API_KEY="your-24-character-key"

codex mcp add smartypants \
  --url https://smarty-pants.io/mcp \
  --bearer-token-env-var SMARTYPANTS_API_KEY

codex mcp list
codex
# /mcp
```

Useful commands:

```bash
codex mcp list          # list configured servers
codex mcp get smartypants
codex mcp remove smartypants
```

For a one-off session, you can also set the env var inline:

```bash
SMARTYPANTS_API_KEY="your-key" codex
```

If you use a static header instead of a bearer-token env var, add the
`[mcp_servers.smartypants]` block from Option 1 directly to `config.toml`.

---

## Option 3: ChatGPT web (Plugins), with sign-in

1. In a web browser, open `chatgpt.com/plugins`, click **+**, then choose
   **Add custom MCP server**.
2. Name it `SmartyPants` and enter `https://smarty-pants.io/mcp` as the server
   URL.
3. For authentication, choose **OAuth**. Leave any client ID and secret boxes
   blank.
4. Read the notice, select **I understand and want to continue**, then choose
   **Create as a plugin**.
5. Install the plugin. When ChatGPT asks you to connect, a SmartyPants page
   opens. Enter your SmartyPants email and password there, then click
   **Approve**.
6. Start a new chat, type `@`, choose **SmartyPants**, and ask it to scan a link.

You enter your password only on `smarty-pants.io`. ChatGPT never sees your
password or your API key.

Other web-plugin notes:

- Custom MCP servers on ChatGPT web are web-only, not available in the mobile
  apps.
- Availability depends on the plan and workspace. Business and Enterprise
  workspaces can use the full tool set; Pro is more limited. Workspace admins
  can disable custom connectors.
- ChatGPT web cannot reach `localhost` or a private address. The server must be
  publicly reachable over HTTPS, which `https://smarty-pants.io/mcp` is.

---

## Option 4: OpenAI Responses API (developer)

The Responses API can call a remote MCP server directly. Pass the SmartyPants
key in `headers`:

```python
import os

from openai import OpenAI

client = OpenAI()

response = client.responses.create(
    model="gpt-5",
    tools=[
        {
            "type": "mcp",
            "server_label": "smartypants",
            "server_url": "https://smarty-pants.io/mcp",
            "headers": {
                "Authorization": f"Bearer {os.environ['SMARTYPANTS_API_KEY']}"
            },
            "require_approval": "never",
        }
    ],
    input="Scan https://example.com for phishing.",
)

print(response.output_text)
```

Notes:

- `headers` are sent to the MCP server on each request. `authorization` is an
  alternative field for a bearer or OAuth token.
- Header values are not stored by OpenAI; send them on every request.
- `require_approval` can be `"never"`, `"always"`, or a per-tool policy. Use
  `"always"` if you want a human to approve scans.
- `allowed_tools` can restrict the model to `scan_url`, `scan_urls`, or
  `get_usage`.
- The server must be publicly reachable over HTTPS.
- Use a current model that supports the MCP tool; adjust `model` as needed.

---

## Option 5: OpenAI Agents SDK (developer)

```python
import os

from agents import Agent, Runner
from agents.mcp import MCPServerStreamableHttp

server = MCPServerStreamableHttp(
    name="smartypants",
    params={
        "url": "https://smarty-pants.io/mcp",
        "headers": {
            "Authorization": f"Bearer {os.environ['SMARTYPANTS_API_KEY']}"
        },
    },
)

async with server:
    agent = Agent(name="Threat checker", mcp_servers=[server])
    result = await Runner.run(agent, "Scan https://example.com for phishing.")
    print(result.final_output)
```

The exact `MCPServerStreamableHttp` parameters vary by Agents SDK version; check
the installed SDK if your version expects `url` and `headers` directly instead of
a `params` mapping.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `401` / `Authentication failed` | Missing or malformed header | Send `Authorization: Bearer <key>` with the space |
| `invalid API key` | Key is wrong, revoked, or inactive | Check the 24-character key and account status |
| `429 Quota exceeded` | Monthly plan allowance reached | Upgrade the plan or wait for the next UTC month |
| Desktop app has no token field | Older UI | Use `~/.codex/config.toml` with `bearer_token_env_var` or `http_headers` |
| Desktop app ignores the env var | GUI did not inherit the shell environment | Use `launchctl setenv` / `setx`, or `http_headers` |
| `bearer_token_env_var` sends a bad token | Env var contains `Bearer ` already | Store only the raw key; Codex adds `Bearer ` |
| `env_http_headers` sends a bad token | Env var is missing `Bearer ` | Store the full value, including `Bearer ` |
| `/mcp` shows no server | Config not loaded or URL wrong | Use Streamable HTTP and the exact URL; restart the app |
| ChatGPT web cannot add the server | Plan/workspace restriction | Try desktop/Codex; ask a workspace admin |
| ChatGPT web has no place for the key | No static-header option | Choose **OAuth** and sign in, or use desktop/Codex |
| Tool calls keep prompting | Client still requires approval | Approve them; these tools are annotated read-only but some clients may still prompt |
| Tool times out | Default 60-second limit | Set `tool_timeout_sec = 240` |
| `Invalid Host header` | Proxy forwarded an unexpected `Host` | Ensure `smarty-pants.io` is in `SP_MCP_ALLOWED_HOSTS` |

---

## Security and usage

- Use a per-account API key. Keep it in an environment variable or a
  `chmod 600` config file; never commit it.
- `bearer_token_env_var` is the cleanest Codex option: the key stays out of
  `config.toml` and Codex adds the `Bearer ` prefix.
- With sign-in on ChatGPT web, scans count toward the account each person signs
  in with. Resetting your SmartyPants password signs out every connected app.
- Every `scan_url` and every URL in `scan_urls` counts as one scan against the
  account's monthly plan. `get_usage` is read-only.
- Revoke and rotate a leaked key. Removing the MCP entry does not revoke it.

---

## References

- Codex and ChatGPT MCP: <https://developers.openai.com/codex/mcp>
- Codex configuration reference: <https://developers.openai.com/codex/config-file/config-reference>
- Plugin authentication (OAuth 2.1): <https://developers.openai.com/plugins/build/auth>
- Responses API MCP tool: <https://developers.openai.com/api/docs/guides/tools-connectors-mcp>
