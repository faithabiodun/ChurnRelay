# ChurnRelay — Agent & Contributor Instructions

> **Harness-Agnostic Guide:** This repository is structured to work identically across any AI coding harness or IDE (Claude Code, Codex, Cursor, Windsurf, GitHub Copilot, Rovo Dev, Antigravity, or manual development). All paths below are repository-relative.

## 1. Project Summary

**ChurnRelay** (*"Never drop the renewal baton when a customer champion moves."*) is a native **Atlassian Forge** application (TypeScript / Node.js 22 / `@forge/react` UI Kit) targeting **Atlassian Codegeist 2026**:
- **Main Track:** Apps for Business Teams
- **Bonus Tracks:** Best Rovo Agents (`rovo:agent` + `rovo:skill` + `action`), Best Atlassian MCP App (`rovo:mcp` + root `SKILL.md`)

Read these canonical docs before making architectural changes:
- [`docs/PRD.md`](./docs/PRD.md) — Full Product Requirements Document & 7-phase plan
- [`docs/ROADMAP_STATUS.md`](./docs/ROADMAP_STATUS.md) — Current phase completion status & remaining milestones
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — System architecture, `@forge/kvs` schema, & privacy guardrails
- [`docs/DEMO_AND_SUBMISSION.md`](./docs/DEMO_AND_SUBMISSION.md) — Evaluator fast-path, 4:30 demo storyboard, & submission checklist
- [`SKILL.md`](./SKILL.md) — Open-source MCP client skill (standard Agent Skills YAML frontmatter)
- [`skills/renewal-defense/SKILL.md`](./skills/renewal-defense/SKILL.md) — Bundled Forge `rovo:skill`

## 2. Commands & Verification

Run these from the repository root:

```bash
npm install          # Install dependencies
npm run typecheck    # Strict TypeScript verification (tsc --noEmit)
npm test             # Run Vitest unit test suite
```

### Atlassian Forge CLI Notes
```bash
forge lint
forge deploy -e development          # Deploy to development
forge deploy -e production           # Deploy to production (before public submission)
forge install -p jira -e development -s <site.atlassian.net> --confirm-scopes
forge install -p confluence -e development -s <site.atlassian.net> --confirm-scopes
forge tunnel                         # Live local debugging against Atlassian Cloud
```

> **Windows PATH Tip (Foundry Collision):** If Ethereum Foundry (`forge.exe`) is installed earlier in `PATH`, invoke Atlassian Forge explicitly via PowerShell: `& "$env:APPDATA\npm\forge.ps1" <command>` (or `npx @forge/cli <command>`).

## 3. Architectural Invariants (Do Not Break)

1. **`tsconfig.json` Emit Rule:** Do **not** set `"noEmit": true` inside `tsconfig.json`. Forge's bundled webpack `ts-loader` requires TypeScript emit enabled during `forge deploy`. Keep `--noEmit` strictly in the `npm run typecheck` script.
2. **Forge Manifest Limits:**
   - Function module keys in `manifest.yml` must stay **<= 23 characters**.
   - `rovo:skill` (`skills/renewal-defense/SKILL.md`) must document every tool declared under `dependencies.tools`.
   - `permissions.external.fetch.backend` must use modern object syntax (`- address: "..."`) instead of deprecated bare strings.
   - `GET /wiki/rest/api/content/search` requires the `search:confluence` scope in `manifest.yml`.
   - `app.rovo` metadata becomes mandatory on Atlassian Forge after **5 Jan 2027** — monitor Forge CLI updates if updating past that date.
3. **Jira REST v3 Compatibility:** Use `POST /rest/api/3/search/jql` (not the deprecated `/rest/api/3/search` endpoint). Always resolve project issue types dynamically before calling `POST /rest/api/3/issue`.
4. **Privacy & Data Policy:** Never write external PII (LinkedIn URLs, work emails, third-party enrichment payloads) into the Atlassian Teamwork Graph. Keep external contact metadata inside tenant-isolated `@forge/kvs` and store BYOK API keys exclusively via `kvs.setSecret` / `kvs.getSecret`.
5. **Risk Engine Purity:** Keep `src/engine/riskEngine.ts` pure and deterministic (no network/storage side effects) so unit tests remain fast and reliable.

## 4. Repository Structure

- `src/types/models.ts` — Shared domain models
- `src/storage/kvsStore.ts` — `@forge/kvs` data layer & encrypted secrets
- `src/engine/riskEngine.ts` — 0–100 transparent contextual risk scorer
- `src/signals/` — BYOK People APIs (Monid, Apollo, Custom) + deterministic Demo Simulator
- `src/services/` — Jira REST v3 & Confluence REST v2 clients
- `src/playbooks/` — Save Playbook, Warm Expansion Playbook, Portfolio & 1-click Demo Seeder
- `src/resolvers/uiResolver.ts` — `@forge/resolver` backend for UI Kit views
- `src/actions/` — 4 shared Forge Actions (Rovo + MCP) & daily `scheduledTrigger`
- `src/frontend/` — Native `@forge/react` UI Kit Issue Panel & Project Page
- `tests/` — Vitest unit tests

## 5. Git & Commit Conventions

- Keep commits atomic, scoped, and professional using Conventional Commits (`feat(scope): ...`, `fix(scope): ...`, `chore(scope): ...`, `docs: ...`, `test: ...`).
- Always run `npm run typecheck` and `npm test` before committing code changes, and `forge lint` before deploying manifest changes.
- Never commit secrets, `.env` files, or API tokens.
