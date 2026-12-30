import asyncio
import json
from typing import Any

from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client
from mcp.shared._httpx_utils import create_mcp_http_client

SMARTY_PANTS_API_KEY = "<PASTE YOUR API KEY HERE>"

MCP_SERVER = {
    "type": "http",
    "url": "https://smarty-pants.io/mcp",
    "headers": {
        "Authorization": f"Bearer {SMARTY_PANTS_API_KEY}",
    },
}

URLS = [
    "https://example.com",
    "https://www.google.com",
    "http://166588.com/index.php?action=help",
    "https://github.com",
    "http://villagemagazine.it/index.php/regions/ads/view/206-orologio.html"
]


def extract_scan_results(result: Any) -> list[dict]:
    if getattr(result, "is_error", False):
        message = "\n".join(
            getattr(item, "text", str(item)) for item in result.content
        )
        raise RuntimeError(f"Smarty-Pants scan failed: {message}")

    data = getattr(result, "structured_content", None)
    if data is None:
        for item in result.content:
            text = getattr(item, "text", None)
            if text:
                data = json.loads(text)
                break

    if not isinstance(data, dict) or "results" not in data:
        raise RuntimeError(f"Unexpected response from Smarty-Pants: {data!r}")

    return data["results"]


async def run_agent(urls: list[str]) -> None:
    headers = MCP_SERVER.get("headers") or {}

    async with create_mcp_http_client(headers=headers) as http_client:
        async with streamable_http_client(
            MCP_SERVER["url"], http_client=http_client
        ) as (read_stream, write_stream):
            async with ClientSession(read_stream, write_stream) as session:
                await session.initialize()
                result = await session.call_tool("scan_urls", {"urls": urls})
                scan_results = extract_scan_results(result)

    results_by_url = {item.get("url"): item for item in scan_results}

    for url in urls:
        item = results_by_url.get(url)
        if item is None:
            print(f"{url}: ERROR (no result returned)")
            continue

        if item.get("is_malicious"):
            decision = "BLOCK"
        elif item.get("action") == "warn":
            decision = "WARN"  # Ask a person before opening this link.
        else:
            decision = "GO"
        risk = item.get("malicious_percent")
        risk_text = f" (risk: {risk:.2f}%)" if isinstance(risk, (int, float)) else ""
        print(f"{url}: {decision}{risk_text}")


if __name__ == "__main__":
    asyncio.run(run_agent(URLS))
