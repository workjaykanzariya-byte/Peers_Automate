# 03 — Feature Inventory (reference → our app)

Reference status: V verified / P partial / N not accessible. "Our status" is **Unknown** for every row until the local code and the authenticated local app are audited (see 01). Priority: C critical, H high, M medium, L low.

| Module | Feature | Reference | Our status | Priority |
|---|---|---|---|---|
| WhatsApp | Connect WABA (QR / embedded signup), disconnect | V | Unknown | C |
| WhatsApp | Access-token view, scopes, issue/expiry | V | Unknown | C |
| WhatsApp | Webhook URL + verify webhook | V | Unknown | C |
| WhatsApp | Send test message | V | Unknown | H |
| WhatsApp | Phone number card: quality, daily limit meter, manage numbers | V | Unknown | H |
| WhatsApp | Health check (WABA/Business/App) + refresh | V | Unknown | H |
| Chat | Live chat split view, assignment | P | Unknown | C |
| Chat | Canned replies, AI assist, media send | P/N | Unknown | H |
| Contacts | List with filters, columns, export, kanban toggle | V | Unknown | C |
| Contacts | Create/edit (status, source, assigned, type, groups, notes, other details) | V | Unknown | C |
| Contacts | CSV import with job progress | P | Unknown | C |
| Contacts | Opt-out flag, initiate-chat flag | V | Unknown | H |
| Contacts | Tags, labels, groups, sources, statuses, custom fields | P | Unknown | H |
| Templates | Sync from Meta ("Load Template") | V | Unknown | C |
| Templates | Create template + submit to Meta, status/category/language | P | Unknown | C |
| Templates | Status-change alert from Meta webhook | V | Unknown | H |
| Campaigns | WhatsApp campaign, 3-step wizard (basic → contacts → schedule) with live preview | P | Unknown | C |
| Campaigns | Progress/status per campaign | P | Unknown | C |
| Campaigns | Bulk (CSV) campaign | P | Unknown | H |
| Bots | Message bot (keyword → reply) | P | Unknown | H |
| Bots | Template bot | P | Unknown | H |
| Bots | Visual bot flow builder, import/export | P | Unknown | H |
| Bots | Bot settings (stop keyword, reply frequency, welcome frequency) | V | Unknown | M |
| Automation | Auto lead from inbound WhatsApp (status/source/assignee) | V | Unknown | H |
| Automation | Working days + out-of-hours reply | V | Unknown | M |
| Automation | 24h session expiry reminder | V | Unknown | M |
| Automation | Auto clear chat history (cron) | V | Unknown | L |
| AI | OpenAI integration (model, key), AI prompts | V/P | Unknown | M |
| Team | Staff, roles/permissions | P | Unknown | C |
| Team | Restrict chat to assigned agent | V | Unknown | H |
| Billing | Subscription details, renew toggle, cancel | V | Unknown | C |
| Billing | Invoices list with filters | P | Unknown | H |
| Billing | Plan limits + usage meters on dashboard and lists | V | Unknown | C |
| Support | Tickets with priority/department/status + stats | P | Unknown | M |
| Dashboard | Usage cards, audience growth, sources pie, weekly volume | V | Unknown | H |
| Settings | Timezone/date/time/language | V | Unknown | M |
| Settings | Pagination + campaign load limits, default test template | V | Unknown | L |
| Settings | Cache management, system log viewer | V | Unknown | L |
| Settings | Email templates (4 transactional) | V | Unknown | M |
| Settings | Activity log | P | Unknown | M |
| Integration | Inbound webhook forwarding with event selection (~30 Meta events) | V | Unknown | H |
| Integration | REST API with bearer token + scoped abilities | V | Unknown | H |
| Integration | Outbound webhooks (contact/status/source events) | V | Unknown | M |
| Integration | API v2 (multi-token, expiry, IP allow-list, rate limit) | V (upsell only) | Unknown | L |
| Integration | Facebook Messenger templates/campaigns/settings | V/P | Unknown | L |
| Integration | Facebook lead integration | N | Unknown | L |
| Platform | Super admin: tenants, plans, revenue, system | N | Unknown | C (we must design our own) |

**Not verified at field level** (needs create/edit forms that a read-only pass could not open safely): templates, bots, flow builder, staff/roles permission matrix, tickets, bulk campaign, canned replies, AI prompts, tags/labels/groups/sources/statuses/custom fields. These are listed as P — they need a second pass if you can accept opening create forms (no saving) or share screenshots.
