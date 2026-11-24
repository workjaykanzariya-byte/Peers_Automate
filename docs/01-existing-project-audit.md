# 01 — Existing Project Audit (`DOOT` / "Peers Automate")

**Basis:** source read of `D:\Office Work\DOOT` on 2026-11-24 (`.env` files deliberately not opened), plus the earlier black-box UI walkthrough. This replaces the UI-only version.
**Not done:** the app was not run, no tests were run, no database was touched. Findings below come from reading code.

## Stack (confirmed from source)
- Monorepo: `apps/api` (NestJS 11, Prisma 6, PostgreSQL, BullMQ/Redis), `apps/web` (Vite + React + React Query + Tailwind), `packages/shared` (enums, role matrix; consumed from its compiled `dist/`).
- Multi-tenancy: every tenant row carries `organization_id`; `TenantContextGuard` resolves the org from `X-Tenant-Id` and checks membership.
- Auth: JWT in an HttpOnly cookie (or Bearer), `JwtAuthGuard` + `TenantContextGuard` + optional `PermissionsGuard`.
- Messaging: Meta Cloud API via `MetaApiService`; inbound webhook -> `MetaWebhookService` -> `AutomationsService` (visual bot flows).

## Existing modules
auth, organizations, dashboard, health, queues, meta, contacts (+ taxonomy tags/groups, CSV import), templates, conversations, campaigns, webhooks, usage, admin, billing, automations, messenger, ai, support.

## Root causes of the three reported defects
| Defect | Root cause (file) |
|---|---|
| `/contacts` crash "reading 'name'" | API returns tags flattened as `{id,name,color}`; `ContactsPage.tsx` read `t.tag.name`, so `t.tag` was `undefined`. |
| Team Members "Invalid Date" / "INVITED" | `GET /organizations/current/members` returned `{membershipId, joinedAt}` and no `isActive`; the table read `m.id`, `m.createdAt`, `m.isActive`. |
| Audit Trail empty | The page calls `GET /organizations/current/audit-logs`, which **did not exist** (404 swallowed by React Query). Also only 4 code paths ever wrote audit rows, and the UI read `entityType/entityId` while the table stores `resource/resourceId`. |

## Other defects found in source (all fixed, see doc 17)
1. Contacts page sent `tag=` (API expects `tagId`; `forbidNonWhitelisted` returns 400).
2. Bulk actions sent `{action, tag}`; the DTO had neither, so every bulk action returned 400.
3. CSV import posted to `/contacts/import` (route is `/contacts/imports/process`) with a different payload shape; import-history field names differed (`fileName` vs `filename`, etc.).
4. `MERGE_TAGS` duplicate policy did nothing.
5. Campaigns page loads phone numbers from `/organizations/current/phone-numbers`, which did not exist, so the "send from" list was always empty.
6. Campaign dispatch always sent templates with no variables (`components: []`) even when parameters were stored.
7. `opt-in status` column read a field the API never returned.

## Risks noticed, NOT changed (need your decision)
- `JWT_SECRET` has a hard-coded fallback in `auth.module.ts` and `jwt-auth.guard.ts`. If the env var is missing in production, tokens are signed with a public string.
- `main.ts` overrides Node DNS so `graph.facebook.com` resolves to a hard-coded IP (`57.144.224.141`). It works around an ISP problem but will break if Meta changes that address, and bypasses certificate-host DNS checks.
- `schema.prisma` was modified after the last migration (file times), so the database may already be out of step with it. Run `prisma migrate status` before applying the new migration.
- No scheduler was found for `SCHEDULED` campaigns; only "send now" dispatches.
- `cloudflared.exe` (55 MB) and `dump.rdb` sit in the repo root; check `.gitignore` covers them.
- Webhook verify token is shown to tenant owners (needed for Meta setup); confirm it is per-tenant and rotatable.

## Gaps vs reference product
See `12-feature-gap-analysis.md` for the per-feature status after this work.
