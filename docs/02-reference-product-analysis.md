# 02 — Reference Product Analysis (fleximsg.com/peersglobal)

**Method:** read-only walk of the authenticated tenant dashboard in Chrome. Pages were opened by URL/link and read as text. **Nothing was submitted, saved, cleared, acknowledged or deleted.** No tokens, passwords or secret values are recorded here.
**Date inspected:** 2026-11-24. **Product label in page titles:** "WhatsMark-Saas" (a Laravel/Livewire app: laravel log files, Livewire-style tables, `wire:model` forms).

## Product shape
- Multi-tenant WhatsApp Business SaaS. Tenant is addressed by subdomain/path slug (`/peersglobal`); cache page shows an isolated per-tenant cache (Tenant ID, keys, size).
- Tenant-facing app only was accessible. **No super-admin area was reachable** from this account (see "Not accessible").
- Plan model: one active plan ("Growth Plan", yearly, auto-renew) with usage meters shown on the dashboard.

## Plan limits shown on dashboard (usage / limit)
| Resource | Limit | Notes |
|---|---|---|
| Contacts | 100,000 | tenant uses ~2.4k |
| Template Bots | 100 | |
| Message Bots | 100 | auto-responders |
| Campaigns | 5,000 | |
| AI Prompts | 50 | |
| Canned Replies | 50 | |
| Staff | 5 | |
| Bot Flows | 50 | |
| Conversations | 100K | |
| FB Messenger templates / campaigns | 50 each | |

Dashboard also has: WhatsApp-template-status-change alert banner (from Meta webhook) with "I Acknowledge", Audience Growth chart (mixed/stacked), Contact Sources pie, Weekly Message Volume / Campaign Statistic (line/bar), Facebook Leads counter, "Hide Widget" and "Dashboard Options".

## Navigation tree (verified)
- Dashboard `/`
- Connect WABA `/waba`
- Chat `/chat`
- Bot Flow `/bot-flow-list`
- My Subscription → Subscription `/subscriptions`, Invoices `/invoices`
- Contact → Contacts List `/contacts` (+ `/contacts/contact` form, `/contacts/imports`)
- Templates → WhatsApp Templates `/template`
- FB Messenger → Templates `/facebook-messenger/templates`, Campaigns `/facebook-messenger/campaigns`
- Campaigns → Marketing: WhatsApp Campaign `/campaigns` (+ `/campaign-data` wizard), Bulk Campaign `/csv-campaign`; Message Bot `/message-bot`; Template Bot `/template-bot`
- Support → Support Tickets `/tickets`
- Settings → Application Settings `/settings/*`; System Settings `/general` (+ `/miscellaneous`, `/cache-management`, `/api-management`, `/webhook`)
- Setup menu: Staff, Role, Status, Tags, Labels, Source, Groups, Custom Fields, AI Prompts, Canned Reply, Activity Log, Languages, Email Templates, System Logs
- Header: profile `/profile`, API docs `https://fleximsg.com/api-docs` (v2 docs, JS-rendered), logout, "Clear cache"

## Module findings
**Connect WABA** — QR/"get QR code" connect, Disconnect Account, access-token panel (copy; scopes: whatsapp_business_management, whatsapp_business_messaging, whatsapp_business_manage_events, public_profile; issued-at / expiry), Webhook URL (copy), **Send Test Message** (phone number + button), **Verify Webhook**, phone card (display number, verified name, number ID, quality rating, daily message limit meter "x/10000 sent today", Manage Phone Numbers), overall health panel for WABA / Business / App with "Can send messages" state and **Refresh health status**.
**Chat** — "Click user to chat" split view (contact list + conversation). Detail behaviour not exercised (would need a live conversation; opening one marks as read).
**Bot Flow** — list with Import, Export, Columns, remaining-quota counter; columns Name, Description, Active, Created, Actions. Visual flow builder not opened (create is a write action).
**Subscription / Invoices** — active plans count, spend incl. tax, next renewal, auto-renew toggle (Disable Auto-Renew), Cancel, View Details; invoices table (Invoice, Date, Title, Status, Total, Total with tax) with Filters.
**Contacts** — table: Name, Type, Phone, Status, Source, Group, Assigned, Initiate Chat, Opted Out, Active, Created; New Contact, Import Contacts, Kanban toggle, Filters, Export, Columns, quota counter. Form tabs: Contact Details / Other Details / Notes; fields Status, Source, Assigned, First/Last Name, Company, Type (Lead/Guest/Customer), Email, Phone (country picker), Website, Assign-to-groups. Import page lists import jobs (Status, File, Progress, Records).
**WhatsApp Templates** — Load Template (sync from Meta), Create Template, table Name, Language, Category, Template Type, Status, Type, Body data; Filters.
**WhatsApp Campaign** — table Name, Type, Template, Relation Type, Status, Progress; Create wizard in 3 steps (Basic Information → Contact Selection → Scheduling) with live phone-style preview; basic step fields Campaign Name, Campaign Type, Relation Type, template.
**Bulk (CSV) Campaign** — table Name, Template, Status, Progress.
**Message Bot** — Name, Type, Trigger Keyword, Relation Type, Active (quota 100). **Template Bot** — Name, Reply Type, Trigger Keyword, Relation Type, Active (quota 100).
**FB Messenger** — templates (Name, Type, Message Preview, Active, Sent) and campaigns (Template, Status, Total, Sent, Failed, Scheduled at); both empty for this tenant.
**Support Tickets** — stat cards (Total, Open, Answered, Closed, High priority), Create Ticket, table ID, Subject, Department, Priority, Status.
**Setup lists** — Staff (5 quota), Role, Status (name+colour), Tags, Labels, Source, Groups, Custom Fields (name, field name, type, required, show-on-table, active), AI Prompts (name, prompt action), Canned Reply (title, description, public), Activity Log (category, name, template, response code, relation, with Clear Logs), Languages (Sync Languages), Email Templates (Email Confirmation, Welcome, Password Reset, New Contact Assigned — each with View Template), System Logs (Laravel log viewer: level filters, per-page, delete/clear).

## Settings (all verified by reading the form)
- **WhatsApp Auto Lead** — toggle to turn new inbound WhatsApp messages into leads; default Lead Status, Lead Source, Lead Assigned.
- **Facebook Lead Integration** — route redirected to dashboard for this account (feature gated/disabled) → *not accessible*.
- **Bot Settings** — Stop-bots keyword, restart bots after N hours/minutes, default reply frequency (once per session / once every x min-hours / max attempts, before agent assignment / after agent reply), welcome message frequency (every time … once per year).
- **WhatsApp Webhook** — enable re-send, method GET/POST, target URL, select among ~30 Meta webhook event fields (messages, template status/quality/category updates, phone-number quality, account alerts, etc.).
- **Facebook Messenger** — enable, callback URL, verify token (generate), page access token, app ID, page ID, setup steps.
- **Support Agent** — restrict chat access to assigned agents (auto-assign staff).
- **Notification Sound** — toggle chat sound.
- **AI Chat Integration** — enable OpenAI, model (GPT-4o mini … GPT-5.4 family), secret key.
- **Auto Clear Chat History** — enable + days; needs cron.
- **WhatsApp Session Management** — reminder message N hours before the 24h window closes.
- **Working Days** — per-day holiday/start/end, out-of-hours reply + mode, bot on/off inside/outside hours.
- **Opt In-Out** — page rendered empty on read (not verified).
- **System (/general)** — timezone, date format, time format, default language.
- **Miscellaneous** — table pagination limit, campaign contacts load limit, default test-message template.
- **Cache Management** — per-tenant cache stats + tools (clear framework cache, compiled views, config, routes, system logs), WhatsApp log toggle.
- **API Management** — enable API, bearer token generate, base URL + tenant subdomain, ability list: contacts CRUD, statuses CRUD, sources CRUD, groups CRUD, templates read, message-bot read, template-bot read, send text/media/template message; upsell to API v2 (multi-token, expiry, IP allow-list, per-token rate limits).
- **Webhook Management (outbound)** — enable, URL, abilities: contact/status/source create-update-delete events.

## Not accessible / not verified (recorded, not guessed)
- Super-admin / platform-owner panel, plans admin, tenant admin, payment gateway config — **no access from tenant account**.
- Create/edit modals behind write buttons for: templates, bots, bot-flow builder, tags/labels/groups/roles/staff, tickets, canned replies, AI prompts, bulk campaign, FB messenger. Opening them was avoided where the click itself might create records; fields for these are **Partially verified / Not verified** in file 03.
- Row-level detail pages (contact profile, campaign report, template preview, invoice view): list tables loaded without extractable rows in the text read (Livewire async). Row actions not enumerated.
- Live chat internals (assignment, canned-reply insertion, media send, AI assist).
- `/api-docs` rendered blank to text extraction (client-rendered); endpoint paths not captured.
- Opt In-Out settings content.
- Real-time behaviour (webhooks, delivery receipts, campaign sending).

## Observations worth carrying into our build
1. Plan limits are enforced per resource with a visible "remaining" counter on every list — build one reusable quota component.
2. Meta webhook → template status change → dashboard alert + bot/campaign impact warning is a strong pattern.
3. Settings are many small single-purpose pages — easier to build as a settings registry.
4. System logs show SMTP authentication failures in production (email delivery broken on the reference) — our design should surface email health in super admin.
5. The reference stores an OpenAI key and Meta token per tenant; ours must encrypt these (see security doc, pending).
