# ChurnRelay

**Never drop the renewal baton when a customer champion moves.**

*Champion-Move & Renewal Radar for Jira, Confluence, Rovo & Atlassian MCP (`rovo:mcp`).*  
Built natively on **Atlassian Forge** (TypeScript / Node.js 22 / `@forge/react` UI Kit) for **Atlassian Codegeist 2026** (*Apps for Business Teams*, *Best Rovo Agents*, *Best Atlassian MCP App*).

---

## Why ChurnRelay?

In B2B software, renewals rarely fail overnight — they fail quietly when an account's internal **champion** changes jobs or departs before renewal. Customer Success and Account teams manage renewals, escalations, and QBRs inside **Jira** and **Confluence**, yet they have:
- **Zero automated visibility** into external champion turnover.
- **Scattered handoff context** across Jira tickets, JSM escalations, and Confluence pages.
- **Missed warm expansion pipeline** when happy champions move to new companies (where past champions convert 3x–5x faster).
- **Siloed external AI tools** that cannot read live Jira renewal risk or execute Atlassian playbooks.

**ChurnRelay** solves all four natively inside Atlassian Cloud.

---

## Core Capabilities

| Capability | Forge Module / API | What It Delivers |
| :--- | :--- | :--- |
| **Renewal Radar Issue Panel** | `jira:issuePanel` (`@forge/react`) | Attach/manage champions on any Jira issue, view transparent 0–100 Risk Score breakdown with clickable open Jira bug & Confluence links, trigger simulated moves, and launch Save/Expansion playbooks in 1 click. |
| **Portfolio Dashboard** | `jira:projectPage` (`@forge/react`) | Executive KPI bar (Total ARR Tracked, ARR at High Risk, Active Champion Alerts, Open Warm Expansion Leads), risk-sorted portfolio table, chronological Champion Move Feed, **1-click Seed Demo Portfolio**, and BYOK API Settings. |
| **Hybrid Signal Engine** | `scheduledTrigger` + BYOK Fetch | Live BYOK people-enrichment connectors (**Monid**, **Apollo**, **Custom Webhook**) stored securely via `kvs.setSecret`, paired with a **deterministic Demo Simulator** (`PRIMARY_DEPARTURE`, `INTERNAL_PROMOTION`, `EXEC_EXIT`) running the exact same pipeline. |
| **Transparent Risk Engine (0–100)** | Pure TypeScript (`src/engine/riskEngine.ts`) | Weighted scoring across **Champion Move Severity (40)** + **Renewal Urgency (25)** + **Live Jira/JSM Bug Pressure (20)** + **Single-Threaded Exposure (15)** with explicit evidence bullets. |
| **Dual Revenue Playbooks** | Jira REST v3 + Confluence REST v2 | **Save Playbook:** labels ticket `churn-at-risk`, posts summary comment, creates High-priority *Executive Save Plan* task, and auto-publishes a 5-section **Confluence Champion Handoff Brief**.<br>**Warm Expansion Playbook:** creates a *Warm Expansion Lead* Jira task for the champion's new company with personalized outreach referencing past wins. |
| **ChurnRelay Copilot** | `rovo:agent` + `rovo:skill` + `action` | Native Rovo Agent backed by `skills/renewal-defense/SKILL.md` and 4 shared Forge Actions to triage churn risk and run both playbooks conversationally. |
| **Atlassian MCP Server** | `rovo:mcp` + root [`SKILL.md`](./SKILL.md) | Exposes all 4 Forge Actions as permission-aware MCP tools for Claude Desktop, Cursor, and external GTM/CS agents. |

---

## Architecture & Repository Layout

```text
ChurnRelay/
├── manifest.yml                       # Forge manifest (UI Kit, scheduledTrigger, 4 actions, rovo:skill, rovo:agent, rovo:mcp)
├── SKILL.md                           # Open-source MCP client skill for Claude Desktop / Cursor / external agents
├── skills/renewal-defense/SKILL.md    # Bundled Forge rovo:skill playbook for ChurnRelay Copilot
├── prompts/copilot.md                 # Reference system prompt for ChurnRelay Copilot
├── docs/
│   ├── PRD.md                         # Full Product Requirements Document
│   ├── ARCHITECTURE.md                # Mermaid architecture, KVS schema, & privacy guardrails
│   └── DEMO_AND_SUBMISSION.md         # Judge fast-path guide, 4:30 demo storyboard, & submission checklist
├── src/
│   ├── index.ts                       # Forge backend handler exports
│   ├── types/models.ts                # Core domain TypeScript interfaces
│   ├── storage/kvsStore.ts            # @forge/kvs CRUD + encrypted secret key storage
│   ├── engine/riskEngine.ts           # Transparent 0-100 Contextual Renewal Risk Scorer
│   ├── signals/                       # Hybrid BYOK API connectors + deterministic Demo Simulator
│   ├── services/                      # Jira REST v3 (/rest/api/3/search/jql) & Confluence REST v2 services
│   ├── playbooks/                     # Save Playbook, Warm Expansion Playbook, Portfolio & Demo Seeder
│   ├── resolvers/uiResolver.ts        # @forge/resolver endpoints for Issue Panel & Project Page
│   ├── actions/                       # Shared Rovo/MCP Forge actions + daily scheduled scan trigger
│   └── frontend/                      # Native @forge/react UI Kit Issue Panel & Project Dashboard
└── tests/                             # Vitest unit tests (risk engine, signal engine, playbooks)
```

---

### 1-Click Public Installation (Codegeist 2026 Evaluators)
Install **ChurnRelay** (`production` `v2.0.0`) directly onto any Jira Cloud site:
- **[Install ChurnRelay for Jira](https://developer.atlassian.com/console/install/91f6950f-eac0-4d21-a43f-487276e925f1?signature=AYABeHJd2zLyYaTamfhv2ahTEBgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBMbYlZYZ9iRcO0HbaTna3lAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDMphA8hk%2Fytkz1vZmgIBEIA7k7%2FnzWVGxIy%2Bs7tN%2FSVL5y39V6TNAn8KKPFTD%2BWwymX5FZvrJH%2FpykMJqq%2BgXKVP9JAw6c5PEi8D%2BlUAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFQu8mHIqyPXMD6JxwBqHfuAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMCAVag5bBiTQ%2FEkpMAgEQgDvor835IinjxRO5bZZuPoI0vLSRFgwoM6WSo2qLrilhvMSL3f2qxgYOp%2FNSVIjrZn3uC2dOk3IGAapWagAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEASsx9TxtUWmKrMugIQTm2jgAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyb4vtGxB0%2BzbyzjjACARCAO2a4v4klFDvqSgCN%2F11W4g%2BfA1Qrg9lkV4j%2FTlUMaNpYWAQ%2FPCCnZA5vaclIRVqb3Kue0nsfOpLZ25KDAgAAAAAMAAAQAAAAAAAAAAAAAAAAAFXfRouowCybvjc7AWi0zQ7%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLYBk2ifjvNvdeBWOcRBLX%2BeyKVlp4PnA8SUKT7ycMzhvM2ogSgulSUof%2FAmwP0mxaTwskAvoxkAc307k9QcyJCXME%3D&product=jira)**

---

## Quick Start (Local Development & Deployment)

### Prerequisites
- Node.js `>= 22.x`
- Atlassian Forge CLI (`npm install -g @forge/cli`)
- An Atlassian Cloud Developer Site with **Jira**, **Confluence**, and **Rovo** enabled

### 1. Install Dependencies & Verify Locally
```bash
npm install
npm run typecheck
npm test
```

### 2. Register, Lint & Deploy to Atlassian Forge
```bash
forge login
forge register ChurnRelay
forge lint
forge deploy
forge install --product jira
forge install --product confluence
```

### 3. Judge / Evaluator Fast-Path (< 3 Minutes, Zero External Keys Required)
1. Open any Jira project → click **ChurnRelay Dashboard** in the left sidebar.
2. Click **Seed Demo Portfolio** to create 3 realistic renewal accounts (Acme Corp \$120k, Northstar Labs \$85k, Globex Systems \$210k), live open Jira support bugs, and 5 champions.
3. Open **Acme Corp's Renewal Ticket** → expand **ChurnRelay Radar** → open the **Simulate Signal** tab → click **Trigger Simulated Champion Move** (*Primary Champion Departure → Beta Inc*).
4. Watch the Risk Score surge to **Critical** with live evidence links to real Jira bugs and single-threaded exposure.
5. Open **Rovo Chat → ChurnRelay Copilot** and ask:
   > *"Which renewing account is at highest churn risk right now? Run both the Save Playbook and the Warm Expansion Playbook for it."*
6. Inspect the auto-created **Executive Save Plan** task, the published **Confluence Champion Handoff Brief**, and the **Warm Expansion Lead** ticket for Sarah Chen @ Beta Inc.

---

## Connecting External AI Clients via `rovo:mcp`

ChurnRelay exposes its 4 actions through Atlassian's `rovo:mcp` module (`churnrelay-mcp`):
- `get-account-risk-context`
- `run-champion-scan`
- `execute-save-playbook`
- `execute-expansion-playbook`

Load the included open-source [`SKILL.md`](./SKILL.md) into Claude Desktop, Cursor, or your custom MCP agent after connecting to your Atlassian site's MCP server, then ask:
> *"Which renewing accounts in Jira have a Risk Score above 60 right now, and what open P1 bugs are blocking them?"*

---

## Privacy & Data Policy Compliance

- **Zero External PII in Teamwork Graph:** LinkedIn URLs, contact profiles, and BYOK enrichment responses remain strictly inside tenant-scoped Forge App Storage (`@forge/kvs`) or transient request memory.
- **Encrypted API Keys:** External provider keys are persisted via `kvs.setSecret` and never exposed to the frontend UI.
- **Permission-Aware Execution:** Interactive UI, Rovo, and MCP invocations execute via `api.asUser()`, honoring Atlassian Jira and Confluence permissions.
