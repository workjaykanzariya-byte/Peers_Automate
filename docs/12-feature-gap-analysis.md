# 12 — Feature Gap Analysis (after this change set)

Legend: **Done** = code written; **Needs migration** = requires applying the new migration first; none of it has been run or tested.

| Reference feature | Before | Now | Where |
|---|---|---|---|
| Keyword message bot | Missing (only visual flows) | Done, needs migration | `/bots`, `modules/bots` |
| Template bot | Missing | Done, needs migration | `/bots` (Template Bots tab) |
| Bulk CSV campaign | Backend only, no UI | Done (preview, validation, variable mapping, opt-out suppression) | `/bulk-campaigns`, `POST /campaigns/bulk-csv/preview` |
| Contact import page | Modal only, broken contract | Done (page + modal fixed) | `/contacts/import` |
| Tags / labels | Backend only | Done (management UI) | `/contact-settings` |
| Groups | Backend only | Done (management UI) | `/contact-settings` |
| Sources | Missing | Done, needs migration | `/contact-settings`, `contact_sources` |
| Statuses (custom) | Fixed enum only | Done, needs migration (adds `contacts.status_id`; enum `lead_status` untouched) | `/contact-settings` |
| Custom fields | JSON blob, no definitions | Done, needs migration; validated on create/update | `/contact-settings` |
| Canned replies | Missing | Done, needs migration (inbox `/shortcut` picker NOT wired) | `/canned-replies` |
| Roles & permission matrix | Static enum | Done, needs migration (custom roles, assignment UI) | `/workspace-tools` |
| Working days / out-of-hours | Missing | Done, needs migration | `/workspace-tools` |
| API tokens (REST API) | Missing | Done, needs migration; 4 public endpoints | `/workspace-tools`, `/api/v1/public/*` |
| Activity log | Missing | Done (reads existing `audit_logs`; no migration) | `/workspace-tools`, `/api/v1/activity-log` |

## Still missing vs the reference (not requested this round)
24-hour session reminder UI, auto-clear history, email templates, language settings, system/cache/log tools, standalone invoices page, Facebook lead integration, AI prompts library, inbox `/shortcut` canned-reply picker, scheduled-campaign runner.
