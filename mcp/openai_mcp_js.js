// Required npm package:
//   npm install openai
//
// Note: Ensure "type": "module" is set in package.json (Node.js 18+ required)
// so ES module imports and top-level await work cleanly.
//
// Environment variables:
//   export OPENAI_API_KEY="your-openai-api-key"
//   export SMARTY_PANTS_API_KEY="your-smarty-pants-api-key"

import OpenAI from "openai";

const openaiApiKey = process.env.OPENAI_API_KEY;
const smartyPantsApiKey = process.env.SMARTY_PANTS_API_KEY;

if (!openaiApiKey) {
  throw new Error("OPENAI_API_KEY environment variable not set");
}
if (!smartyPantsApiKey) {
  throw new Error("SMARTY_PANTS_API_KEY environment variable not set");
}

const client = new OpenAI({ apiKey: openaiApiKey });

const response = await client.responses.create({
  model: "gpt-4.1",
  tools: [
    {
      type: "mcp",
      server_label: "smarty-pants",
      server_url: "https://smarty-pants.io/mcp",
      require_approval: "never",
      headers: {
        Authorization: `Bearer ${smartyPantsApiKey}`,
      },
    },
  ],
  input:
    "Check if http://ablink.news.crypto.com/ls/click?upn=u001.9RsIQWO2CjGcSuBcwMkXDPGNSs5-2Fw969UqZO7ULa6QEd7YEUexLuTKf43NBK9JN3TZtlZgp4HJviQvZtu6fvUzUr91rraCNP-2FcJUsQBVdUE-3DHnyT_eMGQv0iAvrpJEXeZ5Lrw7LVROihcP4j7-2FDQsgzbvDwTlS2EkwKXXbj9U5JpYrgSp-2FyEk3iGI2eH4Z3g5z5-2Bf5hua0Lu6wWuc-2BnxJ54d1zsnzRsgE4HVisvz3lF8aOBPj78JGTKbLFPaOX-2B4InUWVDrzhRcDP8JJiAVAEqy-2BAsBziwVmP7l3wcDfpZGvGyOFWRNcWuxF1dRadWDSNstIEArAqHcftRTKCpNlOEPyHFJ6CmjOeXrkbRKp1vuajnDKXwWnlQ-2BXzCZnkagm6mb9iTm7cf14u6TUoVTVIW5zV-2BHig1YfeST1UMiPQiJ48gjw3MrXAXvjBNU5LWLF-2FCqBe6hWq1NyTDFrnrN8dUpxjO7XlFjR-2BHQWnB5rwyV2cK4EG4Dl9RrxvfYG1P3P6kot2b-2FuxIbpNLcoi7AKelm0Laf4S1-2FwjlgjPV0vKBNmtDowDIbveHrZXhedulIJU8VoWhuGWkgAoD1hHN1eCSemlgcuMLJPznJIlxoLN8LAcWYAiLQvew9ZZ2umPS8yrD-2BSlbDxIYNkxjZhyU-2B7KWbR7rjD7JNasmjGneSsYti31PCwz-2B014blGQuBIiyEUPOCkYZA0Z-2FuBDOMJlUl7DpSN5wsDoASZE-2BypvE4RDJy4boOeLB3zZOFuK3sfqSosnY26VmgMAjjfzQfsoXMtWT-2F7fI-2FLQW0VP2heSWg0LlbEmt0gQKW1jx42ixoaSxUNV-2FDigdZLl5kYPG6sxXk0BRlT9PXIylQnNwLfYUtDjBlWg9miO is safe before I open it.",
});

console.log(response.output_text);
