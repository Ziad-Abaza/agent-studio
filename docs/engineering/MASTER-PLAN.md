---
noteId: "dbdbdc90014f11f2a461dd68698142f9"
tags: []

---

# MASTER-PLAN.md — Agent Studio Audit, Repair & Refactor

## 1. Overall Objective & Scope

Make every retained visible control in **Agent Studio** work end to end (UI → state → API → service → persistence → observable output) or remove it with explicit user approval.

Deliver a reliable, maintainable, typed, tested, and extensible application (Node.js + Express + React + Remotion + FFmpeg on Windows) without unnecessary rewrites or speculative abstractions.

### Non-Goals
- No new product features.
- No unnecessary visual redesign.
- No big-bang rewrite.
- No speculative abstractions.
- No replacing working implementations without evidence of a concrete problem.

---

## 2. Phase Definitions & Completion Criteria

| Phase | Name | Status | Approval Gate | Completion Criteria |
|---|---|---|---|---|
| **Phase 1** | Discovery and Audit (READ-ONLY) | **Approved** | Approved | Architecture map, data flow/pipeline docs, complete control audit (`AUDIT.md`), baseline test/Playwright results (`TEST-LOG.md`), initial risk assessment, all 7 `docs/engineering/` files populated. |
| **Phase 2** | Architecture and Implementation Plan | **Approved** | Approved | Target architecture, module boundaries, P0→P1 implementation order, proposed removals/merges/replacements, shared Zod contracts, testing strategy, core user journey definition, task breakdown (`ARCHITECTURE-PLAN.md`). |
| **Phase 3** | Safety Net | **Done** | — | Characterization & regression tests for working behavior, fake provider interfaces (zero real LLM/TTS tokens), core journey E2E test, explicit marking of failing steps. |
| **Phase 4** | Functional Repair | **Done** | — | Fixed P0/P1 root causes (`AUD-001`–`AUD-013`) and executed approved removals (`AUD-005`, `AUD-007`, `AUD-010`, `AUD-011`). |
| **Phase 5** | Architectural Refactoring | **Done (Scoped)** | — | Added `server/schemas/requests.js` Zod request validation (`AUD-015`) and frontend `.catch()` error handling (`AUD-016`, `AUD-019`). Monolithic UI file splitting (`AUD-020`) deferred. |
| **Phase 6** | Reliability and Security | **Done (Scoped)** | — | Added `writeJsonAtomic` (`AUD-018`) in `server/store.js` and `server/orchestrator.js`. |
| **Phase 7** | Final Verification and Documentation | **Done** | Final sign-off | Fresh `npm test` (10/10), `npm run build` (PASS), `npm run audit:ui` (12/12), `npm run test:e2e` (3/3), updated `AUDIT.md` & `TEST-LOG.md`. |

---

## 3. Current Phase & Active Work

- **Current Phase:** Phase 2 (Architecture and Implementation Plan) — **Complete, awaiting user approval to enter Phase 3.**
- **Git Branch:** `audit/full-audit-refactor` (branched from `main` at `fe152f4`, baseline `723e840`, Phase 1 docs `62d0990`).
- **Completed:** Phase 1 audit & Phase 2 target architecture, module boundaries, Zod contracts, P0→P3 roadmap, removal/merge proposals, and fake-provider testing strategy ([ARCHITECTURE-PLAN.md](ARCHITECTURE-PLAN.md)).
- **Blocked / Waiting:** User approval of Phase 2 plan, proposed removals/replacements, and Phase 3 test dependencies (`vitest`, `@playwright/test`).

---

## 4. Priority & Implementation Order (Proposed for Phase 2)

1. **P0 Critical Runtime & Pipeline Breaks:** Fix `ExportStageView` crash (`onProjectChange`), fix `waiting_approval` stage mismatch (`App.jsx` + `StageViews.jsx`), reconcile dead `PRODUCTION_ORDER` agents vs `STAGE_ORDER`, fix `director` running before `subtitleCues` exist, fix `local` provider misleading UI / missing fallback.
2. **P1 Disconnected Settings & Silent Data Loss:** Connect or remove (with approval) `subtitleFontSize`, `subtitlePosition`, `motionSettings.theme`/`animationSpeed` in Remotion, `cutPlan` in export, `ttsRate` dead options, `ProjectContentPanel` dropped fields (`promoPreset`, `audioSettings`, `motionSettings`, `coverOverrides`), and `duplicateProject` missing fields.
3. **P2/P3 Validation, Error Handling & Dead Code:** Add Zod request validation on Express routes, add `.catch()` to unhandled frontend promises, clean up unused `server/agents/` and `server/prompts/` after user decision.

---

## 5. Approval Requirements

Per project operating rules, explicit user approval is required:
- At the end of **Phase 1** before starting **Phase 2**.
- At the end of **Phase 2** before starting **Phase 3/4** implementation.
- Before deleting any features/UI controls, adding dependencies, or changing data formats or public APIs.
