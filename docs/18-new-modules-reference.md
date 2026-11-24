# 18 — New Modules Reference

All routes are under `/api/v1`, tenant-scoped via `X-Tenant-Id`, and need sign-in unless stated. "Perm" is checked by `PermissionsGuard`.

## Keyword bots & working hours (`modules/bots`)
| Route | Perm | Notes |
|---|---|---|
| `GET /bots/keyword?type=MESSAGE\|TEMPLATE` | bots:read | |
| `POST /bots/keyword` | bots:create | `{botType,name,keywords[],matchType,replyText\|templateId,priority}`; template must be APPROVED |
| `PUT /bots/keyword/:id` | bots:update | type is fixed after creation |
| `DELETE /bots/keyword/:id` | bots:delete | |
| `POST /bots/keyword/test` | bots:read | dry run, sends nothing |
| `GET/PUT /bots/working-hours` | bots:read / update | per-day open/close, timezone, holidays, message |

Matching: `EXACT`, `CONTAINS`, `STARTS_WITH`; case-insensitive; lowest `priority` number wins. Reply variables: `{{name}} {{phone}} {{company}}`. Replies are saved as outbound messages so they show in the Inbox.

## Contact taxonomy (`modules/contacts`)
`/contacts/taxonomy/{tags,groups,sources,statuses,custom-fields}` — GET, POST, DELETE for all; PUT for sources, statuses, custom-fields. Custom-field `key` and `fieldType` are immutable. Renaming a source renames it on contacts.
Contact list also filters by `statusId` and `sourceId`. Bulk: `POST /contacts/bulk {contactIds, action: ADD_TAG|REMOVE_TAG|ADD_GROUP|DELETE, tagName|tagIds|groupIds}`.
Import: `POST /contacts/imports/preview`, `POST /contacts/imports/process {filename, csvContent, phoneColumn, firstNameColumn?, lastNameColumn?, emailColumn?, companyColumn?, duplicatePolicy, defaultTagNames?, defaultTagIds?, sourceName?}`, `GET /contacts/imports/history`, `GET /contacts/imports/:id/error-report`.

## Bulk CSV campaign (`modules/campaigns`)
`POST /campaigns/bulk-csv/preview {csvContent, phoneColumn?}` returns row/valid/duplicate/opted-out/eligible counts. `POST /campaigns` accepts `csvContent, phoneColumn, parameterColumns[]` (mapped in order to `{{1}}`, `{{2}}`…), `executeImmediately`. Limit 50,000 rows. Opted-out and blocked numbers are removed.

## Canned replies (`modules/canned-replies`)
`/canned-replies` CRUD, perm `canned_replies:*`. Shortcut is normalised to lower-case `[a-z0-9_-]`, unique per workspace.

## Roles & permissions (`modules/roles`)
`GET /roles` (matrix + custom roles), `POST/PUT/DELETE /roles`, `PUT /roles/members/:membershipId {role?, customRoleId?, isActive?}`. Rules: only an owner can touch or grant OWNER; a workspace must keep one active owner; you cannot deactivate yourself; custom roles cannot contain `*`.

## API tokens & public API (`modules/api-tokens`)
Manage: `GET/POST /api-tokens`, `DELETE /api-tokens/:id` (revoke). Token format `doot_<43 chars>`, shown **once**, stored as SHA-256 only. Scopes: `contacts:read`, `contacts:write`, `templates:read`. Optional expiry in days.
Use: `Authorization: Bearer doot_…` or `X-Api-Key`.
`GET /public/me`, `GET /public/contacts`, `POST /public/contacts`, `GET /public/templates`. No tenant header needed; the token fixes the workspace.
Example: `curl -H "Authorization: Bearer $TOKEN" https://HOST/api/v1/public/contacts`

## Activity log (`common/audit`, `modules/activity`)
`GET /activity-log?page&limit&search&resource&action&userId&from&to`, `GET /activity-log/export/csv`, perm `audit_logs:read`. Settings → Audit Trail uses `GET /organizations/current/audit-logs`.

## Data model additions
`contact_sources`, `contact_statuses`, `custom_field_definitions`, `canned_replies`, `keyword_bots`, `working_hours_configs`, `api_tokens`, `custom_roles`; columns `memberships.custom_role_id`, `contacts.status_id`. All have `organization_id` and cascade on org delete.
