# SESSION-HANDOFF.md — Mandatory Session Continuation Handoff

## 1. Project Objective & Scope
Audit, repair, and refactor **Agent Studio** (Node.js, Express, React, Remotion, FFmpeg on Windows) so every retained visible control in the UI works end to end (`UI → state → API → service → persistence → observable output`) or is removed with explicit user approval.

## 2. Current Phase & Status
- **Current Phase:** Phase 2 — Architecture and Implementation Plan (Design Only)
- **Status:** **COMPLETE — Awaiting user approval to proceed to Phase 3 (Safety Net).**
- **Do NOT modify application code or install dependencies until the user explicitly approves Phase 2 deliverables, proposed removals, and test dependencies.**

## 3. Completed in This Session
- Received explicit user approval for Phase 1.
- Created `docs/engineering/ARCHITECTURE-PLAN.md` covering:
  - One-way module boundaries (`UI → API → orchestrator → domain → infrastructure`) and `shared/contracts/`.
  - Shared Zod contracts and unified API error format.
  - Pipeline & state machine fixes (`AUD-002` `waiting_approval` off-by-one, `AUD-004` `director` vs `subtitleCues` ordering, `AUD-006` `planning` context).
  - Explicit table of proposed removals, merges, and replacements (`AUD-003`, `AUD-005`, `AUD-007`, `AUD-008`, `AUD-010`, `AUD-011`).
  - P0 → P1 → P2/P3 task breakdown (`T3.1`–`T7.2`) and zero-token fake-provider testing strategy for the Core User Journey.
- Updated `MASTER-PLAN.md`, `PROJECT-STATE.md`, `DECISIONS.md`, `CHANGELOG-ENGINEERING.md`, and `SESSION-HANDOFF.md`.

## 4. Verified Facts & Evidence
- Confirmed `server/schemas/agents.js` and `server/schemas/stages.js` already use Zod (`zod ^4.6.7`).
- Confirmed `server/orchestrator.js` exports `PRODUCTION_ORDER` and unused agent runners alongside active `STAGE_ORDER`.
- Confirmed `server/services/llm.js:33` remaps `local` → `gemini` and requires an API key.
- Confirmed `server/agents/director.js` snaps sub-shots to `subtitleCues`, which are only populated later by `ensureProjectAudio()` in `server/services/audioPipeline.js`.

## 5. Constraints & Decisions to Preserve
- Work only on branch `audit/full-audit-refactor` with small, single-purpose commits.
- Never delete `projects/`, `raw/`, or `.env`. Never expose or commit secrets.
- Never spend real model tokens in automated tests (use `STUDIO_FAKE_PROVIDERS=1`).
- Proposed removals (`PRODUCTION_ORDER`, `local` provider, `ttsRate`, `cutPlan`, `motion-code`) and new devDependencies (`vitest`, `@playwright/test`) require explicit user approval.

## 6. Relevant Files & Modules for Next Task (Phase 3)
- `docs/engineering/ARCHITECTURE-PLAN.md`
- `package.json`
- `server/services/llm.js`, `server/tts.js`, `server/stt.js`, `server/motionEngine.js`, `server/orchestrator.js`, `server/store.js`

## 7. Tests Already Executed
- Phase 1 baseline checks (`npm run build` PASS, `npm run audit:ui` PASS 12/12, Playwright live UI inspection). No code changes in Phase 2.

## 8. Outstanding Issues & Risks
- Awaiting user decision on:
  1. Proposed removals/replacements (`PRODUCTION_ORDER`, `local` provider, `ttsRate`, `cutPlan`, `motion-code` vs Remotion, `subtitleFontSize`/`subtitlePosition` fix vs remove).
  2. Approval to add `vitest` and `@playwright/test` devDependencies in Phase 3.

## 9. Exact Next Actions
1. **Wait for user approval of Phase 2 (`ARCHITECTURE-PLAN.md`), proposed removals, and Phase 3 test dependencies.**
2. Once approved, start **Phase 3 (Safety Net)**:
   - Install `vitest` and `@playwright/test`.
   - Implement provider interfaces + deterministic fake providers (`STUDIO_FAKE_PROVIDERS=1`).
   - Write characterization tests and the Core User Journey E2E test.
