# Unstuck

**Unstuck** is an Atlassian Forge app (Rovo Agent + Jira Custom UI) built for **Atlassian Codegeist 2026** (*Apps for Software Teams*, Rovo Agent bonus) that answers: **"Who should I nudge?"**

## Integrations Used
- **I1 — Jira REST API**: Issues, `"is blocked by"` links, changelogs, comments, and approved nudge posting (`read:jira-work`, `write:jira-work`).
- **I2 — Rovo Agent**: Conversational assistant (`rovo:agent`) with actions (`trace-blockers`, `read-blocker-comments`, `post-nudge-comment`).
- **I3 — Forge Custom UI (React)**: Jira Issue Panel (`jira:issuePanel`) and Project Page (`jira:projectPage`) using `@forge/bridge` and `rovo.open()`.
- **I4 — Forge Key-Value Store**: Settings, nudge history, and blocker snoozes (`storage:app`).
- **I5 — GitHub & GitHub Actions**: PR verification (`ci.yml`) and environment deployments (`deploy.yml`).
- **I6 / I7 (Stretch, post-Phase 5)**: Forge Scheduled Trigger & Teamwork Graph.

See [INTEGRATIONS.md](INTEGRATIONS.md) for full details and scopes.

## Architecture

```text
static/app/ (React) -> src/resolvers/ --\
                                         -> src/services/ -> src/data/ (jira.js, store.js)
Rovo Agent          -> src/actions/   --/
```

- `manifest.yml` — Forge manifest (`rovo:agent`, `action`, `jira:issuePanel`, `jira:projectPage`, `function`, `resources`, minimum scopes).
- `src/actions/` — Rovo agent action entry points.
- `src/resolvers/` — Custom UI `@forge/resolver` entry points.
- `src/services/` — Business logic (`trace.js`, `comments.js`, `nudge.js`, `settings.js`).
- `src/data/` — Exclusive Jira REST (`jira.js`) and Forge KVS (`store.js`) callers.
- `static/app/` — Redesignable React + Vite Custom UI (`api.js`, `theme.css`, `components/`, `pages/`). See [docs/UI_GUIDE.md](docs/UI_GUIDE.md).
- `tests/` — Unit tests using Node's `node:test` runner and mock data.

## Local Development & Verification

```powershell
npm install
npm --prefix static/app install
npm test
npm run build:ui
forge lint
```

Run the UI locally without Jira (mock mode):

```powershell
npm --prefix static/app run dev
```

## Documentation
- [docs/SPEC.md](docs/SPEC.md) — Source-of-truth requirements and design.
- [INTEGRATIONS.md](INTEGRATIONS.md) — Active and planned Forge/GitHub integrations.
- [docs/UI_GUIDE.md](docs/UI_GUIDE.md) — Guide for redesigning the UI cleanly.
- [docs/OPERATIONS.md](docs/OPERATIONS.md) — CI/CD secrets, deployment, and rollback runbook.
- [docs/PROGRESS.md](docs/PROGRESS.md) — Phase-by-phase build and verification log.
