// Standard library packages only — no external Go dependencies required:
//   bytes, encoding/json, fmt, io, log, net/http, os
//
// Environment variables:
//   export OPENAI_API_KEY="your-openai-api-key"
//   export SMARTY_PANTS_API_KEY="your-smarty-pants-api-key"

package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
)

type mcpTool struct {
	Type            string            `json:"type"`
	ServerLabel     string            `json:"server_label"`
	ServerURL       string            `json:"server_url"`
	RequireApproval string            `json:"require_approval"`
	Headers         map[string]string `json:"headers"`
}

type responsesRequest struct {
	Model string    `json:"model"`
	Tools []mcpTool `json:"tools"`
	Input string    `json:"input"`
}

type responsesAPIResponse struct {
	OutputText string `json:"output_text"`
	Output     []struct {
		Type    string `json:"type"`
		Content []struct {
			Type string `json:"type"`
			Text string `json:"text"`
		} `json:"content"`
	} `json:"output"`
}

func main() {
	openaiAPIKey := os.Getenv("OPENAI_API_KEY")
	if openaiAPIKey == "" {
		log.Fatal("OPENAI_API_KEY environment variable not set")
	}

	smartyPantsAPIKey := os.Getenv("SMARTY_PANTS_API_KEY")
	if smartyPantsAPIKey == "" {
		log.Fatal("SMARTY_PANTS_API_KEY environment variable not set")
	}

	reqBody := responsesRequest{
		Model: "gpt-4.1",
		Tools: []mcpTool{
			{
				Type:            "mcp",
				ServerLabel:     "smarty-pants",
				ServerURL:       "https://smarty-pants.io/mcp",
				RequireApproval: "never",
				Headers: map[string]string{
					"Authorization": "Bearer " + smartyPantsAPIKey,
				},
			},
		},
		Input: "Check if http://ablink.news.crypto.com/ls/click?upn=u001.9RsIQWO2CjGcSuBcwMkXDPGNSs5-2Fw969UqZO7ULa6QEd7YEUexLuTKf43NBK9JN3TZtlZgp4HJviQvZtu6fvUzUr91rraCNP-2FcJUsQBVdUE-3DHnyT_eMGQv0iAvrpJEXeZ5Lrw7LVROihcP4j7-2FDQsgzbvDwTlS2EkwKXXbj9U5JpYrgSp-2FyEk3iGI2eH4Z3g5z5-2Bf5hua0Lu6wWuc-2BnxJ54d1zsnzRsgE4HVisvz3lF8aOBPj78JGTKbLFPaOX-2B4InUWVDrzhRcDP8JJiAVAEqy-2BAsBziwVmP7l3wcDfpZGvGyOFWRNcWuxF1dRadWDSNstIEArAqHcftRTKCpNlOEPyHFJ6CmjOeXrkbRKp1vuajnDKXwWnlQ-2BXzCZnkagm6mb9iTm7cf14u6TUoVTVIW5zV-2BHig1YfeST1UMiPQiJ48gjw3MrXAXvjBNU5LWLF-2FCqBe6hWq1NyTDFrnrN8dUpxjO7XlFjR-2BHQWnB5rwyV2cK4EG4Dl9RrxvfYG1P3P6kot2b-2FuxIbpNLcoi7AKelm0Laf4S1-2FwjlgjPV0vKBNmtDowDIbveHrZXhedulIJU8VoWhuGWkgAoD1hHN1eCSemlgcuMLJPznJIlxoLN8LAcWYAiLQvew9ZZ2umPS8yrD-2BSlbDxIYNkxjZhyU-2B7KWbR7rjD7JNasmjGneSsYti31PCwz-2B014blGQuBIiyEUPOCkYZA0Z-2FuBDOMJlUl7DpSN5wsDoASZE-2BypvE4RDJy4boOeLB3zZOFuK3sfqSosnY26VmgMAjjfzQfsoXMtWT-2F7fI-2FLQW0VP2heSWg0LlbEmt0gQKW1jx42ixoaSxUNV-2FDigdZLl5kYPG6sxXk0BRlT9PXIylQnNwLfYUtDjBlWg9miO is safe before I open it.",
	}

	jsonBytes, err := json.Marshal(reqBody)
	if err != nil {
		log.Fatalf("Failed to marshal request: %v", err)
	}

	req, err := http.NewRequest("POST", "https://api.openai.com/v1/responses", bytes.NewBuffer(jsonBytes))
	if err != nil {
		log.Fatalf("Failed to build request: %v", err)
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+openaiAPIKey)

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		log.Fatalf("Request failed: %v", err)
	}
	defer resp.Body.Close()

	respBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		log.Fatalf("Failed to read response: %v", err)
	}

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		log.Fatalf("OpenAI API error (%d): %s", resp.StatusCode, string(respBytes))
	}

	var parsed responsesAPIResponse
	if err := json.Unmarshal(respBytes, &parsed); err != nil {
		log.Fatalf("Failed to parse response JSON: %v", err)
	}

	if parsed.OutputText != "" {
		fmt.Println(parsed.OutputText)
		return
	}

	for _, item := range parsed.Output {
		if item.Type == "message" {
			for _, c := range item.Content {
				if c.Text != "" {
					fmt.Println(c.Text)
				}
			}
		}
	}
}
