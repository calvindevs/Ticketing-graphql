# Project Status — Real-Time Ticketing System

> **Purpose:** Answer "where are we, and what is next?" in under a minute.
> **Rule for agents:** Read this *before* starting work. Update it *in the same commit* that changes the state below.
> **Handoff:** before you stop, rewrite **§7 Session Handoff** — that is how the other agent (OpenCode or Antigravity) picks up.
> **Last updated:** 2026-11-30

---

## 1. Current Phase

The roadmap is now **4 weeks / 26 days** (`docs/ROADMAP.md`). Current position: **Day 3 complete — Day 4 next.**

| Week | Days | Focus | PRD Phase | Status |
| :--- | :--- | :--- | :--- | :--- |
| **1** | Day 1–6 | Backend, Auth & GraphQL Core | 1 + 2 | 🟡 In progress — A1–A7 done |
| **2** | Day 7–13 | Vue 3 foundation, layout, 3 role dashboards | 2 | ⚪ Not started |
| **3** | Day 14–20 | Real-time chat & ticket detail | 3 | ⚪ Not started |
| **4** | Day 21–26 | Notifications, PDF export, QA & polish | 4 + 5 | ⚪ Not started |

**Overall: Day 3 done.** MySQL is connected, Fortify + Sanctum cookie auth + Lighthouse `me` query work, Reverb is installed, and all core product tables (`tickets`, `ticket_milestones`, `conversations`, `messages`), Eloquent models/relations, factories, and `TicketSeeder` are in place. GraphQL ticket queries/mutations and state machine validation start on Day 4–5.

---

## 2. What Actually Exists (verified in code, not from docs)

### Backend — `backend/`

| Area | State |
| :--- | :--- |
| Framework | Laravel 12, PHP ^8.2, installed and bootable |
| GraphQL | `nuwave/lighthouse` ^6.74 + `mll-lab/laravel-graphiql` ^4.2 installed. Routes `/graphql` and `/graphiql` are registered |
| GraphQL schema | `graphql/schema.graphql` — `User` (`role`, `avatar_url`) + `me` query (`@guard(with: ["web"]) @auth`), plus default `user`/`users`. No ticket/chat/milestone types yet |
| Lighthouse config | ✅ Published (`config/lighthouse.php`) with `'web'` middleware in `route.middleware` for cookie/session auth |
| Auth packages | ✅ `laravel/fortify` v1.44 + `laravel/sanctum` v4.5 — **cookie/session** mode. `'views' => false`, `$middleware->statefulApi()` enabled |
| Real-time | ✅ `laravel/reverb` ^1.0 installed, `config/broadcasting.php` + `config/reverb.php` published, `reverb:start` verified |
| PDF | ❌ No `barryvdh/laravel-dompdf` (D5 chosen, not installed yet) |
| Migrations | `users`, `sessions`, `password_reset_tokens`, `personal_access_tokens`, `add_two_factor_columns_to_users`, `passkeys`, `tickets`, `ticket_milestones`, `conversations`, `messages` (+ cache/jobs). Only `notifications` remains (Day 21) |
| Models | `User`, `Ticket`, `TicketMilestone`, `Conversation`, `Message` with Eloquent relationships & casts (+ factories) |
| Seeders | `UserSeeder` (1 admin, 2 agent, 2 user) + `TicketSeeder` (4 tickets across `open`, `in_progress`, `pending_review`, `resolved` with milestones, conversations, messages) |
| Tests | `tests/Feature/Auth/LoginTest.php` (3 tests / 10 assertions) + `tests/Feature/Graphql/MeQueryTest.php` (2 tests / 10 assertions, passing) |
| Routes | `web.php`, `api.php`, `console.php`, `channels.php` (empty, registered via `withBroadcasting` with `['api', 'auth:sanctum']`) |
| Database | ✅ MySQL, database `ticketing`. **Not** SQLite anymore (D1) |

### Frontend — `frontend/`

| Area | State |
| :--- | :--- |
| Stack | Vue 3.5 + Vite 8 + TypeScript 6 |
| App entry | `src/main.ts` mounts `App.vue`, which renders the Vite `HelloWorld` template |
| Router | ❌ No `vue-router` — the 3 role routes from PRD §4.1 do not exist |
| State | ❌ No Pinia |
| GraphQL client | ❌ No `@vue/apollo-composable`, no Apollo Client |
| Real-time | ❌ No `laravel-echo`, no `pusher-js` |
| Styling | ❌ No Tailwind in `frontend/`. (Tailwind 4 sits in `backend/package.json`, unused by the SPA) |
| Components | `src/components/HelloWorld.vue` only. `MetricCard`, `ChatBox`, `MilestonePanel` do not exist |

### Documentation

| File | State |
| :--- | :--- |
| `docs/PRD.md` | ✅ Complete — source of truth for requirements |
| `docs/ROADMAP.md` | ✅ Complete — 26-day plan (4 weeks), daily Definition of Done, plus §0 architecture decisions that override other docs |
| `docs/UI_SPECIFICATION.md` | ✅ Complete — design tokens, layout, per-role pages |
| `docs/DATABASE.md` | ✅ Detailed schema reference aligned with PRD §5.2; includes foreign keys, indexes, timestamps, and the legal status-transition matrix. |
| `docs/LEARNING_RULES.md` | ✅ Complete |
| `AGENTS.md` | ✅ Docs index present |

---

## 3. Gaps Between Spec and Code (do not assume these work)

These are specified in the PRD but **have zero implementation**. Treat every one as not-yet-built:

1. **Notifications table** is not implemented yet (scheduled for Day 21); `users`, `tickets`, `ticket_milestones`, `conversations`, `messages` are complete.
2. **The entire GraphQL contract** in PRD §6 — none of the listed queries/mutations exist.
3. **The ticket state machine** (`open → in_progress → pending_review → resolved/closed`) — no server-side validation exists anywhere.
4. **Role-based authorization** — no policies and no Lighthouse directives. `routes/channels.php` exists but contains only the default `App.Models.User.{id}` channel.
5. **Real-time everything** — chat, typing indicator, read receipts, notifications.
6. **PDF export endpoint** `GET /api/tickets/{id}/export-pdf`.
7. **The whole UI** — no pages, no layout, no design tokens applied.

---

## 4. Decisions & Open Questions

Decisions marked ✅ are **settled — follow them, do not reopen**. Items marked ❌ still block work:

| # | Question | Current state | Impact |
| :--- | :--- | :--- | :--- |
| D1 | **MySQL or SQLite?** | ✅ **Decided 2026-11-24 — MySQL.** In force: `.env` has `DB_CONNECTION=mysql`, `DB_DATABASE=ticketing`. | The test suite still runs on SQLite `:memory:` (`phpunit.xml`) — intentional. Any migration relying on MySQL-only behaviour must be checked against both. |
| D2 | **Is Reverb in scope at the start?** | ✅ **Decided 2026-11-24 — installed on Day 2 (`laravel/reverb` ^1.0).** | Configured early so Week 3 (chat) has no surprises. |
| D3 | **Database schema convention** | ✅ **Decided 2026-11-25:** use `agent_admin` and milestone `status` (`pending` / `completed`) as specified in `docs/DATABASE.md`; PRD terminology has been aligned. | Use `docs/DATABASE.md` for database implementation. |
| D3b | **Align database schema documentation** | ✅ **Resolved 2026-11-25.** `docs/DATABASE.md`, `docs/PRD.md`, and `docs/ARCHITECTURE.md` agree on table names, conversation type, milestone status, keys, indexes, timestamps, and legal transitions. | Build migrations from `docs/DATABASE.md`; D7 (`closed`) remains open. |
| D4 | **Auth style: cookie vs token** | ✅ **Decided 2026-11-24 — Fortify + Sanctum cookie/session.** PRD §4.1 reworded to match. | `login`/`logout` are Fortify REST endpoints; only `me` is a GraphQL query. Never send `Authorization: Bearer` to first-party endpoints. |
| D5 | **PDF library** | ✅ **Decided 2026-11-24 — `barryvdh/laravel-dompdf`.** Not installed yet. | The selected library is recorded in PRD §5.1 and scheduled for Day 23. |
| D6 | **Tailwind placement** | ✅ **Decided 2026-11-24 — belongs in `frontend/`.** Currently installed in `backend/package.json`. | Move it during Day 7 setup. |
| D7 | **Status `closed`** | ❌ **Still open.** PRD §3 defines `closed` in the enum but no transition ever reaches it. | **Do not implement `closed` until this is answered.** Blocking question: does Admin set it after `resolved`, does it happen automatically, or is it out of scope for v1? |

---

## 5. Next Actions (ordered — mirrors `docs/ROADMAP.md` Day 1…)

- [x] **A1 (Day 1)** — ✅ `.env` on **MySQL** (`ticketing`); `php artisan migrate` works against it.
- [x] **A2 (Day 1)** — ✅ Fortify + Sanctum installed, `'views' => false`, `statefulApi()` enabled, `GET /login` correctly returns 405.
- [x] **A3 (Day 1)** — ✅ `role` + `avatar_url` on `users`, `role` defaults to `user`, `UserSeeder` gives 1 admin / 2 agent / 2 user, and `LoginTest` passes.
- [x] **A4 (Day 2)** — ✅ Published `config/lighthouse.php` (added `'web'` middleware), installed `laravel/reverb` + `mll-lab/laravel-graphiql`, verified `reverb:start`.
- [x] **A5 (Day 2)** — ✅ GraphQL `me` query with `role` (`@guard(with: ["web"]) @auth`), `routes/channels.php` registered via `withBroadcasting(..., ['api', 'auth:sanctum'])`, `MeQueryTest` passes (2 tests / 10 assertions).
- [x] **A6 (Day 3)** — ✅ Migrations + models + factories for `tickets`, `ticket_milestones`, `conversations`, `messages` (FKs, unique `['ticket_id', 'type']`, composite indexes).
- [x] **A7 (Day 3)** — ✅ Implemented schema from `docs/DATABASE.md` + `TicketSeeder` (4 realistic tickets across active statuses); `migrate:fresh --seed` passes. (Server-enforced transition rules next in Day 5.)
- [ ] **A8 (Day 7)** — Move Tailwind into `frontend/` (D6); configure Apollo with `credentials: 'include'` (no `Authorization: Bearer`); add Vite proxy for `/login`, `/logout`, `/sanctum`, `/graphql`, `/broadcasting`.
- [ ] **BLOCKED — D7** — Answer the `closed` status question before Day 5. Until answered, implement only the transitions PRD §3 defines a trigger for (`open → in_progress → pending_review → resolved`, plus `resolved → in_progress`).

---

## 6. How to Update This File

When your change alters any row above:

1. Move the phase/status marker.
2. Add or remove entries in §2 (must match the code — verify with a search, do not recall from memory).
3. If you implemented something from §3, delete that line.
4. Check off the corresponding item in §5 and add newly discovered next actions.
5. Set **Last updated** to today.

If you cannot verify a claim by reading the code, do not write it here.

---

## 7. Session Handoff

The slot the **next** agent reads first. **Rewrite this table — do not append to it.** One table, always current.

| Field | Value |
| :--- | :--- |
| **Last agent** | OpenCode (DeepSeek) — docs sync only. Last **code** change: Antigravity (Gemini 4 Hydrogen), Day 3 (`4d43fe7`, merged in `e1bf029`) |
| **Session ended** | 2026-11-30 — in progress (Day 4 not started) |
| **Branch** | `docs/day-03-status-sync` (pending commit + PR) → then `main` |
| **Last action taken** | Corrected a false handoff: Day 3 is **committed and merged** (PR #3), not uncommitted. Wrote the branch workflow into `AGENTS.md` § Git Workflow. Fixed stale D1 and §3.4 claims. Reverted a whitespace-only edit in `docs/ROADMAP.MD`. |
| **Work in progress (uncommitted / unfinished)** | On `docs/day-03-status-sync`: `AGENTS.md` (Git Workflow section) + `docs/STATUS.md` edits are **uncommitted**. Nothing else. Day 4 has not started. |
| **Next action for the next agent** | Merge this docs branch, then Day 4 — define GraphQL types (`Ticket`, `TicketMilestone`, `Conversation`, `Message`), `tickets` query with filters (`search`, `status`, `priority`, `dateFrom`, `dateTo`) + role scoping, `ticket(id)`, and `createTicket` mutation |

Rules:

1. Fill this in on your **last** change of the session, before you stop — not at the start of the next one.
2. "Work in progress" must be true: a half-written migration, a failing test, an uncommitted file. Describe what is *actually* on disk.
3. The commit is the territory, this table is the map. **Commit before switching agents** — a handoff without a commit loses the work.
4. If what you wrote here and what the code shows disagree, the code wins. Fix the table, do not trust the note.
