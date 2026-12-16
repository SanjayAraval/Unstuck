# Operations & Rollback

## Environments & Deployment Flow
- `dev` branch -> deploys to Forge `development` environment (`forge deploy --non-interactive -e development`).
- `main` branch -> deploys to Forge `production` environment (`forge deploy --non-interactive -e production`) and is tagged per release (e.g., `v1.0.0`).
- GitHub Actions secrets required for automated deployment: `FORGE_EMAIL` and `FORGE_API_TOKEN`.

## Pre-Deploy Checklist
1. `npm ci` (root) and `npm --prefix static/app ci`
2. `npm test` (all unit tests pass)
3. `npm run build:ui` (produces `static/app/build`)
4. `forge lint` (0 errors)

## Rollback Procedure
### Option A: Revert via Git & Redeploy Previous Release Tag
1. Identify the last known-good tag (`git tag --list --sort=-v:refname`).
2. Check out or revert the offending commit(s) on `dev` (or via an approved PR to `main` for production).
3. Run the pre-deploy checklist (`npm test`, `npm run build:ui`, `forge lint`).
4. Redeploy the verified code:
   ```powershell
   forge deploy --non-interactive -e production
   ```
5. If scopes or manifest modules changed in the rollback, upgrade installations on affected sites:
   ```powershell
   forge install --upgrade --non-interactive --site <site-host> --product jira -e production
   ```

### Option B: Inspect Forge Versions
Check deployed versions and logs before/after rollback:
```powershell
forge deploy list -e production
forge logs -e production
```
