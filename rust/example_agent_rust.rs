// Required Cargo.toml dependencies:
// [dependencies]
// rmcp = { version = "0.14", features = ["client", "transport-streamable-http-client-reqwest"] }
// tokio = { version = "1", features = ["full"] }
// serde = { version = "1", features = ["derive"] }
// serde_json = "1"
// anyhow = "1"
//
// Install via Cargo:
//   cargo add rmcp --features client,transport-streamable-http-client-reqwest
//   cargo add tokio --features full
//   cargo add serde --features derive
//   cargo add serde_json anyhow

use anyhow::{anyhow, Result};
use rmcp::{
    model::{CallToolRequestParams, CallToolResult, RawContent},
    transport::{
        streamable_http_client::StreamableHttpClientTransportConfig,
        StreamableHttpClientTransport,
    },
    ServiceExt,
};
use serde::Deserialize;
use serde_json::json;
use std::collections::HashMap;

const SMARTY_PANTS_API_KEY: &str = "<PASTE YOUR API KEY HERE>";
const MCP_SERVER_URL: &str = "https://smarty-pants.io/mcp";

#[derive(Debug, Deserialize)]
struct ScanItem {
    url: String,
    is_malicious: Option<bool>,
    action: Option<String>,
    malicious_percent: Option<f64>,
}

#[derive(Debug, Deserialize)]
struct ScanResponse {
    results: Vec<ScanItem>,
}

fn extract_scan_results(result: CallToolResult) -> Result<Vec<ScanItem>> {
    if result.is_error.unwrap_or(false) {
        let message: String = result
            .content
            .iter()
            .filter_map(|c| match &c.raw {
                RawContent::Text(t) => Some(t.text.clone()),
                _ => None,
            })
            .collect::<Vec<_>>()
            .join("\n");
        return Err(anyhow!("Smarty-Pants scan failed: {}", message));
    }

    // Prefer structured_content if provided by the MCP server, otherwise parse JSON text
    let payload_value = if let Some(structured) = result.structured_content {
        structured
    } else {
        let mut parsed = None;
        for item in &result.content {
            if let RawContent::Text(text_content) = &item.raw {
                if !text_content.text.is_empty() {
                    parsed = Some(serde_json::from_str::<serde_json::Value>(&text_content.text)?);
                    break;
                }
            }
        }
        parsed.ok_or_else(|| anyhow!("Unexpected empty response from Smarty-Pants"))?
    };

    let response: ScanResponse = serde_json::from_value(payload_value.clone())
        .map_err(|_| anyhow!("Unexpected response from Smarty-Pants: {:?}", payload_value))?;

    Ok(response.results)
}

async fn run_agent(urls: &[&str]) -> Result<()> {
    let config = StreamableHttpClientTransportConfig::with_uri(MCP_SERVER_URL)
        .auth_header(SMARTY_PANTS_API_KEY);

    let transport = StreamableHttpClientTransport::from_config(config);

    // Initialize the MCP client session over Streamable HTTP
    let client = ().serve(transport).await?;

    let args = json!({ "urls": urls })
        .as_object()
        .cloned()
        .ok_or_else(|| anyhow!("Failed to construct tool arguments"))?;

    let result = client
        .call_tool(CallToolRequestParams {
            meta: None,
            name: "scan_urls".into(),
            arguments: Some(args),
            task: None,
        })
        .await?;

    let scan_results = extract_scan_results(result)?;
    let _ = client.cancel().await;

    let mut results_by_url: HashMap<String, ScanItem> = HashMap::new();
    for item in scan_results {
        results_by_url.insert(item.url.clone(), item);
    }

    for &url in urls {
        match results_by_url.get(url) {
            None => {
                println!("{}: ERROR (no result returned)", url);
            }
            Some(item) => {
                let decision = if item.is_malicious.unwrap_or(false) {
                    "BLOCK"
                } else if item.action.as_deref() == Some("warn") {
                    "WARN" // Ask a person before opening this link.
                } else {
                    "GO"
                };
                let risk_text = match item.malicious_percent {
                    Some(risk) => format!(" (risk: {:.2}%)", risk),
                    None => String::new(),
                };
                println!("{}: {}{}", url, decision, risk_text);
            }
        }
    }

    Ok(())
}

#[tokio::main]
async fn main() -> Result<()> {
    let urls = [
        "https://example.com",
        "https://www.google.com",
        "http://166588.com/index.php?action=help",
        "https://github.com",
        "http://villagemagazine.it/index.php/regions/ads/view/206-orologio.html",
    ];

    run_agent(&urls).await
}
