// Required npm package:
//   npm install @modelcontextprotocol/sdk
//
// Note: Ensure "type": "module" is set in package.json (Node.js 18+ required)
// so ES module imports and top-level/async execution work cleanly.

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const SMARTY_PANTS_API_KEY = "<PASTE YOUR API KEY HERE>";

const MCP_SERVER = {
  type: "http",
  url: "https://smarty-pants.io/mcp",
  headers: {
    Authorization: `Bearer ${SMARTY_PANTS_API_KEY}`,
  },
};

const URLS = [
  "https://example.com",
  "https://www.google.com",
  "http://166588.com/index.php?action=help",
  "https://github.com",
  "http://villagemagazine.it/index.php/regions/ads/view/206-orologio.html",
];

function extractScanResults(result) {
  if (result?.isError) {
    const message = (result.content ?? [])
      .map((item) => item.text ?? String(item))
      .join("\n");
    throw new Error(`Smarty-Pants scan failed: ${message}`);
  }

  let data = result?.structuredContent ?? null;
  if (!data) {
    for (const item of result?.content ?? []) {
      if (item?.text) {
        data = JSON.parse(item.text);
        break;
      }
    }
  }

  if (!data || typeof data !== "object" || !Array.isArray(data.results)) {
    throw new Error(`Unexpected response from Smarty-Pants: ${JSON.stringify(data)}`);
  }

  return data.results;
}

async function runAgent(urls) {
  const transport = new StreamableHTTPClientTransport(new URL(MCP_SERVER.url), {
    requestInit: {
      headers: MCP_SERVER.headers,
    },
  });

  const client = new Client({
    name: "smarty-pants-js-agent",
    version: "1.0.0",
  });

  await client.connect(transport);

  let scanResults;
  try {
    const result = await client.callTool({
      name: "scan_urls",
      arguments: { urls },
    });
    scanResults = extractScanResults(result);
  } finally {
    await client.close();
  }

  const resultsByUrl = new Map(
    scanResults.map((item) => [item.url, item])
  );

  for (const url of urls) {
    const item = resultsByUrl.get(url);
    if (!item) {
      console.log(`${url}: ERROR (no result returned)`);
      continue;
    }

    let decision = "GO";
    if (item.is_malicious) {
      decision = "BLOCK";
    } else if (item.action === "warn") {
      decision = "WARN"; // Ask a person before opening this link.
    }
    const risk = item.malicious_percent;
    const riskText = typeof risk === "number" ? ` (risk: ${risk.toFixed(2)}%)` : "";
    console.log(`${url}: ${decision}${riskText}`);
  }
}

runAgent(URLS).catch((err) => {
  console.error(err);
  process.exit(1);
});
