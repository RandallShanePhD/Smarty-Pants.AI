// Required Cargo.toml dependencies:
// [dependencies]
// reqwest = { version = "0.12", features = ["json"] }
// tokio = { version = "1", features = ["full"] }
// serde = { version = "1", features = ["derive"] }
// serde_json = "1"
// anyhow = "1"
//
// Install via Cargo:
//   cargo add reqwest --features json
//   cargo add tokio --features full
//   cargo add serde --features derive
//   cargo add serde_json anyhow
//
// Environment variables:
//   export OPENAI_API_KEY="your-openai-api-key"
//   export SMARTY_PANTS_API_KEY="your-smarty-pants-api-key"

use anyhow::{anyhow, Result};
use reqwest::Client;
use serde_json::{json, Value};
use std::env;

#[tokio::main]
async fn main() -> Result<()> {
    let openai_api_key = env::var("OPENAI_API_KEY")
        .map_err(|_| anyhow!("OPENAI_API_KEY environment variable not set"))?;
    let smarty_pants_api_key = env::var("SMARTY_PANTS_API_KEY")
        .map_err(|_| anyhow!("SMARTY_PANTS_API_KEY environment variable not set"))?;

    let client = Client::new();

    let payload = json!({
        "model": "gpt-4.1",
        "tools": [
            {
                "type": "mcp",
                "server_label": "smarty-pants",
                "server_url": "https://smarty-pants.io/mcp",
                "require_approval": "never",
                "headers": {
                    "Authorization": format!("Bearer {}", smarty_pants_api_key)
                }
            }
        ],
        "input": "Check if http://ablink.news.crypto.com/ls/click?upn=u001.9RsIQWO2CjGcSuBcwMkXDPGNSs5-2Fw969UqZO7ULa6QEd7YEUexLuTKf43NBK9JN3TZtlZgp4HJviQvZtu6fvUzUr91rraCNP-2FcJUsQBVdUE-3DHnyT_eMGQv0iAvrpJEXeZ5Lrw7LVROihcP4j7-2FDQsgzbvDwTlS2EkwKXXbj9U5JpYrgSp-2FyEk3iGI2eH4Z3g5z5-2Bf5hua0Lu6wWuc-2BnxJ54d1zsnzRsgE4HVisvz3lF8aOBPj78JGTKbLFPaOX-2B4InUWVDrzhRcDP8JJiAVAEqy-2BAsBziwVmP7l3wcDfpZGvGyOFWRNcWuxF1dRadWDSNstIEArAqHcftRTKCpNlOEPyHFJ6CmjOeXrkbRKp1vuajnDKXwWnlQ-2BXzCZnkagm6mb9iTm7cf14u6TUoVTVIW5zV-2BHig1YfeST1UMiPQiJ48gjw3MrXAXvjBNU5LWLF-2FCqBe6hWq1NyTDFrnrN8dUpxjO7XlFjR-2BHQWnB5rwyV2cK4EG4Dl9RrxvfYG1P3P6kot2b-2FuxIbpNLcoi7AKelm0Laf4S1-2FwjlgjPV0vKBNmtDowDIbveHrZXhedulIJU8VoWhuGWkgAoD1hHN1eCSemlgcuMLJPznJIlxoLN8LAcWYAiLQvew9ZZ2umPS8yrD-2BSlbDxIYNkxjZhyU-2B7KWbR7rjD7JNasmjGneSsYti31PCwz-2B014blGQuBIiyEUPOCkYZA0Z-2FuBDOMJlUl7DpSN5wsDoASZE-2BypvE4RDJy4boOeLB3zZOFuK3sfqSosnY26VmgMAjjfzQfsoXMtWT-2F7fI-2FLQW0VP2heSWg0LlbEmt0gQKW1jx42ixoaSxUNV-2FDigdZLl5kYPG6sxXk0BRlT9PXIylQnNwLfYUtDjBlWg9miO is safe before I open it."
    });

    let res = client
        .post("https://api.openai.com/v1/responses")
        .bearer_auth(openai_api_key)
        .json(&payload)
        .send()
        .await?;

    if !res.status().is_success() {
        let status = res.status();
        let err_body = res.text().await.unwrap_or_default();
        return Err(anyhow!("OpenAI API error ({}): {}", status, err_body));
    }

    let body: Value = res.json().await?;

    if let Some(output_text) = body.get("output_text").and_then(|v| v.as_str()) {
        println!("{}", output_text);
    } else if let Some(outputs) = body.get("output").and_then(|v| v.as_array()) {
        for item in outputs {
            if item.get("type").and_then(|t| t.as_str()) == Some("message") {
                if let Some(contents) = item.get("content").and_then(|c| c.as_array()) {
                    for c in contents {
                        if let Some(text) = c.get("text").and_then(|t| t.as_str()) {
                            println!("{}", text);
                        }
                    }
                }
            }
        }
    }

    Ok(())
}
