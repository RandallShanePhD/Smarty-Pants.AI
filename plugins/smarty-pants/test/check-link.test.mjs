import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/check-link.mjs", import.meta.url));
let server, base, reply, seen, dir;

before(async () => {
  server = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => { seen.push({ body: JSON.parse(body), key: req.headers["x-api-key"] }); reply(res); });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}/scan`;
});
after(() => { server.closeAllConnections(); server.close(); });
beforeEach(() => { seen = []; dir = mkdtempSync(join(tmpdir(), "sp-")); score(0.1); return () => rmSync(dir, { recursive: true }); });

const json = (status, body) => { reply = (res) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(typeof body === "string" ? body : JSON.stringify(body)); }; };
const score = (probability, source = "model", is_malicious = probability >= 0.6) => json(200, { probability, is_malicious, source });

function run(url, options = {}, extra = {}, input) {
  const env = { PATH: process.env.PATH, SMARTY_PANTS_TEST_URL: base, CLAUDE_PLUGIN_DATA: dir, CLAUDE_PLUGIN_OPTION_API_KEY: "k" };
  for (const [k, v] of Object.entries(options)) env[`CLAUDE_PLUGIN_OPTION_${k.toUpperCase()}`] = String(v);
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script], { env: { ...env, ...extra } });
    let out = "";
    child.stdout.on("data", (c) => (out += c));
    child.on("close", (code) => resolve({ code, out, json: out ? JSON.parse(out) : null, decision: out ? JSON.parse(out).hookSpecificOutput?.permissionDecision : undefined }));
    child.stdin.end(input ?? JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "WebFetch", tool_input: { url, prompt: "x" } }));
  });
}

test("low score stays silent and never auto-allows", async () => {
  const r = await run("https://example.com/a");
  assert.equal(r.code, 0); assert.equal(r.out, ""); assert.equal(seen[0].key, "k");
});
test("flagged link asks by default", async () => {
  score(0.95);
  const r = await run("https://bad.example/x");
  assert.equal(r.decision, "ask"); assert.match(r.json.hookSpecificOutput.permissionDecisionReason, /95\.0%.*false alarm/);
});
test("block mode denies, monitor mode only logs", async () => {
  score(0.95);
  assert.equal((await run("https://bad.example/x", { mode: "block" })).decision, "deny");
  assert.equal((await run("https://bad.example/x", { mode: "monitor" })).out, "");
  assert.match(readFileSync(join(dir, "checks.jsonl"), "utf8"), /would_flag/);
});
test("threshold is inclusive and adjustable", async () => {
  score(0.7);
  assert.equal((await run("https://a.example/", { threshold: 0.7 })).decision, "ask");
  assert.equal((await run("https://a.example/", { threshold: 0.8 })).out, "");
  score(0.05);
  assert.equal((await run("https://b.example/", { threshold: 0 })).decision, "ask");
});
test("a mistyped mode still asks", async () => {
  score(0.95);
  assert.equal((await run("https://bad.example/x", { mode: "blok" })).decision, "ask");
});
test("account lists override the score", async () => {
  score(0, "blacklist", true);
  assert.equal((await run("https://listed.example/")).decision, "ask");
  score(0.99, "whitelist", false);
  assert.equal((await run("https://allowed.example/")).out, "");
});
test("failures follow on_error", async () => {
  for (const [status, words] of [[401, /key was not accepted/], [429, /allowance/], [500, /HTTP 500/]]) {
    json(status, {});
    const r = await run("https://example.com/");
    assert.equal(r.decision, undefined); assert.match(r.json.systemMessage, words);
  }
  assert.equal((await run("https://example.com/", { on_error: "ask" })).decision, "ask");
  assert.equal((await run("https://example.com/", { on_error: "block" })).decision, "deny");
  for (const bad of ["not json", "null", { probability: "0.1", is_malicious: false }, { probability: 7, is_malicious: false }]) {
    json(200, bad);
    assert.match((await run("https://example.com/")).json.systemMessage, /unreadable|unexpected/);
  }
});
test("redirects are refused so the key is not forwarded", async () => {
  reply = (res) => { res.writeHead(307, { Location: base }); res.end(); };
  assert.match((await run("https://example.com/")).json.systemMessage, /could not be reached/);
  assert.equal(seen.length, 1);
});
test("slow service times out before the hook limit", async () => {
  reply = () => {};
  const start = Date.now();
  assert.match((await run("https://example.com/")).json.systemMessage, /too long/);
  assert.ok(Date.now() - start < 8000);
});
test("missing key warns and sends nothing", async () => {
  assert.match((await run("https://example.com/", { api_key: "" })).json.systemMessage, /no API key/);
  assert.equal(seen.length, 0);
  await run("https://example.com/", { api_key: "" }, { SMARTY_PANTS_API_KEY: "envkey" });
  assert.equal(seen[0].key, "envkey");
});
test("private and trusted hosts are never sent", async () => {
  for (const u of ["http://localhost:3000/", "http://127.0.0.1/", "http://10.1.2.3/", "http://172.20.0.1/", "http://192.168.1.1/", "http://[::1]/", "http://[fd00::1]/", "http://wiki/", "http://app.internal/", "http://x.test/", "localhost:8080/a", "back", "file:///etc/hosts", "about:blank"]) await run(u);
  await run("https://docs.corp.example/", { trusted_domains: "other.com, *.corp.example" });
  assert.equal(seen.length, 0);
});
test("trusted domains don't match lookalikes", async () => {
  for (const u of ["https://corp.example.evil.com/", "https://notcorp.example/", "https://sub.corp.example/"]) await run(u, { trusted_domains: "corp.example" });
  assert.equal(seen.length, 3);
  await run("https://evilcorp.example/", { trusted_domains: "*.corp.example" });
  assert.equal(seen.length, 4);
});
test("secrets are masked before sending", async () => {
  await run("https://user:hunter2@example.com/a?access_token=abc123&q=ok&sig=zzz#frag-secret");
  const sent = seen[0].body.url;
  assert.doesNotMatch(sent, /hunter2|abc123|zzz|frag-secret/); assert.match(sent, /q=ok/);
});
test("repeat links use the cache, and files hold no URLs", async () => {
  score(0.95);
  await run("https://bad.example/private-path");
  assert.equal((await run("https://bad.example/private-path")).decision, "ask");
  assert.equal(seen.length, 1);
  for (const f of ["cache.json", "checks.jsonl"]) assert.doesNotMatch(readFileSync(join(dir, f), "utf8"), /private-path/);
});
test("errors are not cached", async () => {
  json(500, {}); await run("https://example.com/"); assert.equal(existsSync(join(dir, "cache.json")), false);
  score(0.95); assert.equal((await run("https://example.com/")).decision, "ask");
});
test("bad hook input follows on_error", async () => {
  assert.equal((await run("", { on_error: "block" }, {}, "{oops")).decision, "deny");
});
test("bare hosts from browser tools are checked", async () => {
  await run("example.com/login"); await run("example.com:8443/login");
  assert.deepEqual(seen.map((s) => s.body.url), ["https://example.com/login", "https://example.com:8443/login"]);
});
test("a non-loopback endpoint override is ignored", async () => {
  const text = readFileSync(script, "utf8");
  assert.match(text, /\["127\.0\.0\.1", "\[::1\]", "localhost"\]\.includes/);
});
