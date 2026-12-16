# Unstuck

A Jira Cloud Rovo Agent built on Atlassian Forge (`rovo:agent` + `action`) that answers **"Who should I nudge?"** by tracing blockers, inspecting comments for unlinked blockers, and drafting a polite nudge comment for user approval.

## Project Structure

- `manifest.yml` — Forge app manifest (`rovo:agent`, three `action` modules, `function` handlers, and minimum `read:jira-work` / `write:jira-work` scopes).
- `package.json` — Node.js package definition with `@forge/api`.
- `src/index.js` — Shared Forge handler exports wired to `manifest.yml`.
- `src/trace.js` — Person A: `"is blocked by"` link traversal, cycle handling, days-stuck calculation, and held-up count.
- `src/comments.js` — Person B: Jira comment inspection for unlinked blockers and verbatim quote extraction.
- `src/nudge.js` — Person B: polite nudge drafting and posting an approved Jira comment.

## Setup & Next Commands

1. Log in to Forge CLI (interactive):
   ```sh
   forge login
   ```
2. Register this repo as a Forge app (populates `app.id` in `manifest.yml`):
   ```sh
   forge register Unstuck
   ```
3. Install dependencies and lint:
   ```sh
   npm install
   forge lint
   ```
4. Deploy and install on a Jira development site when ready:
   ```sh
   forge deploy -e development
   forge install -e development
   ```
