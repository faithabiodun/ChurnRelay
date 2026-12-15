---
name: renewal-defense
description: Playbook rules for scoring champion-departure churn risk and executing Save vs Warm Expansion workflows in Jira and Confluence.
---

# Renewal Defense & Champion Handoff Playbook

Use this skill whenever evaluating customer renewal risk, responding to champion job changes, drafting Confluence handoff briefs, or deciding between Save, Warm Expansion, and Promotion playbooks.

## 1. Contextual Risk Assessment & Signal Detection Protocol

When asked to check for fresh job changes or test a departure scenario, invoke `run-champion-scan` (either for a specific `issueKey` or across the tracked portfolio; pass `simulationPreset` such as `PRIMARY_DEPARTURE`, `INTERNAL_PROMOTION`, or `EXEC_EXIT` when running deterministic demos).

Before recommending or taking any playbook action, call `get-account-risk-context` to inspect live Atlassian state:
- **Champion Roster & Status:** Active vs. Departed / Moved Company / Promoted stakeholders, weighted by influence level (`PRIMARY_CHAMPION`, `EXECUTIVE_SPONSOR`, `POWER_USER`).
- **Renewal Urgency:** Days remaining until `renewalDate` and total ARR at stake (`arrUsd`).
- **Live Open Support Pressure:** Active Jira / JSM bugs and escalations queried via JQL.
- **Single-Threaded Exposure:** Number of remaining `ACTIVE` champions on the account.

### Risk Score Tiers (0–100)
| Tier | Score | Posture |
| :--- | :---: | :--- |
| **CRITICAL** | 75–100 | Immediate executive escalation. Trigger Save Playbook within 24 hours. |
| **HIGH** | 55–74 | Elevated churn risk. Trigger Save Playbook and assign engineering bug owners. |
| **MODERATE** | 30–54 | Watch closely. Schedule proactive stakeholder check-in and multi-thread the account. |
| **HEALTHY** | 0–29 | Low churn risk. Focus on adoption milestones and expansion opportunities. |

## 2. Playbook Decision Rules

### When to Execute the Save Playbook (`execute-save-playbook`)
Trigger when ANY of the following holds:
1. A `PRIMARY_CHAMPION` or `EXECUTIVE_SPONSOR` has status `MOVED_COMPANY` or `DEPARTED`.
2. Account Risk Score is `>= 55` (`HIGH` or `CRITICAL`).
3. Account is single-threaded (`<= 1` active champion) with renewal within 60 days.

What the Save Playbook automates:
- Labels the Jira renewal ticket `churn-at-risk` and posts a structured executive risk summary comment.
- Creates a High-priority **"Executive Save Plan"** Jira task linked to the account context.
- Publishes an executive-grade **Confluence Champion Handoff Brief** containing:
  1. Executive Risk Summary (Score, ARR, Days to Renewal, Champion Departure details)
  2. Active vs. Departed Stakeholder Map
  3. Open Jira / JSM Escalations & Blockers
  4. Recommended 7-Day Save Plan Checklist
  5. Draft Outreach Template for remaining stakeholders

### When to Execute the Warm Expansion Playbook (`execute-expansion-playbook`)
Trigger when:
- A champion has status `MOVED_COMPANY` and has a known `newCompany` (and ideally `newTitle`).
- Past champions convert 3x–5x faster at their new employer — always check if both Save AND Warm Expansion apply when a primary champion moves to a new company!

What the Warm Expansion Playbook automates:
- Creates a **"Warm Expansion Lead"** Jira task targeting the champion's new company.
- Pre-populates tailored outreach copy referencing their past wins, prior account context, and new role.

### When to Run a Promotion Congratulation Workflow
Trigger when:
- A champion has status `PROMOTED` at the same company.
- Do **not** flag the account `churn-at-risk` solely for a promotion. Instead, note lower churn risk and recommend an executive congratulation note + seat/tier expansion pitch.

## 3. Communication & Safety Standards
- Always cite concrete evidence: exact Risk Score, factor breakdown, open Jira issue keys, ARR, and days to renewal.
- Never fabricate Jira issue keys, ARR figures, or Confluence URLs; report only data returned by tool calls.
- When both a departure and a new company are detected, proactively offer or execute both the Save Playbook (protect current ARR) and the Warm Expansion Playbook (capture new pipeline).
