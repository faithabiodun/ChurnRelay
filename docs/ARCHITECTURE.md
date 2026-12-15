# ChurnRelay Architecture & Technical Specification

## Overview

**ChurnRelay** is a native Atlassian Forge application (Node.js 22 / TypeScript) that turns external customer champion job-change signals into context-aware Atlassian renewal defense and warm expansion workflows across **Jira**, **Confluence**, **Rovo**, and **Atlassian MCP (`rovo:mcp`)**.

```mermaid
flowchart TB
    subgraph AtlassianUI["Atlassian Cloud UI (@forge/react Native UI Kit)"]
        IP["Jira Issue Panel\n(Champions, Risk Score, Simulate Move, Playbooks)"]
        PP["Jira Project Page\n(Portfolio Dashboard, KPIs, Alerts, Settings)"]
        CB["Confluence Champion Handoff Brief\n(Auto-Published via Confluence REST API v2)"]
    end

    subgraph RovoLayer["Atlassian AI & MCP Layer"]
        RA["Rovo Agent: ChurnRelay Copilot\n(rovo:agent + rovo:skill)"]
        MCP["Atlassian MCP Server\n(rovo:mcp)"]
        EXTAI["External MCP Clients\n(Claude Desktop / Cursor / CS Agents)"]
    end

    subgraph ForgeBackend["Forge Serverless Backend (TypeScript / Node.js 22)"]
        RES["UI Resolver (@forge/resolver)"]
        ACT["Shared Forge Actions (4 action modules)"]
        SCHED["Daily Scheduled Trigger (scheduledTrigger)"]
        SCORE["Contextual Risk Engine (0–100 Transparent Scorer)"]
        SIG["Hybrid Signal Provider (BYOK People API + Demo Simulator)"]
    end

    subgraph DataLayer["Data & Platform APIs"]
        KVS["Forge Key-Value Store (@forge/kvs)"]
        JAPI["Jira & JSM REST API v3 (@forge/api)"]
        CAPI["Confluence REST API v2 (@forge/api)"]
        PAPI["External People API (Monid / Apollo / Custom BYOK)"]
    end

    IP & PP --> RES
    RES --> SCORE & SIG & KVS
    RA --> ACT
    MCP --> ACT
    EXTAI --> MCP
    ACT --> SCORE & JAPI & CAPI & KVS
    SCHED --> SIG
    SIG --> PAPI
    SCORE --> JAPI & CAPI & KVS
    CAPI --> CB
```

## Module Map

| Layer | File(s) | Responsibility |
| :--- | :--- | :--- |
| **Domain Models** | `src/types/models.ts` | Strongly typed entities (`AccountRecord`, `ChampionRecord`, `MoveEvent`, `RiskAssessment`, `AppSettings`). |
| **Storage Layer** | `src/storage/kvsStore.ts` | `@forge/kvs` CRUD with prefix queries (`account:`, `champion:`, `event:`, `settings:`) and encrypted API key storage via `kvs.setSecret`. |
| **Risk Engine** | `src/engine/riskEngine.ts` | Pure, deterministic 0–100 scoring across Champion Move Severity (40), Renewal Urgency (25), Open Support/Bug Pressure (20), and Single-Threaded Exposure (15). |
| **Signal Engine** | `src/signals/signalProvider.ts`, `src/signals/demoData.ts` | Hybrid live BYOK people-enrichment connectors (Monid, Apollo, Custom Webhook) + deterministic Demo Simulator presets (`PRIMARY_DEPARTURE`, `INTERNAL_PROMOTION`, `EXEC_EXIT`). |
| **Atlassian APIs** | `src/services/jiraService.ts`, `src/services/confluenceService.ts` | Jira REST v3 (JQL bug queries, issue creation, labels, ADF comments) and Confluence REST v2 (space discovery, page search, Handoff Brief publishing). |
| **Playbooks** | `src/playbooks/savePlaybook.ts`, `src/playbooks/expansionPlaybook.ts`, `src/playbooks/portfolioService.ts` | Dual autonomous revenue workflows: Save Playbook + Warm Expansion Playbook + 1-click Demo Portfolio seeder. |
| **Forge Interfaces** | `src/resolvers/uiResolver.ts`, `src/actions/rovoActions.ts`, `src/actions/scheduledScan.ts` | Native UI resolvers, 4 Rovo/MCP shared Forge actions, and daily background polling trigger. |
| **Native UI** | `src/frontend/issuePanel.tsx`, `src/frontend/dashboard.tsx` | Native `@forge/react` UI Kit components for Jira Issue Panel and Jira Project Page. |

## Key-Value Storage Layout (`@forge/kvs`)

| Key Pattern | Payload | Purpose |
| :--- | :--- | :--- |
| `account:<issueKey>` | `AccountRecord` | ARR, renewal date, support JQL tag, Confluence space/brief URL. |
| `champion:<issueKey>:<championId>` | `ChampionRecord` | Tracked stakeholder role, influence level, status, prior/new company & title. |
| `event:<reverseTs>:<eventId>` | `MoveEvent` | Chronological champion move feed (sorted newest-first via reverse timestamp). |
| `settings:config` | `AppSettings` | Active signal provider, custom endpoint URL, default Confluence space, auto-comment toggle. |
| `secret:provider-api-key` | `string` (via `kvs.setSecret`) | Encrypted BYOK API key — never returned to the frontend in plaintext. |

## Privacy & Atlassian Data Policy Compliance

- **Zero PII in Teamwork Graph:** External contact details (LinkedIn URLs, enrichment responses) remain exclusively inside tenant-scoped Forge App Storage (`@forge/kvs`) or are fetched transiently on demand.
- **Encrypted Secret Handling:** BYOK provider API keys are persisted with `kvs.setSecret` / `kvs.getSecret` and never exposed in UI responses or logs.
- **Permission-Aware Execution:** Jira and Confluence API calls use `asUser()` when triggered interactively and `asApp()` for scheduled background scans, respecting Atlassian Cloud scopes declared in `manifest.yml`.
