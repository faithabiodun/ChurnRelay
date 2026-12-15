# Codegeist 2026 — Demo Script & Submission Guide

**App Name:** ChurnRelay  
**Tagline:** *Never drop the renewal baton when a customer champion moves.*  
**Subtitle:** *ChurnRelay — Champion-Move & Renewal Radar for Jira, Confluence, Rovo & MCP*  
**Submission Deadline:** December 22, 2026 at 12:00 PM PST  
**Main Track:** Apps for Business Teams  
**Bonus Awards:**
- Best Rovo Agents (`rovo:agent` + `rovo:skill` + `action`)
- Best Atlassian MCP App (`rovo:mcp` + open-source `SKILL.md`)

---

## Judge Fast-Path Setup (< 3 Minutes, Zero External Keys Required)

1. Install ChurnRelay on a Jira + Confluence Cloud developer site (`forge deploy` && `forge install`).
2. Open any Jira project → click **ChurnRelay Dashboard** in the left navigation.
3. Click **Seed Demo Portfolio** — ChurnRelay creates 3 realistic Renewal issues (including Acme Corp \$120k ARR and linked P1 support bugs) plus 5 tracked champions in one click.
4. Open **Acme Corp's Renewal Ticket** → inspect the **ChurnRelay Radar** Issue Panel.
5. Click **Simulate Move: Sarah Chen → Beta Inc** → watch the Risk Score jump to **Critical** with live evidence links to real Jira bugs and single-threaded exposure.
6. Open **Rovo Chat (`ChurnRelay Copilot`)** and run:
   > *"Which renewing account is at highest churn risk right now? Run both the Save Playbook and the Warm Expansion Playbook for it."*
7. Inspect:
   - The Jira renewal issue (flagged `churn-at-risk` + executive summary comment).
   - The newly created **Executive Save Plan** Jira task.
   - The auto-published **Confluence Champion Handoff Brief**.
   - The newly created **Warm Expansion Lead** Jira task for Sarah Chen @ Beta Inc.
8. Connect an external MCP client (Claude Desktop / Cursor) using the root [`SKILL.md`](../SKILL.md) and ask:
   > *"Which renewing accounts in Jira have a Risk Score above 60 right now?"*

---

## 4:30 YouTube Demo Storyboard

| Timestamp | Segment | Visual & Narration |
| :--- | :--- | :--- |
| **0:00 – 0:40** | **The Hook** | B2B renewals fail quietly when internal champions change jobs. Introduce **ChurnRelay**: champion-move detection + contextual renewal risk scoring + autonomous Save & Warm Expansion playbooks natively inside Jira, Confluence, Rovo, and MCP. |
| **0:40 – 1:30** | **Portfolio Dashboard & Issue Context** | Show the **ChurnRelay Dashboard** (`jira:projectPage`) with KPI cards (Total ARR Tracked, ARR at High Risk, Active Champion Alerts, Warm Expansion Leads). Click into Acme Corp's renewal ticket to show the native **ChurnRelay Radar** (`jira:issuePanel`). |
| **1:30 – 2:20** | **The Signal + Contextual Scoring** | Trigger **Simulate Champion Move (Sarah Chen: Acme Corp → Beta Inc)**. Risk Score jumps into **Critical (88/100)** with transparent 4-factor breakdown: Champion Departure (+40), Renewal Urgency (+18), Live Open P1 Jira Bugs (+15–20), Single-Threaded Exposure (+15). |
| **2:20 – 3:30** | **Rovo Agent (`ChurnRelay Copilot`)** | Open Rovo Chat, ask *"Which account is most at risk and run both playbooks?"*. Show `ChurnRelay Copilot` executing `get-account-risk-context`, `execute-save-playbook`, and `execute-expansion-playbook`: flagging the renewal ticket, creating the Save Plan task, opening the auto-generated **Confluence Champion Handoff Brief**, and viewing the **Warm Expansion Lead** ticket for Beta Inc. |
| **3:30 – 4:10** | **Atlassian MCP (`rovo:mcp`)** | Switch to Claude Desktop / Cursor wired via Atlassian MCP + `SKILL.md`, call `get-account-risk-context`, and retrieve live Jira renewal risk outside Atlassian with zero custom glue code. |
| **4:10 – 4:30** | **Architecture & Close** | Highlight full Forge architecture (UI Kit 2 + `@forge/kvs` + Jira REST v3 + Confluence REST v2 + `scheduledTrigger` + `rovo:agent` + `rovo:skill` + `rovo:mcp` + BYOK People API). Close on *"Build with context. Ship with confidence."* |

---

## Submission Checklist

- [x] `forge register` executed with production App ID in `manifest.yml` (`ari:cloud:ecosystem::app/91f6950f-eac0-4d21-a43f-487276e925f1`)
- [x] `forge lint` passes with zero errors
- [x] `npm run typecheck` and `npm test` pass cleanly (14/14 tests)
- [x] `forge deploy -e production` succeeded (`v2.0.0`)
- [ ] Public installation link generated from Atlassian Developer Console (`Distribution` tab)
- [ ] Clean-site end-to-end test verified (Seed Demo → Simulate Move → Rovo Copilot → Confluence Brief → MCP call)
- [ ] Demo video (< 4.5 min) uploaded to YouTube (public/unlisted)
- [ ] Devpost submission completed at least 6 hours before **Dec 22, 2026 12:00 PM PST**
