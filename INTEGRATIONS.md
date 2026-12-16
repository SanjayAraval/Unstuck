# Integrations

Unstuck runs 100% on Atlassian Forge (no external server, database, or third-party AI API). Every active and planned integration is listed below.

| ID | Integration | Purpose | Forge Scopes | Files | Status |
| --- | --- | --- | --- | --- | --- |
| I1 | Jira REST API | Fetch issues, `"is blocked by"` links, changelogs, comments; post approved nudge comments | `read:jira-work`, `write:jira-work` | `src/data/jira.js`, `src/services/trace.js`, `src/services/comments.js`, `src/services/nudge.js` | Skeleton wired |
| I2 | Rovo Agent | Conversational assistant (`rovo:agent`) and actions (`trace-blockers`, `read-blocker-comments`, `post-nudge-comment`) for comment analysis and nudge drafting | Inherits Jira scopes above | `manifest.yml`, `src/actions/index.js`, `src/index.js` | Skeleton wired |
| I3 | Forge Custom UI (React) | Issue panel (`jira:issuePanel`) and project page (`jira:projectPage`) with `@forge/bridge` + `rovo.open()` | None (uses `@forge/resolver`) | `manifest.yml`, `src/resolvers/index.js`, `static/app/src/**` | Skeleton wired |
| I4 | Forge Key-Value Store (`@forge/kvs`) | Persist settings, nudge history, and blocker snoozes/dismissals | `storage:app` | `src/data/store.js`, `src/services/settings.js`, `src/services/nudge.js` | Skeleton wired |
| I5 | GitHub and GitHub Actions | Source hosting, PR checks (`ci.yml`), and environment deploys (`deploy.yml`) | Uses `FORGE_EMAIL` and `FORGE_API_TOKEN` secrets in CI | `.github/workflows/ci.yml`, `.github/workflows/deploy.yml` | Active |
| I6 | Forge Scheduled Trigger | Daily nudge list digest (Stretch S1) | TBD (post-Phase 5) | Planned | Stretch / Not started |
| I7 | Teamwork Graph | Related pull requests for blockers (Stretch S2) | TBD (post-Phase 5) | Planned | Stretch / Not started |
