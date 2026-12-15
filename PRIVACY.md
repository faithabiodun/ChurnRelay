# ChurnRelay Privacy Policy

**Effective Date:** December 15, 2026  
**Application:** ChurnRelay (Atlassian Forge App for Jira, Confluence, Rovo & MCP)  
**Repository:** https://github.com/faithabiodun/ChurnRelay

## 1. Overview & Architecture

ChurnRelay is a native **Atlassian Forge** application hosted on Atlassian Cloud infrastructure. ChurnRelay does **not** operate an external developer-owned database or backend server that collects, copies, or stores Atlassian user personal data (`accountId`, emails, or workspace records) outside of Atlassian Cloud.

## 2. Data Stored by ChurnRelay

All operational data saved by ChurnRelay is stored strictly inside **tenant-isolated Atlassian Forge App Storage (`@forge/kvs`)** scoped to your Atlassian site:
- **Account Renewal Metadata:** Account name, Annual Recurring Revenue (ARR), renewal date, Jira issue/project keys, support query tag, and linked Confluence space/page IDs.
- **Tracked Champion Records:** Business contact metadata entered by your team (name, job title, company name, influence tier, status, optional LinkedIn profile URL, and detected role-change events).
- **App Settings & Encrypted Credentials:** Selected signal provider mode (`SIMULATOR`, `MONID`, `APOLLO`, or `CUSTOM`), default Confluence space, and optional Bring-Your-Own-Key (BYOK) API keys stored exclusively in Atlassian Forge encrypted secret storage (`kvs.setSecret`).

## 3. Atlassian Teamwork Graph & Data Minimization

- ChurnRelay **never** writes external contact PII (such as LinkedIn URLs or third-party enrichment payloads) into the Atlassian Teamwork Graph.
- BYOK API keys are never returned in plaintext to the browser UI or logged.
- Interactive Jira, Confluence, Rovo, and MCP requests execute with `api.asUser()`, honoring the authenticated Atlassian user's existing permissions.

## 4. Optional External Egress (BYOK People-Enrichment APIs)

By default, ChurnRelay runs in **Demo Simulator** mode with **zero external network calls**.  
If a site administrator explicitly enables a live BYOK people-enrichment provider in **ChurnRelay Settings** (`Monid`, `Apollo`, or a custom webhook endpoint), ChurnRelay transmits only the tracked champion's business name, company, and optional LinkedIn URL directly from Atlassian Forge to the customer-selected provider using the customer's own API key. Use of any third-party provider is governed by that provider's privacy policy.

## 5. Data Retention & Deletion

- Users can remove individual tracked champions at any time from the **ChurnRelay Radar** Jira issue panel.
- Uninstalling ChurnRelay from your Atlassian site removes app access immediately, and Atlassian Forge manages tenant storage lifecycle and deletion in accordance with Atlassian's Forge storage retention policies.

## 6. Contact

For privacy questions or data deletion inquiries, please open an issue at https://github.com/faithabiodun/ChurnRelay/issues or contact the maintainer at `abiodunfaith60@gmail.com`.
