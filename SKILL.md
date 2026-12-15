---
name: churnrelay-mcp
description: Connect external AI clients (Claude Desktop, Cursor, custom CS/RevOps agents) to ChurnRelay's Atlassian MCP server (rovo:mcp) to query live Jira renewal risk, scan customer champions for job changes, and trigger Save & Warm Expansion playbooks.
---

# ChurnRelay Atlassian MCP Skill

Use this open-source skill with any MCP-compatible AI client (Claude Desktop, Cursor, Windsurf, or custom GTM agents) connected to your Atlassian site's remote MCP endpoint where **ChurnRelay** is installed.

## Available MCP Tools (`rovo:mcp`)

| Tool Key | Verb | Purpose | Key Inputs |
| :--- | :---: | :--- | :--- |
| `get-account-risk-context` | `GET` | Retrieve tracked accounts, champions, recent moves, live open Jira bugs, and 0–100 Renewal Risk Score breakdown. | `issueKey` (optional), `minRiskScore` (optional), `projectKey` (optional) |
| `run-champion-scan` | `UPDATE` | Scan tracked champions for job changes or promotions via configured BYOK API or demo simulation preset. | `issueKey` (optional), `simulationPreset` (optional: `PRIMARY_DEPARTURE` \| `INTERNAL_PROMOTION` \| `EXEC_EXIT`) |
| `execute-save-playbook` | `CREATE` | Label renewal ticket `churn-at-risk`, post risk summary comment, create Executive Save Plan Jira task, and publish Confluence Champion Handoff Brief. | `issueKey` (required), `confluenceSpaceId` (optional), `customNotes` (optional) |
| `execute-expansion-playbook` | `CREATE` | Create a Warm Expansion Lead Jira task for a departed champion's new company with tailored outreach referencing past wins. | `issueKey` (required), `championName` (optional), `targetCompany` (optional) |

## Recommended Workflows

### 1. Morning Renewal Risk Triage
1. Call `get-account-risk-context` with `minRiskScore: 55`.
2. Summarize accounts sorted by Risk Score descending, highlighting total ARR at risk, days to renewal, departed champions, and open High/Highest Jira bugs.
3. Recommend which accounts need immediate Save Playbook execution.

### 2. Champion Departure Dual-Playbook Response
1. Call `get-account-risk-context` for the affected `issueKey`.
2. If Risk Score >= 55 or a Primary Champion / Executive Sponsor departed, call `execute-save-playbook`.
3. If the champion moved to a known new company (`newCompany`), call `execute-expansion-playbook`.
4. Return the created Jira Save Plan key, Confluence Handoff Brief URL, and Warm Expansion Lead key.

### 3. Live Demo / Verification Loop
1. Call `run-champion-scan` with `issueKey` and `simulationPreset: "PRIMARY_DEPARTURE"`.
2. Call `get-account-risk-context` to verify the updated Risk Score and evidence breakdown.
3. Run `execute-save-playbook` and `execute-expansion-playbook`.

## Example Prompts for External MCP Clients

- *"Which renewing accounts in Jira have a Risk Score above 60 right now, and what open P1 bugs are blocking them?"*
- *"Run a champion scan on CS-1 and summarize any departures or promotions."*
- *"Execute the Save Playbook for Acme Corp to publish the Confluence Handoff Brief, then create the Warm Expansion Lead for Sarah Chen at Beta Inc."*

## Privacy & Permissions Note

All MCP tool invocations inherit the authenticated Atlassian user's Jira and Confluence permissions. External champion contact metadata stays inside Forge App Storage (`@forge/kvs`) and is never written to the Teamwork Graph.
