# Product Requirements Document (PRD): **ChurnRelay**

**Tagline:** *Never drop the renewal baton when a customer champion moves.*  
**Subtitle for Devpost:** *ChurnRelay — Champion-Move & Renewal Radar for Jira, Confluence, Rovo & MCP*  
**Hackathon:** Atlassian Codegeist 2026 (*"Build with context. Ship with confidence."*)  
**Submission Deadline:** December 22, 2026 at 12:00 PM PST  
**Target Main Track:** **Apps for Business Teams** (\$15,000 / \$8,000 / \$5,000)  
**Target Bonus Awards:**
- **Best Rovo Agents** (\$1,500) — `rovo:agent` + `rovo:skill` + `action`
- **Best Atlassian MCP App** (\$1,500) — `rovo:mcp` + open-source `SKILL.md`
- *(Stretch)* **Best Marketplace Published App** (\$1,500) — Marketplace draft/listing review ticket

---

## 1. Executive Summary

In B2B companies, renewals rarely fail overnight — they fail quietly when the customer's internal **champion** (the person who bought and advocated for the product) leaves the company or changes roles. Customer Success and Account teams typically manage customer onboarding, renewals, escalations, and QBR documentation across **Jira**, **Jira Service Management (JSM)**, and **Confluence**, yet they have zero automated visibility into external champion turnover — and when a departure finally surfaces, vital context is scattered across tickets and wiki pages.

**ChurnRelay** is a native **Atlassian Forge** application built in TypeScript that turns external champion job-change signals into **context-aware Atlassian workflows**:
1. **Tracks key customer champions** directly on Jira Account/Renewal issues and in a unified Jira Project Dashboard.
2. **Detects job changes & promotions** via a hybrid signal engine (scheduled/on-demand live BYOK people-enrichment API + a deterministic 1-click Demo Simulator so judges can test end-to-end without rate limits or third-party keys).
3. **Synthesizes internal Atlassian context** by pulling live Jira renewal dates, ARR values, open Jira/JSM support bugs, and Confluence account notes to compute a transparent **Renewal Risk Score (0–100)**.
4. **Automates dual revenue playbooks via a Rovo Agent (`ChurnRelay Copilot`)**:
   - **Save Playbook (Protect Current Account):** Flags the renewal ticket `At-Risk`, creates a prioritized *"Executive Save Plan"* Jira task, and auto-generates a **Confluence Champion Handoff Brief** grounded in past ticket & QBR history.
   - **Expansion Playbook (Capture Warm Lead):** Spawns a *"Warm Expansion Lead"* Jira task for the champion's **new company** with a tailored outreach draft referencing their past wins.
5. **Exposes Atlassian context outward via `rovo:mcp`**, enabling external AI clients (Claude Desktop, Cursor, sales/CS agents) to query live renewal risk and trigger playbooks securely with user permissions.

---

## 2. Problem Statement & Business Impact

| Pain Point | What Happens Today | How ChurnRelay Solves It |
| :--- | :--- | :--- |
| **Silent Churn Risk** | A customer champion leaves; the CSM finds out 2 weeks before a \$100k renewal when emails bounce. | Automated detection immediately flags the Jira renewal ticket and calculates contextual risk based on days-to-renewal + open support bugs. |
| **Scattered Handoff Context** | When re-engaging a new stakeholder at the customer, the CSM spends hours digging through Jira issues, JSM escalations, and Confluence QBR pages. | Rovo Agent reads the account's Jira + Confluence history and generates a ready-to-use **Confluence Handoff Brief** in one click. |
| **Missed Warm Expansion** | Past champions convert 3×–5× faster at their new companies, but teams forget to follow up with context. | Automatically creates a warm expansion Jira ticket for the new company referencing the champion's prior goals and wins. |
| **Siloed AI Tools** | External AI sales/CS assistants have no access to live Jira renewal risk or open bugs. | `rovo:mcp` exposes clean, permission-aware MCP tools directly from Forge. |

---

## 3. Target Personas & Core User Stories

### Persona A: Customer Success Manager (CSM) — *Primary Jira/Confluence User*
- *"As a CSM, I want to see the tracked champions and live Renewal Risk Score right inside my Jira Renewal ticket so I know immediately if an account is single-threaded or at risk."*
- *"As a CSM, when a champion leaves, I want one click (or a Rovo prompt) to flag the renewal, spin up a Save Plan task, and write a Confluence Handoff Brief summarizing open bugs and past meeting notes."*

### Persona B: Account Executive / RevOps Lead — *Dashboard & Expansion User*
- *"As a RevOps lead, I want a Jira Project Dashboard showing all accounts sorted by Renewal Risk Score, total ARR at risk, and recent champion promotions/moves."*
- *"As an AE, when a happy champion joins a new target company, I want a Jira Warm Expansion ticket created automatically with context from their old account."*

### Persona C: External AI Agent User — *MCP Consumer*
- *"As a CS ops engineer using Claude Desktop or a custom agent, I want to call ChurnRelay's Atlassian MCP tools to ask which accounts renewing in the next 60 days had a champion move and open P1 bugs."*

### Persona D: Codegeist 2026 Judge — *Evaluator Persona (Critical!)*
- *"As a judge installing ChurnRelay on a fresh dev site, I want a 1-click 'Load Demo Portfolio' + 'Simulate Champion Move' flow so I can experience the entire detection → risk scoring → Rovo Agent → Confluence Handoff Brief → MCP loop in under 3 minutes without needing third-party API accounts."*

---

## 4. Technical Architecture

```mermaid
flowchart TB
    subgraph AtlassianUI["Atlassian Cloud UI (Forge UI Kit - @forge/react)"]
        IP["Jira Issue Panel\n(Account Champions + Risk Score)"]
        PP["Jira Project Page\n(ChurnRelay Portfolio Dashboard + Settings)"]
        CB["Confluence Byline / Handoff Brief\n(Auto-Generated Account Recovery Doc)"]
    end

    subgraph RovoLayer["Atlassian AI & MCP Layer"]
        RA["Rovo Agent: ChurnRelay Copilot\n(rovo:agent + rovo:skill)"]
        MCP["Atlassian MCP Server\n(rovo:mcp)"]
        EXTAI["External MCP Clients\n(Claude / Cursor / Agents)"]
    end

    subgraph ForgeBackend["Atlassian Forge Serverless Backend (TypeScript / Node.js 22)"]
        RES["UI Resolver\n(@forge/resolver)"]
        ACT["Forge Actions\n(Shared by Rovo + MCP)"]
        SCHED["Scheduled Trigger\n(Hourly/Daily Check)"]
        SCORE["Contextual Risk Engine\n(0-100 Weighted Scorer)"]
        SIG["Hybrid Signal Provider\n(BYOK People API + Demo Simulator)"]
    end

    subgraph DataLayer["Data & Platform APIs"]
        KVS["Forge Key-Value Store\n(@forge/kvs)"]
        JAPI["Jira & JSM REST API v3\n(@forge/api)"]
        CAPI["Confluence REST API v2\n(@forge/api)"]
        PAPI["External People API\n(Monid / Apollo / PDL - Optional BYOK)"]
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

### Privacy & Policy Guardrails
> [!IMPORTANT]
> **Atlassian Data Policy Compliance:** External contact details (LinkedIn URLs, work emails, enrichment API responses) are stored **exclusively inside Forge App Storage (`@forge/kvs`)** or fetched on demand. ChurnRelay does **not** push personal emails or third-party PII into the Teamwork Graph.

---

## 5. Detailed Functional Requirements

### F1. Account & Champion Registry (`jira:issuePanel` + `jira:projectPage`)
- **Attach Champions to Any Jira Issue:** From the `jira:issuePanel`, users can add/edit/remove champions tied to that issue's account:
  - `fullName`, `roleTitle`, `companyName`, `linkedinUrl` (optional), `influenceLevel` (`Primary Champion` | `Executive Sponsor` | `Power User`), `status` (`Active` | `Promoted` | `Moved Company` | `Departed`), `previousCompany`, `previousTitle`, `lastCheckedAt`.
- **Account Metadata Panel:** Stores/displays `accountName`, `arrUsd` (Annual Recurring Revenue), `renewalDate` (ISO date), `confluenceSpaceKey`, `linkedConfluencePageId`, and `supportLabel` (to query related open Jira/JSM bugs).
- **Portfolio Dashboard (`jira:projectPage`):**
  - Top KPI bar: **Total ARR Tracked**, **ARR at High Risk**, **Active Champion Alerts**, **Open Warm Expansion Leads**.
  - Filterable table of all tracked accounts sorted by **Risk Score (descending)** with status lozenges (`CRITICAL`, `HIGH`, `MODERATE`, `HEALTHY`).
  - **1-Click "Seed Sample Accounts" button** for fresh installations: creates 3 realistic sample Jira Renewal tickets in the current project + populates 5 champions so the workspace comes alive immediately.

### F2. Hybrid Job-Change Detection Engine
- **Mode 1 — Live BYOK People API (Real External Integration):**
  - Settings tab allows admins to choose a provider (`Monid / findpeople.so`, `Apollo`, `People Data Labs`, or `Custom Webhook Endpoint`) and save an API key securely in `@forge/kvs` (secret storage).
  - Backend checks each tracked champion's current company & title against their stored baseline and records structured `MoveEvent` deltas (`MOVED_COMPANY`, `PROMOTED`, `TITLE_CHANGE`, `NO_CHANGE`).
- **Mode 2 — Deterministic Demo Simulator (Judge-Proof Reliability):**
  - Available directly in the Issue Panel and Dashboard: **"Simulate Champion Move"** dropdown with realistic presets:
    1. *Primary Champion Departure* (e.g., Sarah Chen moves from **Acme Corp → Beta Inc** as SVP Ops)
    2. *Internal Promotion* (e.g., Marcus Reid promoted from **Director → VP of Engineering** at Northstar — triggers expansion opportunity, lowers churn risk)
    3. *Executive Sponsor Exit* (triggers critical single-threaded alert)
  - Runs the **exact same** detection, risk-scoring, Jira, and Confluence pipeline as live API results — clearly badged as `Simulated Signal` vs `Live API Signal`.
- **Automated Background Polling (`scheduledTrigger`):**
  - Runs automatically on a schedule (e.g., daily) to scan tracked champions and log new alerts into `@forge/kvs` + post a Jira comment on impacted renewal issues.

### F3. Contextual Renewal Risk Scoring Engine (0–100)
Instead of a black-box number, ChurnRelay computes and displays a **transparent breakdown** explaining *why* an account is at risk:

| Signal Factor | Max Weight | Scoring Logic (Live Atlassian + Champion Context) |
| :--- | :---: | :--- |
| **Champion Move Severity** | **40 pts** | Primary Champion departed/moved (`+40`), Executive Sponsor departed (`+30`), Power User departed (`+15`), Champion promoted (`+0`, flags expansion). |
| **Renewal Urgency** | **25 pts** | Renewal ≤ 30 days (`+25`), 31–60 days (`+18`), 61–90 days (`+10`), > 90 days (`+4`). |
| **Open Support / Bug Pressure** | **20 pts** | Queried live via Jira REST API (`JQL`) for open issues/bugs matching the account label/text: ≥ 2 High/Highest priority bugs (`+20`), 1 High bug (`+12`), any open bugs (`+6`). |
| **Single-Threaded Exposure** | **15 pts** | Only 0–1 remaining `Active` champions on the account (`+15`), 2 active (`+6`), 3+ active (`+0`). |

- **Risk Tiers:** `0–29` Healthy (Green) · `30–54` Moderate (Yellow) · `55–74` High (Orange) · `75–100` Critical (Red).
- **UI Display:** Every factor renders as an explicit evidence bullet with clickable links to the actual open Jira tickets and Confluence pages.

### F4. Rovo Agent (`ChurnRelay Copilot`) + `rovo:skill` + `action`s
- **Agent Persona (`rovo:agent`):** Named **ChurnRelay Copilot**, embedded in Jira & Confluence Rovo Chat.
- **Bundled Playbook Skill (`rovo:skill`):** `skills/renewal-defense/SKILL.md` containing structured CS/RevOps decision rules:
  - How to assess single-threaded renewal risk using live tickets and Confluence QBRs.
  - When to execute the **Save Playbook** vs. the **Warm Expansion Playbook** vs. **Promotion Congratulation Playbook**.
  - Required sections for an executive-grade Confluence Handoff Brief.
- **Reusable Forge Actions (`action`):**
  1. `get-account-risk-context` (`GET`) — Returns champion roster, recent moves, computed Risk Score breakdown, open Jira bugs, and linked Confluence summaries for an issue/account (or all high-risk accounts).
  2. `run-champion-scan` (`GET` / `CREATE`) — Runs a live or simulated job-change check for a specific account or portfolio.
  3. `execute-save-playbook` (`CREATE`) — Updates the renewal issue (adds `churn-at-risk` label + summary comment), creates a High-priority **"Executive Save Plan"** Jira subtask/task, and creates a formatted **Confluence Champion Handoff Brief** page returning its live URL.
  4. `execute-expansion-playbook` (`CREATE`) — Creates a **"Warm Expansion Lead"** Jira issue targeting the champion's new company, pre-populated with personalized outreach copy citing past wins from the original account's Jira/Confluence history.

### F5. Atlassian MCP Server (`rovo:mcp`)
- Exposes `get-account-risk-context`, `run-champion-scan`, `execute-save-playbook`, and `execute-expansion-playbook` via `rovo:mcp` in `manifest.yml`.
- Includes an open-source `SKILL.md` in the repository README so external MCP clients (Claude Desktop, Cursor, custom GTM agents) can connect to Atlassian's MCP server and immediately run queries like:
  - *"Which renewing accounts in Jira have a Risk Score above 60 right now?"*
  - *"Draft and publish the Confluence handoff brief for Acme Corp and create the warm lead ticket for Sarah's new company."*

### F6. Confluence Champion Handoff Brief (Auto-Published)
When `execute-save-playbook` runs, Forge calls Confluence REST API v2 (`/wiki/api/v2/pages`) to publish a clean, structured wiki page containing:
1. **Executive Risk Summary** (Risk Score, ARR at stake, Days to Renewal, Champion Departure details)
2. **Active vs. Departed Stakeholder Map** (Table)
3. **Open Jira / JSM Escalations & Blockers** (Live issue keys + priorities + statuses)
4. **Recommended 7-Day Save Plan** (Action checklist)
5. **Draft Outreach Template** (Tailored to the remaining stakeholders at the account)

---

## 6. Data Model (`@forge/kvs` TypeScript Schema)

All state is persisted in Forge Key-Value Store (`@forge/kvs`) with clean key prefixes for fast `beginsWith` querying:

```typescript
// Key: account:<issueKey>
export interface AccountRecord {
  issueKey: string;              // e.g., "CS-12"
  projectKey: string;            // e.g., "CS"
  accountName: string;           // e.g., "Acme Corp"
  arrUsd: number;                // e.g., 120000
  renewalDate: string;           // ISO YYYY-MM-DD
  supportQueryTag: string;       // Label or keyword to match open Jira/JSM bugs
  confluenceSpaceId?: string;    // Target space ID for Handoff Briefs
  lastBriefUrl?: string;         // URL of most recent auto-generated Confluence brief
  updatedAt: string;
}

// Key: champion:<issueKey>:<championId>
export interface ChampionRecord {
  id: string;
  issueKey: string;
  fullName: string;
  roleTitle: string;
  companyName: string;
  influenceLevel: 'PRIMARY_CHAMPION' | 'EXECUTIVE_SPONSOR' | 'POWER_USER';
  status: 'ACTIVE' | 'PROMOTED' | 'MOVED_COMPANY' | 'DEPARTED';
  linkedinUrl?: string;
  previousTitle?: string;
  previousCompany?: string;
  newCompany?: string;
  newTitle?: string;
  signalSource: 'MANUAL' | 'LIVE_API' | 'SIMULATED';
  lastCheckedAt: string;
}

// Key: event:<timestamp>:<eventId>
export interface MoveEvent {
  id: string;
  issueKey: string;
  accountName: string;
  championId: string;
  championName: string;
  eventType: 'MOVED_COMPANY' | 'PROMOTED' | 'DEPARTED';
  fromRole: string;
  fromCompany: string;
  toRole?: string;
  toCompany?: string;
  signalSource: 'LIVE_API' | 'SIMULATED';
  detectedAt: string;
  playbookExecuted: boolean;
}

// Key: settings:config (API key stored via kvs.setSecret)
export interface AppSettings {
  provider: 'SIMULATOR' | 'MONID' | 'APOLLO' | 'CUSTOM';
  customEndpointUrl?: string;
  defaultConfluenceSpaceId?: string;
  autoCommentOnMove: boolean;
}
```

---

## 7. Forge `manifest.yml` Blueprint

```yaml
app:
  id: ari:cloud:ecosystem::app/<GENERATED_ON_FORGE_REGISTER>
  runtime:
    name: nodejs22.x
  rovo:
    title: "ChurnRelay"
    description: "Champion-move detection, contextual renewal risk scoring, and automated Save & Expansion playbooks for Jira and Confluence."

modules:
  jira:issuePanel:
    - key: churnrelay-issue-panel
      resource: issue-panel-ui
      resolver:
        function: ui-resolver
      render: native
      title: ChurnRelay Radar
      icon: https://developer.atlassian.com/platform/forge/images/icons/issue-panel-icon.svg

  jira:projectPage:
    - key: churnrelay-dashboard
      resource: dashboard-ui
      resolver:
        function: ui-resolver
      render: native
      title: ChurnRelay Dashboard

  scheduledTrigger:
    - key: churnrelay-daily-scan
      function: scheduled-scan-fn
      interval: day

  action:
    - key: get-account-risk-context
      name: Get Account Renewal Risk Context
      function: action-get-context
      actionVerb: GET
      description: Retrieve tracked champions, job changes, open Jira bugs, and contextual renewal risk score for an account or entire portfolio.
    - key: run-champion-scan
      name: Scan Champions for Job Changes
      function: action-scan-champions
      actionVerb: UPDATE
      description: Check tracked champions for job changes or promotions via live API or demo simulation.
    - key: execute-save-playbook
      name: Execute Renewal Save Playbook
      function: action-save-playbook
      actionVerb: CREATE
      description: Flag renewal ticket At-Risk, create an Executive Save Plan Jira task, and publish a Confluence Champion Handoff Brief.
    - key: execute-expansion-playbook
      name: Execute Warm Expansion Playbook
      function: action-expansion-playbook
      actionVerb: CREATE
      description: Create a Warm Expansion Lead Jira ticket targeting a departed champion's new company with context from their prior account.

  rovo:skill:
    - key: renewal-defense-skill
      name: Renewal Defense & Champion Handoff
      description: Playbook rules for scoring champion-departure churn risk and executing Save vs Expansion workflows.
      path: ./skills/renewal-defense

  rovo:agent:
    - key: churnrelay-copilot
      name: ChurnRelay Copilot
      description: Protects renewals and captures warm expansion leads when customer champions change jobs.
      prompt: ./prompts/copilot.md
      skills:
        - renewal-defense-skill
      actions:
        - get-account-risk-context
        - run-champion-scan
        - execute-save-playbook
        - execute-expansion-playbook
      conversationStarters:
        - "Which renewing accounts are at highest churn risk right now?"
        - "Run a champion move check and summarize what changed."
        - "Execute the Save Playbook and publish a Confluence Handoff Brief for Acme Corp."
        - "Create a warm expansion lead for Sarah's move to Beta Inc."

  rovo:mcp:
    - key: churnrelay-mcp
      name: ChurnRelay MCP Tools
      tools:
        - get-account-risk-context
        - run-champion-scan
        - execute-save-playbook
        - execute-expansion-playbook

permissions:
  scopes:
    - storage:app
    - read:jira-work
    - write:jira-work
    - read:page:confluence
    - write:page:confluence
    - read:space:confluence
    - read:me
  external:
    fetch:
      backend:
        - "*.monid.ai"
        - "api.apollo.io"
```

---

## 8. 7-Day Execution Plan (Dec 15 – Dec 22, 2026)

| Day | Date | Milestone & Deliverable |
| :--- | :--- | :--- |
| **Day 1** | **Dec 15** | Environment setup, free Atlassian Developer Site (Jira + Confluence + Rovo), `forge login` + `forge register`, base TypeScript project + working hello-world `jira:issuePanel` deployed. |
| **Day 2** | **Dec 16** | Core backend: `@forge/kvs` data layer (`AccountRecord`, `ChampionRecord`, `MoveEvent`), live Jira JQL open-bug query, and **Contextual Renewal Risk Engine (0–100)** + unit tests. |
| **Day 3** | **Dec 17** | **Jira Issue Panel** (`@forge/react` UI Kit): add/edit champions, display Risk Score breakdown with evidence links, 1-click **"Simulate Champion Move"**, and **"Seed Demo Portfolio"** onboarding button. |
| **Day 4** | **Dec 18** | **Playbooks + Confluence API v2**: implement `execute-save-playbook` (label + comment + Save Plan task + auto-published Confluence Handoff Brief) and `execute-expansion-playbook` (Warm Expansion ticket) + live BYOK external API connector (Monid/Apollo). |
| **Day 5** | **Dec 19** | **Rovo Agent + `rovo:skill` + `rovo:mcp` + Jira Project Dashboard**: wire all 4 actions to `ChurnRelay Copilot` & `rovo:mcp`, polish `SKILL.md` playbook, build Portfolio Dashboard KPIs + Settings tab. |
| **Day 6** | **Dec 20** | End-to-end QA on a **clean Jira + Confluence project**: test live Rovo Chat prompts, test MCP tool invocation from an external MCP client, fix edge cases, polish UI Kit spacing & empty states. |
| **Day 7** | **Dec 21–22** | Record crisp **< 4.5-minute YouTube demo video**, write Devpost submission + installation guide, double-check public install link, submit **at least 6 hours before Dec 22 12:00 PM PST**! *(Optional: submit Marketplace draft listing for the 3rd bonus prize.)* |

---

## 9. Judging Rubric & Demo Video Storyboard (< 5 Minutes)

### Mapping to the 5 Judging Criteria (20% Each)
1. **Technological Implementation (20%):** Full TypeScript Forge app combining `jira:issuePanel`, `jira:projectPage`, `scheduledTrigger`, `@forge/kvs`, Jira REST v3, Confluence REST v2, `rovo:agent`, `rovo:skill`, `action`, `rovo:mcp`, and optional BYOK external enrichment API.
2. **Design (20%):** Native `@forge/react` UI Kit with clear visual hierarchy — risk score badges, scannable factor breakdowns, zero-friction "Seed Demo Portfolio" onboarding, and formatted Confluence briefs.
3. **Potential Impact (20%):** Directly protects recurring B2B revenue (\$100k+ renewals) and generates warm expansion pipeline inside tools teams already live in.
4. **Innovation / Idea (20%):** First native Atlassian app fusing external champion turnover signals with internal Jira/JSM/Confluence context + dual autonomous Save/Expansion playbooks via Rovo & MCP.
5. **Presentation (20%):** Tight narrative demo showing before/after business value in under 4.5 minutes.

### Recommended 4:30 YouTube Demo Script
- **0:00 – 0:40 | The Hook:** Explain silent churn when a champion leaves before renewal + missed warm expansion. Introduce **ChurnRelay**.
- **0:40 – 1:30 | Jira Dashboard & Context:** Show the **ChurnRelay Dashboard** (portfolio ARR, risk scores) and open Acme Corp's **Jira Renewal Ticket** showing the native Issue Panel.
- **1:30 – 2:20 | The Signal + Contextual Scoring:** Trigger a champion move (Sarah leaves Acme Corp → Beta Inc). Show the Risk Score jump to **88/100 Critical** with live breakdown (45 days to renewal + 2 real open P1 Jira bugs + single-threaded exposure).
- **2:20 – 3:30 | Rovo Agent in Action:** Open **Rovo Chat (`ChurnRelay Copilot`)**, ask *"Which account is most at risk and run both playbooks?"*. Show it live:
  1. Flagging the Jira ticket + creating the **Executive Save Plan** task.
  2. Opening the auto-generated **Confluence Champion Handoff Brief** (complete with live open Jira bugs & stakeholder outreach draft).
  3. Showing the new **Warm Expansion Lead — Sarah @ Beta Inc** Jira ticket.
- **3:30 – 4:10 | Atlassian MCP Demo:** Show an external MCP client calling `get-account-risk-context` through `rovo:mcp` to pull live Jira renewal risk outside Atlassian.
- **4:10 – 4:30 | Architecture Recap & Close:** 1-slide summary of Forge + Rovo + MCP + BYOK API, closing on *"Build with context. Ship with confidence."*
