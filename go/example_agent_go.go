// Required Go module dependency:
//   go get github.com/modelcontextprotocol/go-sdk/mcp
//
// Standard library packages used:
//   bytes, context, encoding/json, fmt, log, net/http

package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const (
	smartyPantsAPIKey = "<PASTE YOUR API KEY HERE>"
	mcpServerURL      = "https://smarty-pants.io/mcp"
)

var urls = []string{
	"https://example.com",
	"https://www.google.com",
	"http://166588.com/index.php?action=help",
	"https://github.com",
	"http://villagemagazine.it/index.php/regions/ads/view/206-orologio.html",
}

type scanItem struct {
	URL              string   `json:"url"`
	IsMalicious      bool     `json:"is_malicious"`
	Action           string   `json:"action"`
	MaliciousPercent *float64 `json:"malicious_percent"`
}

type scanResponse struct {
	Results []scanItem `json:"results"`
}

// bearerTransport injects the Authorization: Bearer header on all outgoing MCP HTTP requests.
type bearerTransport struct {
	token string
	base  http.RoundTripper
}

func (t *bearerTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	clone := req.Clone(req.Context())
	clone.Header.Set("Authorization", "Bearer "+t.token)
	base := t.base
	if base == nil {
		base = http.DefaultTransport
	}
	return base.RoundTrip(clone)
}

func extractScanResults(result *mcp.CallToolResult) ([]scanItem, error) {
	if result.IsError {
		var errMsg string
		for _, item := range result.Content {
			if textContent, ok := item.(*mcp.TextContent); ok {
				if errMsg != "" {
					errMsg += "\n"
				}
				errMsg += textContent.Text
			}
		}
		return nil, fmt.Errorf("Smarty-Pants scan failed: %s", errMsg)
	}

	var rawBytes []byte
	if result.StructuredContent != nil {
		b, err := json.Marshal(result.StructuredContent)
		if err != nil {
			return nil, fmt.Errorf("failed to marshal structured content: %w", err)
		}
		rawBytes = b
	} else {
		for _, item := range result.Content {
			if textContent, ok := item.(*mcp.TextContent); ok && textContent.Text != "" {
				rawBytes = []byte(textContent.Text)
				break
			}
		}
	}

	if len(rawBytes) == 0 {
		return nil, fmt.Errorf("unexpected empty response from Smarty-Pants")
	}

	var parsed scanResponse
	if err := json.Unmarshal(rawBytes, &parsed); err != nil || parsed.Results == nil {
		return nil, fmt.Errorf("unexpected response from Smarty-Pants: %s", string(rawBytes))
	}

	return parsed.Results, nil
}

func runAgent(ctx context.Context, targetURLs []string) error {
	httpClient := &http.Client{
		Transport: &bearerTransport{token: smartyPantsAPIKey},
	}

	transport := &mcp.StreamableClientTransport{
		Endpoint:   mcpServerURL,
		HTTPClient: httpClient,
	}

	client := mcp.NewClient(&mcp.Implementation{
		Name:    "smarty-pants-go-agent",
		Version: "1.0.0",
	}, nil)

	session, err := client.Connect(ctx, transport, nil)
	if err != nil {
		return fmt.Errorf("failed to connect to Smarty-Pants MCP server: %w", err)
	}
	defer session.Close()

	result, err := session.CallTool(ctx, &mcp.CallToolParams{
		Name: "scan_urls",
		Arguments: map[string]any{
			"urls": targetURLs,
		},
	})
	if err != nil {
		return fmt.Errorf("scan_urls tool call failed: %w", err)
	}

	scanResults, err := extractScanResults(result)
	if err != nil {
		return err
	}

	resultsByURL := make(map[string]scanItem, len(scanResults))
	for _, item := range scanResults {
		resultsByURL[item.URL] = item
	}

	for _, u := range targetURLs {
		item, found := resultsByURL[u]
		if !found {
			fmt.Printf("%s: ERROR (no result returned)\n", u)
			continue
		}

		decision := "GO"
		if item.IsMalicious {
			decision = "BLOCK"
		} else if item.Action == "warn" {
			decision = "WARN" // Ask a person before opening this link.
		}

		riskText := ""
		if item.MaliciousPercent != nil {
			riskText = fmt.Sprintf(" (risk: %.2f%%)", *item.MaliciousPercent)
		}

		fmt.Printf("%s: %s%s\n", u, decision, riskText)
	}

	return nil
}

func main() {
	if err := runAgent(context.Background(), urls); err != nil {
		log.Fatal(err)
	}
}
