# ChurnRelay

**Never drop the renewal baton when a customer champion moves.**

[![Atlassian Forge](https://img.shields.io/badge/Atlassian_Forge-0052CC?style=flat-square&logo=atlassian&logoColor=white)](https://developer.atlassian.com/platform/forge/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Node.js 22](https://img.shields.io/badge/Node.js-22.x-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Vitest](https://img.shields.io/badge/Tests-14%20Passing-6E9F18?style=flat-square&logo=vitest&logoColor=white)](./tests)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](./LICENSE)

ChurnRelay is a native **Atlassian Forge** application for **Jira**, **Confluence**, **Rovo**, and **Atlassian MCP (`rovo:mcp`)**. It tracks customer champions on renewal tickets, detects job changes or promotions, scores renewal risk transparently using live Jira and Confluence context, and automates dual revenue playbooks — protecting at-risk ARR while capturing warm expansion leads at a champion's new company.

**[Install ChurnRelay on Jira (Production)](https://developer.atlassian.com/console/install/91f6950f-eac0-4d21-a43f-487276e925f1?signature=AYABeHJd2zLyYaTamfhv2ahTEBgAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBMbYlZYZ9iRcO0HbaTna3lAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDMphA8hk%2Fytkz1vZmgIBEIA7k7%2FnzWVGxIy%2Bs7tN%2FSVL5y39V6TNAn8KKPFTD%2BWwymX5FZvrJH%2FpykMJqq%2BgXKVP9JAw6c5PEi8D%2BlUAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFQu8mHIqyPXMD6JxwBqHfuAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMCAVag5bBiTQ%2FEkpMAgEQgDvor835IinjxRO5bZZuPoI0vLSRFgwoM6WSo2qLrilhvMSL3f2qxgYOp%2FNSVIjrZn3uC2dOk3IGAapWagAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEASsx9TxtUWmKrMugIQTm2jgAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAyb4vtGxB0%2BzbyzjjACARCAO2a4v4klFDvqSgCN%2F11W4g%2BfA1Qrg9lkV4j%2FTlUMaNpYWAQ%2FPCCnZA5vaclIRVqb3Kue0nsfOpLZ25KDAgAAAAAMAAAQAAAAAAAAAAAAAAAAAFXfRouowCybvjc7AWi0zQ7%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADLYBk2ifjvNvdeBWOcRBLX%2BeyKVlp4PnA8SUKT7ycMzhvM2ogSgulSUof%2FAmwP0mxaTwskAvoxkAc307k9QcyJCXME%3D&product=jira)** · [Architecture](#architecture) · [Quick Start](#quick-start) · [MCP & Rovo](#rovo-agent--atlassian-mcp) · [Docs](./docs/PRD.md)

---

## Capabilities

| Capability | Forge Module | Description |
| :--- | :--- | :--- |
| **Renewal Radar** | `jira:issuePanel` | Track champions on any Jira issue, view a transparent 0–100 risk breakdown with live bug links, simulate job moves, and launch playbooks in one click. |
| **Portfolio Dashboard** | `jira:projectPage` | Executive KPI bar (ARR tracked, ARR at high risk, active alerts, warm leads), risk-sorted account table, move feed, 1-click Demo Seeder, and BYOK settings. |
| **Hybrid Signal Engine** | `scheduledTrigger` | Daily or on-demand job-change checks via live BYOK APIs (**Monid**, **Apollo**, **Custom Webhook**) plus a deterministic Demo Simulator (`PRIMARY_DEPARTURE`, `INTERNAL_PROMOTION`, `EXEC_EXIT`). |
| **Transparent Risk Engine** | `src/engine/riskEngine.ts` | Pure TypeScript 0–100 scorer combining Champion Move Severity (`40`), Renewal Urgency (`25`), Live Jira/JSM Bug Pressure (`20`), and Single-Threaded Exposure (`15`). |
| **Dual Revenue Playbooks** | Jira v3 + Confluence v2 | **Save Playbook:** labels ticket `churn-at-risk`, creates an *Executive Save Plan* task, and publishes a 5-section **Confluence Champion Handoff Brief**.<br>**Expansion Playbook:** creates a *Warm Expansion Lead* Jira ticket targeting the champion's new company with tailored outreach copy. |
| **ChurnRelay Copilot** | `rovo:agent` + `rovo:skill` | Native Rovo Agent backed by [`skills/renewal-defense/SKILL.md`](./skills/renewal-defense/SKILL.md) to triage renewal risk and execute playbooks conversationally. |
| **Atlassian MCP Server** | `rovo:mcp` | Exposes all 4 Forge actions as permission-aware MCP tools for Claude Desktop, Cursor, and external GTM/CS agents via [`SKILL.md`](./SKILL.md). |

---

## Architecture

```mermaid
flowchart LR
  User["CSM / RevOps"]
  UI["Forge UI Kit\n(Issue Panel & Dashboard)"]
  Rovo["Rovo Agent\n(ChurnRelay Copilot)"]
  MCP["Atlassian MCP\n(rovo:mcp + SKILL.md)"]
  Backend["Forge Serverless Backend\n(Resolver + 4 Actions + Trigger)"]
  Engine["Pure Risk Engine\n(0–100 Scorer)"]
  KVS[("Forge KVS\n(Tenant Storage + Secrets)")]
  Atlassian["Jira REST v3 &\nConfluence REST v2"]
  External["BYOK People APIs\n(Monid / Apollo / Custom)"]

  User --> UI
  User --> Rovo
  MCP --> Backend
  UI --> Backend
  Rovo --> Backend
  Backend --> Engine
  Backend --> KVS
  Backend --> Atlassian
  Backend -. "Optional BYOK" .-> External

  style User fill:#1e1b4b,stroke:#6366f1,stroke-width:2px,color:#fff
  style UI fill:#1e1b4b,stroke:#6366f1,stroke-width:2px,color:#fff
  style Rovo fill:#2e1065,stroke:#8b5cf6,stroke-width:2px,color:#fff
  style MCP fill:#2e1065,stroke:#8b5cf6,stroke-width:2px,color:#fff
  style Backend fill:#0f172a,stroke:#3b82f6,stroke-width:2px,color:#fff
  style Engine fill:#022c22,stroke:#10b981,stroke-width:2px,color:#fff
  style KVS fill:#0f172a,stroke:#3b82f6,stroke-width:2px,color:#fff
  style Atlassian fill:#0f172a,stroke:#3b82f6,stroke-width:2px,color:#fff
  style External fill:#4c0519,stroke:#ef4444,stroke-width:2px,color:#fff
```

### Dual Playbook Execution Flow

```mermaid
sequenceDiagram
  actor User as CSM / Rovo Copilot / MCP Client
  participant App as ChurnRelay (Forge)
  participant Jira as Jira REST v3
  participant Conf as Confluence REST v2

  User->>App: Execute Save Playbook
  App->>Jira: Add "churn-at-risk" label + summary comment
  App->>Conf: Publish 5-section Champion Handoff Brief
  App->>Jira: Create High-priority "Executive Save Plan" task
  App-->>User: Return Save Plan key + Confluence Brief URL

  User->>App: Execute Warm Expansion Playbook
  App->>Jira: Create "Warm Expansion Lead" for new company
  App-->>User: Return Warm Lead key + personalized outreach draft
```

---

## Quick Start

### 1-Click Evaluation (No External API Keys Needed)

1. Install ChurnRelay onto your Jira Cloud site (or deploy locally below).
2. Open any Jira project → select **ChurnRelay Dashboard** from the project navigation.
3. Click **Seed Demo Portfolio** to create 3 realistic renewal accounts (**Acme Corp**, **Northstar Labs**, **Globex Systems**), live open Jira bugs, and 5 champions.
4. Open **Acme Corp's Renewal Ticket** → expand **ChurnRelay Radar** → open **Simulate Signal** → click **Trigger Simulated Champion Move**.
5. Watch the risk score jump to **Critical**, then trigger **Execute Save Playbook + Brief** and **Create Warm Expansion Lead** — or ask **ChurnRelay Copilot** in Rovo Chat.

### Local Development & Deployment

**Prerequisites:** Node.js `>= 22.x`, `@forge/cli`, and an Atlassian Cloud developer site with Jira, Confluence, and Rovo.

```bash
git clone https://github.com/faithabiodun/ChurnRelay.git
cd ChurnRelay
npm install
npm run typecheck
npm test
```

Deploy to your own Atlassian Cloud site:

```bash
forge login
forge register ChurnRelay
forge lint
forge deploy
forge install --product jira
forge install --product confluence
```

---

## Rovo Agent & Atlassian MCP

Four Forge `action` modules power both **ChurnRelay Copilot** (`rovo:agent`) and external MCP clients (`rovo:mcp`):

| Action Tool | Verb | Purpose |
| :--- | :---: | :--- |
| `get-account-risk-context` | `GET` | Fetch tracked champions, recent moves, open Jira bugs, and 0–100 risk breakdown. |
| `run-champion-scan` | `UPDATE` | Scan champions via live BYOK API or deterministic simulation preset. |
| `execute-save-playbook` | `CREATE` | Flag renewal `churn-at-risk`, create Save Plan task, and publish Confluence Handoff Brief. |
| `execute-expansion-playbook` | `CREATE` | Create Warm Expansion Lead ticket for a departed champion's new company. |

Connect Claude Desktop, Cursor, or any MCP client to your Atlassian site's MCP server using the included open-source [`SKILL.md`](./SKILL.md), then prompt:

> *"Which renewing accounts in Jira have a Risk Score above 60 right now, and what open P1 bugs are blocking them?"*

---

## Privacy & Security

- **Tenant-Isolated Storage:** Account metadata and tracked champion records live strictly inside `@forge/kvs` — no external developer database and zero external PII written to the Atlassian Teamwork Graph.
- **Encrypted Credentials:** Optional BYOK API keys are stored via `kvs.setSecret` and never exposed to the frontend UI.
- **Permission-Aware API Calls:** Interactive UI, Rovo, and MCP operations execute with `api.asUser()`.

See [PRIVACY.md](./PRIVACY.md) and [TERMS.md](./TERMS.md) for full details.

---

## Documentation & License

- [Product Requirements Document](./docs/PRD.md) · [Architecture Details](./docs/ARCHITECTURE.md) · [Demo & Submission Guide](./docs/DEMO_AND_SUBMISSION.md) · [Agent Guidelines](./AGENTS.md)
- Licensed under the [MIT License](./LICENSE).

[![Readme generated with Dokugen](https://img.shields.io/badge/Generated%20with-Dokugen-brightgreen?style=flat-square)](https://dokugen.samueltuoyo.com)
