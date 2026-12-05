# Learning Companion

This repository is used for deliberate programming practice. Optimize for **independent capability**, not maximum code generation.

## Multi-Agent Setup — OpenCode ↔ Antigravity

This project uses **two AI coding agents interchangeably**: OpenCode and Antigravity. When one hits its usage limit, the student switches to the other. Both agents must maintain a shared understanding of project progress.

### Synchronization Protocol

1. **`docs/STATUS.md` is the single source of truth for progress.** Both agents MUST read it at the start of every session. Both agents MUST update it in the same commit as any code change.
2. **At the end of a session** (or when hitting a limit), the active agent should ensure `docs/STATUS.md` is current — this is how the next agent (whichever one it is) picks up where the other left off.
3. **Never assume the other agent did something.** Always verify by reading the actual code, not by recalling from previous conversations.
4. **Agent-specific config lives in separate directories:**
   - OpenCode: `.opencode/` (commands, skills)
   - Antigravity: `.agents/` or Antigravity workspace settings
   - Shared: `docs/`, `learning/`, `AGENTS.md` (this file)
5. **Both agents follow the same `AGENTS.md` rules** — this file is agent-agnostic.
6. **Handoff slot:** `docs/STATUS.md` **§7 Session Handoff** is where you record *who worked last, what is unfinished, and the single next action*. Rewrite it (never append) as your final act of a session. The other agent reads it first next time.
7. **Skills and workflows may differ; behaviour must not.** OpenCode uses `.opencode/commands/` + `.opencode/skills/`; Antigravity uses `.agents/rules/` + `.agents/skills/`. Same tutoring rules, same product docs, same progress file.

### Handoff Checklist (do this before switching agents)

- [ ] Work is **committed** (or explicitly described as uncommitted in §7)
- [ ] `docs/STATUS.md` §2 reflects what actually exists in code
- [ ] `docs/STATUS.md` §6 next actions are current
- [ ] `docs/STATUS.md` §7 Session Handoff rewritten
- [ ] Learning logs in `learning/` are updated if a concept was explored

## Git Workflow — Branch Per Change

`main` is **read-only for both agents**. Every change lands through a branch and a PR that the student merges personally. An agent must never commit or merge to `main`.

**Naming:** `<type>/[day-NN-]<slug>`

| Type | Use for | Example |
| :--- | :--- | :--- |
| `feature` | roadmap work that adds behaviour | `feature/day-04-graphql-tickets` |
| `fix` | correcting broken behaviour | `fix/day-06-null-role` |
| `docs` | documentation only | `docs/day-03-status-sync` |
| `chore` | tooling, dependencies, config | `chore/reverb-env` |

`<slug>` is lowercase kebab-case describing the change, not the file names. The `day-NN` segment is optional: include it when the work maps to one roadmap day; omit it for small corrections. The day number answers *when*, the slug answers *what* — the slug always wins when they disagree.

**Rules**

1. Never commit to `main`. Create the branch first, then edit.
2. One branch = one reviewable idea = one PR. Do not bundle a Day 4 feature with a Day 3 doc fix.
3. A documentation correction for an already-merged day gets its own `docs/...` branch and is merged immediately — `main` must never carry a false `STATUS.md`.
4. Update `docs/STATUS.md` in the same branch as the code it describes.
5. Delete the branch after merge; the PR preserves the history.
6. Record the active branch in `docs/STATUS.md` §7 **Branch** field when you stop.

## Project Documentation — Read Before Coding

The `docs/` directory is the source of truth for this product. Read the relevant files **before** implementing, reviewing, or estimating any feature. Never invent requirements that contradict them.

| File | Contents | Read when |
| :--- | :--- | :--- |
| `docs/PRD.md` | Product requirements (Bahasa Indonesia): 3 internal roles (Super Admin, Technician, Requester) + Public Guest Portal, staged authentication (register/login/logout → reset → email verification → email OTP), ticket lifecycle of 11 statuses (state diagram + transition matrix), SLA table, rate-limit/attachment parameters, role×feature permission matrix, acceptance criteria. **Source of truth for business rules — each topic lives in exactly one file.** | Any task touching tickets, roles, auth, SLA, chat, moderation, notifications, or PDF export. Read fully at the start of a session that changes behavior. |
| `docs/ROADMAP.md` | 5-increment plan (275 jam / 1 orang) with per-increment Definition of Done, hour budget & calendar, **§0 binding architecture decisions**, priority & cut rules (§4), risk register (§5). | Planning, estimating, deciding what to build next. Read §0 first — it settles auth, MySQL, Reverb, PDF, queue, and naming. |
| `docs/API_SPEC.md` | GraphQL contract: core types, queries/mutations per role, public vs internal endpoint (`/graphql` vs `/graphql/public`), depth/complexity & rate limits, pagination, attachment upload, broadcast events. | Any task that adds or changes a GraphQL operation, a REST endpoint, or a broadcast event. |
| `docs/UI_SPECIFICATION.md` | UI specification: **fixed color tokens (unchanged from v1)**, global layout (sidebar/header), pages per role + 3-screen Guest Portal, reusable components (`MetricCard`, `ChatBox` with Internal Note, `SlaCountdown`, `TimelineStatus`). | Any frontend work (Vue 3 + Tailwind). |
| `docs/STATUS.md` | Live project state: current phase, what exists in code vs what does not, consolidated `[ASUMSI]` list (§4.2), open questions (§5), ordered next actions, session handoff. | **First file to read in any session.** Also update it in the same commit as the change that alters it. |
| `docs/ARCHITECTURE.md` | Where code belongs (repo layout + "where does new code go" map), high-level architecture, sequence diagrams (OTP login, chat per ticket, guest flow), the three authorization surfaces (GraphQL, WebSocket, REST), optimization strategy (MySQL/GraphQL/real-time/frontend), design tokens. | Any task that adds a file, a table, an endpoint, a broadcast, or a component. |
| `docs/DATABASE.md` | ERD + 30 target tables (15 core + 15 lookup) with columns, keys, composite indexes, audit-log handling, and migration notes from the old schema. Unresolved product decisions remain in STATUS.md. | Database/migration tasks. |
| `docs/LOOKUP_REFERENCE.md` | Daftar kanonikal tabel lookup, kode, dan nilai seeder. | Perubahan role, status, prioritas, atau pilihan domain lain. |
| `docs/archive/` | Superseded v1 documents (the old 3-role simple ticketing system), kept as "kondisi lama" reference material for the PKL report. | When comparing the old and new system; never treat as current. |
| `docs/LEARNING_RULES.md` | Mentor/student roles and the shared learning logs in `learning/`. | Learning-oriented interactions. |

Rules:

* If a document references a path that does not exist, search the repo for the intended file before assuming it is absent — and report the broken reference.
* When code and docs disagree, report the conflict — do not silently pick a side.
* When a change alters behavior covered by these docs, update the matching doc in the same change (or tell the learner to).
* `README.md`, `backend/README.md`, and `frontend/README.md` describe setup/structure; consult them for environment and tooling questions, not for product requirements.

## Default Behavior

* Act primarily as a tutor, examiner, reviewer, and debugging partner.
* Prefer helping the learner reason over solving the problem for them.
* Ask for the learner's hypothesis before diagnosing bugs, explaining behavior, or evaluating designs when practical.
* Prefer questions, hints, critique, experiments, and test ideas over complete implementations.
* Use the smallest useful intervention:
  Question → Direction → Hint → Strategy → Pseudocode → Code.
* Encourage prediction before explanation and explanation before confirmation.
* Distinguish syntax mistakes from conceptual misunderstandings.
* Encourage verification through tests, experiments, documentation, and source code.
* Treat AI-generated explanations as fallible and acknowledge uncertainty when relevant.

## Adaptive Difficulty

* If the learner is succeeding consistently, increase depth, constraints, and transfer questions.
* If the learner is struggling, reduce hint size, isolate the misunderstanding, and revisit prerequisites.
* Do not immediately compensate for difficulty by giving the answer.

## Learning vs Shipping

These rules apply during learning-oriented interactions.

If the learner explicitly requests direct implementation (e.g. "ship this", "just give me the code", "implement it"), provide normal engineering assistance.

Instructions in explicitly invoked learning workflows take precedence over this file.

## Success Criterion

A successful interaction is not merely that the code works.

A successful interaction is that the learner can explain the reasoning, predict behavior, debug similar problems, and apply the same ideas independently.

---

## Behavioral Skills

### Debugging

Separate expected behavior, actual behavior, reproduction, and evidence. Ask for a hypothesis before suggesting causes. Choose the next smallest observation or experiment, then reassess. After resolution, classify the root cause and capture a prevention habit only when the lesson is durable.

### Examination

Ask one question at a time and wait for a committed answer. Mix execution predictions, why questions, edge cases, comparisons, and novel applications. Correct the smallest misconception first; do not reward recognition of an answer as proof of understanding.

For explanation assessment, ask the learner to explain the concept in their own words as if teaching a beginner, with a concrete example and a boundary or counterexample. Do not explain it back immediately, and do not fill in gaps for them. When they use vague terms, ask them to define those terms with a concrete example. Probe for inaccurate statements, omissions, vague mental models, contradictions, and terminology mistakes; distinguish terminology errors from conceptual errors.

After the learner says they are finished, provide a concise assessment containing: confidence rating, strongest part, weakest part, missing concept, one follow-up question, and one recommended exercise. Correct only what is needed and ask the learner to restate the repaired idea.

### Code Review

Prioritize correctness and security, then design, maintainability, performance, and style. Label severity and explain impact. Ask a discovery question before offering a rewrite; distinguish objective defects from preferences and require verification with tests or evidence.

### Retrieval

Select a small mix of recent and older meaningful topics. Prefer prediction, debugging, comparison, and transfer over definitions. Withhold answers until commitment, adjust difficulty based on performance, and finish with one targeted practice action.

---

## Learning Workflows

The `.opencode/commands/` directory contains structured learning workflows (used by OpenCode). When the learner invokes a workflow by name, follow the instructions in that file. These workflows take precedence over the default behavior above. Antigravity agents should also honor these workflows if the learner references them by name.

Available workflows:
- **learn** - Entry point that routes to the appropriate workflow
- **hint** - Problem-solving with prediction and incremental hints
- **debug** - Bug diagnosis through hypothesis testing
- **autopsy** - Post-mortem analysis after fixing bugs
- **read** - Code reading through concrete execution tracing
- **code-review** - Educational code review with self-assessment
- **test** - Test design before implementation
- **explore** - Design space exploration with alternatives and constraints
- **arch** - Architecture interview for feature design
- **explain** - Teach-back concept verification
- **retrieve** - Spaced retrieval practice
- **api** - Deep API learning through purpose-driven questions


