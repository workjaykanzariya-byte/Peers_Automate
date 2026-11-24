# 13 — Development Roadmap

## Done (this change set, unverified until you apply and test it)
Defect fixes (contacts, team members, audit trail, campaigns phone list, bulk actions, import contract) and the nine requested modules. Details in `17-change-log.md`.

## Next, in order
1. **Apply and verify** the change set using `19-apply-and-verify-guide.md` (migration, rebuild `packages/shared`, restart, smoke test, then unit tests).
2. Wire canned replies into the Inbox composer (`/shortcut` picker).
3. Add a scheduler for `SCHEDULED` campaigns (BullMQ delayed job) and a campaign pause/resume.
4. Move webhook/bot sends onto BullMQ workers (today dispatch runs in-process).
5. Replace the JWT secret fallback with a required env var; decide on the DNS override in `main.ts`.
6. Remaining reference gaps listed in doc 12.
