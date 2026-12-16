# UI Redesign Guide

The Custom UI frontend in `static/app/` is structured so visual redesigns do not touch Jira calls, Forge storage, or business logic.

## 1. Where to Edit for a Redesign

| Concern | File(s) | Rules |
| --- | --- | --- |
| Colors, typography, spacing, radii, shadows, light/dark theme | `static/app/src/theme.css` | All design tokens live here via CSS custom properties (`--bg-*`, `--text-*`, `--accent-*`, `--space-*`). Support both `@media (prefers-color-scheme: dark)` and `[data-theme="dark"]`. |
| Backend calls & mock mode | `static/app/src/api.js` | The **only** file allowed to import `@forge/bridge` (`invoke`, `view`, `rovo`). When `window` is outside Jira (or `?mock=1`), `api.js` serves deterministic mock payloads so the UI runs locally with `npm run dev`. |
| Reusable visual components | `static/app/src/components/*.jsx` | Pure presentational components (`ChainView`, `RootCard`, `NudgeDraft`, `StateBanner`). Keep data fetching out of these components. |
| Screen layouts | `static/app/src/pages/*.jsx` | `IssuePanelPage` (Jira issue panel), `ProjectPage` (tabs: Stuck tickets, History, Settings, Integrations), and `IntegrationsTab`. |
| Vite build target | `static/app/vite.config.js` | Must keep `base: './'` and `build.outDir: 'build'` so `manifest.yml` (`resources.main.path: static/app/build`) loads assets properly inside Forge iframes. |

## 2. Running Locally Without Jira (Mock Mode)

```powershell
cd static/app
npm install
npm run dev
```

Open the local Vite URL:
- Default view renders the Issue Panel with mock data (`?screen=panel`, default).
- Append `?screen=project` to preview the Project Page (`Stuck tickets`, `History`, `Settings`, `Integrations` tabs).
- Append `&theme=dark` or toggle the theme button in the mock toolbar to verify light and dark themes.
