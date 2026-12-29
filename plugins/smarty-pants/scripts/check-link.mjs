#!/usr/bin/env node
// Claude Code PreToolUse hook: scores a link with Smarty-Pants.AI before it is opened.
// It never returns "allow", so it can add a check but never skip Claude Code's own permissions.
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { isIP } from "node:net";
import { join } from "node:path";

const API = "https://smarty-pants.io/scan";
const REQUEST_TIMEOUT_MS = 4000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CACHE_MAX = 500;
const SECRET_PARAM = /token|secret|passw|pwd|api[-_]?key|^key$|^sig$|signature|^code$|credential|auth|session|^jwt$/i;

const env = process.env;
const option = (name) => (env[`CLAUDE_PLUGIN_OPTION_${name.toUpperCase()}`] ?? "").trim();
// Unknown settings fall back to asking, so a typo can't silently turn the check off.
const choice = (name, allowed, fallback) => {
  const value = option(name).toLowerCase();
  if (!value) return fallback;
  return allowed.includes(value) ? value : "ask";
};

const mode = choice("mode", ["ask", "block", "monitor"], "ask");
const onError = choice("on_error", ["continue", "ask", "block"], "continue");
const rawThreshold = option("threshold");
const parsedThreshold = Number(rawThreshold);
const threshold =
  rawThreshold && parsedThreshold >= 0 && parsedThreshold <= 1 ? parsedThreshold : 0.6;
const apiKey = option("api_key") || (env.SMARTY_PANTS_API_KEY ?? "").trim();
const dataDir = env.CLAUDE_PLUGIN_DATA;

const print = (body) => process.stdout.write(JSON.stringify(body));
const decide = (permissionDecision, permissionDecisionReason) =>
  print({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision, permissionDecisionReason } });

// Only loopback overrides are accepted, so a project's settings can't send the key elsewhere.
function endpoint() {
  try {
    const custom = new URL(env.SMARTY_PANTS_TEST_URL);
    if (["127.0.0.1", "[::1]", "localhost"].includes(custom.hostname)) return custom.href;
  } catch {}
  return API;
}

export function parseLink(value) {
  if (typeof value !== "string" || !value.trim()) return null;
  const text = value.trim();
  if (["back", "forward"].includes(text.toLowerCase())) return null;
  // Browser tools accept bare hosts such as "example.com:8080/path".
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) && !/^[^/?#]+:\d+(?:[/?#]|$)/.test(text);
  try {
    const url = new URL(hasScheme ? text : `https://${text}`);
    return ["http:", "https:"].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

const hostOf = (url) => url.hostname.toLowerCase().replace(/\.$/, "");

export function isPrivate(host) {
  const bare = host.replace(/^\[|\]$/g, "");
  if (isIP(bare) === 4) {
    const [a, b] = bare.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  if (isIP(bare) === 6) return /^(::1?$|f[cd]|fe[89ab])/i.test(bare);
  return !bare.includes(".") || /\.(localhost|local|internal|lan|test|home\.arpa)$/.test(bare);
}

export function isTrusted(host, list) {
  return list.split(",").map((d) => d.trim().toLowerCase()).filter(Boolean).some((rule) =>
    rule.startsWith("*.") ? host.endsWith(rule.slice(1)) && host.length > rule.length - 1 : host === rule);
}

// The fragment never reaches the site, and likely secrets are masked before the link leaves this machine.
export function redact(url) {
  const copy = new URL(url.href);
  copy.hash = "";
  if (copy.password) copy.password = "REDACTED";
  for (const name of new Set(copy.searchParams.keys())) {
    if (SECRET_PARAM.test(name)) copy.searchParams.set(name, "REDACTED");
  }
  return copy.href;
}

function readCache() {
  try {
    const cache = JSON.parse(readFileSync(join(dataDir, "cache.json"), "utf8"));
    return cache && typeof cache === "object" && !Array.isArray(cache) ? cache : {};
  } catch {
    return {};
  }
}

// Caching and logging are best effort: a full disk must not change a decision.
function save(cacheKey, result) {
  if (!dataDir) return;
  try {
    mkdirSync(dataDir, { recursive: true });
    const now = Date.now();
    const entries = Object.entries({ ...readCache(), [cacheKey]: { ...result, at: now } })
      .filter(([, v]) => now - v.at < CACHE_TTL_MS)
      .sort(([, a], [, b]) => b.at - a.at)
      .slice(0, CACHE_MAX);
    const temp = join(dataDir, `cache.${process.pid}.tmp`);
    writeFileSync(temp, JSON.stringify(Object.fromEntries(entries)), { mode: 0o600 });
    renameSync(temp, join(dataDir, "cache.json"));
  } catch {}
}

function log(entry) {
  if (!dataDir) return;
  try {
    mkdirSync(dataDir, { recursive: true });
    appendFileSync(join(dataDir, "checks.jsonl"),
      JSON.stringify({ time: new Date().toISOString(), ...entry }) + "\n", { mode: 0o600 });
  } catch {}
}

async function scan(link) {
  let response;
  try {
    response = await fetch(endpoint(), {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": apiKey,
        "User-Agent": "smarty-pants-claude-code/0.1.0",
      },
      body: JSON.stringify({ url: link }),
    });
  } catch (error) {
    throw new Error(error?.name === "TimeoutError" ? "the service took too long to answer" : "the service could not be reached");
  }
  if (response.status === 401) throw new Error("the API key was not accepted");
  if (response.status === 429) throw new Error("the monthly scan allowance is used up");
  if (!response.ok) throw new Error(`the service returned HTTP ${response.status}`);
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error("the service sent an unreadable answer");
  }
  const { probability, is_malicious: malicious, source } = body ?? {};
  if (typeof probability !== "number" || !(probability >= 0 && probability <= 1) || typeof malicious !== "boolean") {
    throw new Error("the service sent an unexpected answer");
  }
  return { probability, malicious, source: typeof source === "string" ? source : "model" };
}

function fail(host, message) {
  log({ host, outcome: "error", error: message });
  const text = `Smarty-Pants.AI did not check ${host}: ${message}.`;
  if (onError === "block") return decide("deny", `${text} Links are blocked when a check fails. Tell the user.`);
  if (onError === "ask") return decide("ask", `${text} Open it anyway?`);
  return print({ systemMessage: `${text} Claude is continuing without the check.` });
}

async function main() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  const url = parseLink(JSON.parse(raw)?.tool_input?.url);
  if (!url) return;
  const host = hostOf(url);
  if (isPrivate(host) || isTrusted(host, option("trusted_domains"))) return;
  if (!apiKey) return fail(host, "no API key is set (get one at https://smarty-pants.ai/signup)");

  const link = redact(url);
  const cacheKey = createHash("sha256").update(`${apiKey}\n${link}`).digest("hex");
  const hit = dataDir ? readCache()[cacheKey] : null;
  let result = hit && Date.now() - hit.at < CACHE_TTL_MS ? hit : null;
  const cached = Boolean(result);
  if (!result) {
    try {
      result = await scan(link);
    } catch (error) {
      return fail(host, error.message);
    }
    save(cacheKey, result);
  }

  // The account's own allow and block lists win over the score.
  const flagged = result.source === "model" ? result.probability >= threshold : result.malicious;
  const outcome = !flagged ? "passed" : mode === "monitor" ? "would_flag" : mode === "block" ? "blocked" : "asked";
  log({ host, score: result.probability, threshold, source: result.source, outcome, cached });
  if (!flagged || mode === "monitor") return;

  const why = result.source === "model"
    ? `scored ${(result.probability * 100).toFixed(1)}% risk (threshold ${(threshold * 100).toFixed(0)}%)`
    : "is on your Smarty-Pants.AI blocklist";
  if (mode === "block") {
    return decide("deny", `Smarty-Pants.AI flagged ${host}: it ${why}. Do not open this link another way. Tell the user it was blocked and that the result may be a false alarm.`);
  }
  decide("ask", `Smarty-Pants.AI flagged ${host}: it ${why}. This can be a false alarm. Open it only if you recognize the site.`);
}

if (!env.SMARTY_PANTS_IMPORT_ONLY) {
  main().catch(() => fail("this link", "the hook hit an unexpected problem"));
}
