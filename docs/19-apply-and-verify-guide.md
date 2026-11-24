# 19 — Apply and Verify Guide

Nothing has been run. Do these in order, from the repo root. Stop at the first surprise.

## 1. Look before you change
```
git status
git diff --stat
cd apps/api
npx prisma migrate status
```
If `migrate status` reports drift, fix that first. `schema.prisma` was edited after the last migration, so the database may not match it.
Back up the database before step 2.

## 2. Apply the migration (needs your approval; not run for you)
```
cd apps/api
npx prisma migrate deploy      # applies 20261124100000_peers_modules_…
npx prisma generate
```
The migration is additive: new tables, two nullable columns, no drops.

## 3. Rebuild the shared package, then the apps
`apps/api` imports `@doot/shared` from its compiled `dist/`, so the new permission code is invisible until you rebuild it.
```
npm run build --workspace packages/shared     # or: cd packages/shared && npx tsc
npm run build --workspace apps/api
npm run build --workspace apps/web
```
Fix any TypeScript error before continuing. The API was only type-checked here with Prisma types stubbed, so a real build can surface errors this check could not.

## 4. Smoke test (browser, as the customer owner)
1. `/contacts` loads, tags show as chips, bulk "Add Tag" works.
2. Settings → Team Members: real join date, status ACTIVE.
3. Do any save (e.g. add a tag), then Settings → Audit Trail shows a row.
4. `/contact-settings`: add a tag, source, status, custom field.
5. `/contacts/import`: import a 3-row CSV, check history and error report.
6. `/bots`: create a message bot "price", use Test with "what is the price". Then send a real WhatsApp "price" to the test number.
7. `/workspace-tools`: set today closed, message the number, expect one out-of-hours reply and a second message to stay silent. Reset hours afterwards.
8. `/bulk-campaigns`: upload a CSV and read the counts. **Do not press "Send" against real numbers until you have tested with your own.**
9. API tokens: create one, `curl` `/api/v1/public/me`, revoke it, confirm 401.
10. Roles: create a read-only custom role, assign it to a test member, confirm they cannot create bots.

## 5. Tests (ask me to run, or run yourself)
`cd apps/api && npm test`. New specs: `keyword-bots`, `working-hours`, `contact-meta`. Existing `automations.service.spec.ts` should still compile because the new constructor arguments are optional. I could not run any of them.

## Known limits
- Inbox does not yet offer `/shortcut` canned replies.
- Scheduled campaigns have no runner.
- No rate limiting on `/public/*` yet.
- `SettingsPage` still shows an "Invite Member" button that only shows an alert; real invitations are not built.
- The old Admin-panel tab issue from the first audit was not investigated.
