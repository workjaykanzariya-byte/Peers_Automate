# 17 — Change Log

Every file below is in your working folder. Nothing was deleted. Nothing was run against your database, Redis or Meta.

## Modified files
| File | Change |
|---|---|
| `packages/shared/src/index.ts` | New permission areas (`bots`, `canned_replies`, `api_tokens`, `roles`, `settings`); `permissionAllows()`, `PERMISSION_CATALOG`; `ITenantContext.permissions?` |
| `apps/api/prisma/schema.prisma` | 8 new models/3 enums, `Membership.customRoleId`, `Contact.statusId` |
| `apps/api/src/app.module.ts` | Registers the 6 new modules + `AuditModule` |
| `common/guards/tenant-context.guard.ts` | Loads a member's custom role permissions |
| `common/guards/permissions.guard.ts` | Uses custom-role permissions when present |
| `modules/contacts/*` | Defensive tag/group mapping, `optInStatus`, bulk actions (ADD_TAG/REMOVE_TAG/ADD_GROUP/DELETE), import fixes (tag names, MERGE_TAGS, source), status/source filters, custom-field validation, sources/statuses/custom-field routes |
| `modules/organizations/*` | Members payload fixed; `GET current/audit-logs`; `GET current/phone-numbers` |
| `modules/campaigns/*` | `POST bulk-csv/preview`; server-side CSV recipients; opt-out/blocked suppression for CSV; template variables now sent |
| `modules/automations/*` | Out-of-hours and keyword bots run before flows (optional injection, so existing specs still compile) |
| `apps/web/src/pages/ContactsPage.tsx` | Crash fix, query/bulk/import contract fixes |
| `apps/web/src/pages/SettingsPage.tsx` | Team + audit tables read the real fields, safe dates |
| `apps/web/src/App.tsx`, `layouts/AppShell.tsx` | 6 routes, 6 nav entries |

## New files
- API: `common/audit/*` (service, global interceptor, module), `modules/activity/*`, `modules/bots/*`, `modules/canned-replies/*`, `modules/api-tokens/*`, `modules/roles/*`, `modules/contacts/contact-meta.service.ts`, specs: `keyword-bots.service.spec.ts`, `working-hours.service.spec.ts`, `contact-meta.service.spec.ts`.
- Web: `components/ui.tsx`, pages `ContactSettingsPage`, `ImportContactsPage`, `BotsPage`, `CannedRepliesPage`, `BulkCampaignsPage`, `WorkspaceToolsPage`.
- DB: `prisma/migrations/20261124100000_peers_modules_taxonomy_bots_roles_tokens/migration.sql` (additive only).
- Docs: this folder.

## Behaviour changes you should know about
- **Audit:** every successful POST/PUT/PATCH/DELETE by a signed-in tenant user now writes one `audit_logs` row (route, ids, status, role, IP). Request bodies are never stored. This adds one insert per write request.
- **Custom fields:** `customFields` on contacts now keeps only keys that have a definition, and enforces type/required. Existing contacts are not rewritten.
- **Working hours:** outside hours, only the out-of-hours message is sent (max once per 12 h per conversation); keyword bots and flows stay silent.
- **Keyword bots** take priority over visual flows; if one replies, flows do not run for that message.
- **Team table** now lists inactive members too (shown as DISABLED).
- **Custom role** replaces, not adds to, the member's built-in role permissions.
