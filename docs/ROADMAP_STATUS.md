# ChurnRelay — PRD Phase Tracker & Project Status

Mapped directly to Section 8 (*7-Day Execution Plan, Dec 15 – Dec 22, 2026*) of [`docs/PRD.md`](./PRD.md).

## Phase Overview

| Phase | Target Date | Scope from PRD | Status | Verification / Artifacts |
| :---: | :--- | :--- | :---: | :--- |
| **Phase 1** | Dec 15 | Environment setup, Atlassian Cloud site (Jira + Confluence), `forge login`, `forge register`, base TypeScript Forge app deployed | **Done** | App registered (`ari:cloud:ecosystem::app/91f6950f-eac0-4d21-a43f-487276e925f1`), `v2.0.0` deployed to `development` and installed on Jira + Confluence |
| **Phase 2** | Dec 16 | `@forge/kvs` data layer (`AccountRecord`, `ChampionRecord`, `MoveEvent`), live Jira JQL open-bug query, and 0–100 Contextual Renewal Risk Engine + unit tests | **Done** | `src/storage/kvsStore.ts`, `src/services/jiraService.ts`, `src/engine/riskEngine.ts`, `tests/riskEngine.test.ts` (5/5 passing) |
| **Phase 3** | Dec 17 | Native `@forge/react` Jira Issue Panel: add/edit champions, transparent Risk Score breakdown with evidence links, 1-click Simulate Champion Move, Seed Demo Portfolio | **Done** | `src/frontend/issuePanel.tsx`, `src/resolvers/uiResolver.ts`, `src/signals/demoData.ts` |
| **Phase 4** | Dec 18 | Save Playbook (label + comment + Save Plan task + Confluence REST v2 Handoff Brief), Warm Expansion Playbook, and BYOK external API connector (Monid / Apollo / Custom) | **Done** | `src/playbooks/savePlaybook.ts`, `src/playbooks/expansionPlaybook.ts`, `src/services/confluenceService.ts`, `src/signals/signalProvider.ts`, `tests/signalProvider.test.ts` + `tests/playbooks.test.ts` (9/9 passing) |
| **Phase 5** | Dec 19 | Rovo Agent (`ChurnRelay Copilot`), `rovo:skill` (`skills/renewal-defense/SKILL.md`), `rovo:mcp` server + root `SKILL.md`, Jira Project Dashboard KPIs + Settings tab | **Done** | `manifest.yml`, `src/actions/rovoActions.ts`, `src/actions/scheduledScan.ts`, `src/frontend/dashboard.tsx`, `SKILL.md`, `skills/renewal-defense/SKILL.md` |
| **Phase 6** | Dec 20 | **Live End-to-End QA** on Jira + Confluence + Rovo Chat + external MCP client; fix any runtime/UI edge cases; polish spacing & empty states | **Next Up** | Test Seed Demo → Simulate Move → Save & Expansion Playbooks → Confluence Brief → Rovo Copilot → MCP tool call |
| **Phase 7** | Dec 21–22 | **Production Deploy & Codegeist Submission:** `forge deploy -e production`, generate public install link, record `< 4.5 min` YouTube demo video, submit Devpost entry (>= 6 hrs before Dec 22 12:00 PM PST), optional Marketplace draft listing | **In Progress** | `production` `v2.0.0` deployed + public install link live! Remaining: live QA, record `< 4.5 min` video, submit on Devpost (see [`docs/DEMO_AND_SUBMISSION.md`](./DEMO_AND_SUBMISSION.md)) |

---

## Immediate Next Actions (Phase 6 — Live QA)

1. Open Jira project -> **ChurnRelay Dashboard** -> accept `read:me` consent -> click **Seed Demo Portfolio**.
2. Verify 3 Renewal issues + open support bugs + 5 tracked champions are created cleanly.
3. Open **Acme Corp's Renewal ticket** -> **ChurnRelay Radar** -> **Simulate Signal** -> trigger **Primary Champion Departure**.
4. Verify Risk Score updates to Critical with clickable live Jira bug links.
5. Run **Execute Save Playbook + Brief** and confirm:
   - `churn-at-risk` label + comment added to renewal ticket
   - High-priority **Executive Save Plan** Jira task created
   - **Confluence Champion Handoff Brief** published and clickable
6. Run **Create Warm Expansion Lead** and confirm the **Warm Expansion Lead** Jira ticket is created with personalized outreach draft.
7. Open **Rovo Chat (`ChurnRelay Copilot`)** and verify natural-language tool invocation.
8. Connect an external MCP client (Claude Desktop / Cursor) using root [`SKILL.md`](./SKILL.md) and verify `get-account-risk-context`.
9. Capture any runtime logs via `forge logs` and fix edge cases before Phase 7 production deployment.
