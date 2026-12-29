# Smarty-Pants.AI for Claude Code

Checks each link for phishing and malware risk before Claude opens it. If a link is flagged, Claude Code asks you first.

An MCP tool only runs when the model decides to use it. This is a hook, so it runs every time Claude calls a tool it covers.

## Install

You need Node.js 18 or later and a [free API key](https://smarty-pants.ai/signup) (1,000 scans a month).

```bash
claude plugin marketplace add RandallShanePhD/Smarty-Pants.AI
```

```bash
claude plugin install smarty-pants@smarty-pants-ai
```

Enter your key when Claude Code asks for it, or set `SMARTY_PANTS_API_KEY`.

## What it covers

| Covered | Not covered |
|---|---|
| Claude's `WebFetch` tool | Links opened by shell commands, such as `curl` |
| MCP tools named `navigate`, `browser_navigate` or `fetch` | Links clicked inside a page, and redirects |
| | Page content and prompt injection |

A low score does not mean a page is safe. Keep your other safeguards on.

## Settings

| Setting | Default | Choices |
|---|---|---|
| When a link is flagged | `ask` | `ask`, `block`, `monitor` (record only) |
| Risk threshold | `0.6` | 0 to 1. Higher means fewer false alarms |
| When a check fails | `continue` | `continue` (with a warning), `ask`, `block` |
| Trusted domains | none | Comma-separated. `example.com` matches only that host; `*.example.com` matches its subdomains |

At the default threshold, our 10,000-URL validation set showed 83% of malicious links caught and 15% of legitimate links flagged. Start with `monitor` or `ask`, and use `block` only once you know how it behaves on your links.

In unattended runs (`claude -p`) with nobody to answer, a link that needs approval is not opened.

## Privacy

- The link is sent to Smarty-Pants.AI for scoring. Your prompt, code and conversation are not.
- Fragments are removed. Passwords and query values with names like `token`, `key` or `signature` are masked. Secrets in the path or in other parameters are not detected.
- Local hosts, private IP addresses and trusted domains are never sent. An internal site on a public-looking domain is sent unless you add it to trusted domains.
- Results are cached for 24 hours to save scans.
- `checks.jsonl`, in the plugin's data folder, records the time, host, score and outcome. It never holds full links.

## Test

```bash
node --test test/
```
