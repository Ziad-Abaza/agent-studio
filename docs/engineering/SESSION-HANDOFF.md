---
noteId: "eabe7060014f11f2a461dd68698142f9"
tags: []

---

# SESSION-HANDOFF.md — Mandatory Session Continuation Handoff

## 1. Project Objective & Scope
Audit, repair, and refactor **Agent Studio** (Node.js, Express, React, Remotion, FFmpeg on Windows) so every retained visible control works end to end (`UI → state → API → service → persistence → observable output`) or is removed with explicit user approval. No new product features, no big-bang rewrite, no speculative abstractions.

## 2. Current Phase & Status
- **Current Phase:** Phase 1 — Discovery and Audit (READ-ONLY)
- **Status:** **COMPLETE — Awaiting user approval to proceed to Phase 2 (Architecture and Implementation Plan).**
- **Do NOT start Phase 2 or modify application code until the user explicitly approves Phase 1 deliverables.**

## 3. Completed in This Session
- Branched `audit/full-audit-refactor` from `main` (`fe152f4`) and committed existing working tree as baseline `723e840`.
- Verified baseline build (`npm run build` — PASS), static UI audit (`npm run audit:ui` — 12/12 PASS), and server health (`http://127.0.0.1:3847/api/health` — `ok: true`, FFmpeg available).
- Executed Playwright live UI inspection against `http://127.0.0.1:3847` (temporary project created, reload-tested, and deleted cleanly).
- Traced backend orchestrator, agents, Remotion/FFmpeg renderers, audio/TTS/STT pipelines, and all frontend components.
- Populated all 7 engineering documents in `docs/engineering/`.

## 4. Verified Facts & Evidence
- **6 P0 issues**, **8 P1 issues**, and **6 P2/P3 issues** documented in `docs/engineering/AUDIT.md`.
- **Confirmed live crash (AUD-001):** Clicking `حفظ المؤشرات للكاتب` in `ExportStageView` throws `ReferenceError: onProjectChange is not defined`.
- **Confirmed pipeline/state bugs:** `waiting_approval` stage off-by-one (`App.jsx:1236`, `StageViews.jsx`), `local` AI provider fails without API key (`llm.js:33`), `director` runs before `subtitleCues` exist (`orchestrator.js:16`), `PRODUCTION_ORDER` agents (`researcher`, `writer`, `critic`, `qa`) are dead code (`orchestrator.js:18-108`).
- **Confirmed disconnected controls:** `cutPlan`, `subtitleFontSize`, `subtitlePosition`, `ttsRate`, `motion-code` vs Remotion export, `motionSettings.theme`/`animationSpeed` in Remotion.

## 5. Constraints & Decisions to Preserve
- Work only on branch `audit/full-audit-refactor` with small, single-purpose commits.
- Never delete `projects/`, `raw/`, or `.env`. Never expose or commit secrets.
- Never spend real model tokens in automated tests (use fakes behind provider interfaces).
- Stop for user approval at the end of Phase 2 and before deleting features, adding dependencies, or changing data formats/public APIs.

## 6. Relevant Files & Modules for Next Task (Phase 2)
- `docs/engineering/AUDIT.md`, `docs/engineering/MASTER-PLAN.md`, `docs/engineering/PROJECT-STATE.md`
- `server/orchestrator.js`, `server/index.js`, `server/ffmpeg.js`, `server/remotionRenderer.js`, `server/store.js`
- `src/App.jsx`, `src/components/StageViews.jsx`, `src/components/ProjectContentPanel.jsx`, `src/components/BrandSettingsModal.jsx`, `src/remotion/StudioVideo.jsx`

## 7. Tests Already Executed
- `npm run build` — PASS
- `npm run audit:ui` — PASS (12/12 static checks)
- Playwright live inspection — Verified lifecycle + confirmed `AUD-001` crash (`TEST-LOG.md`)
- Automated test suite — None exists (0 tests)

## 8. Outstanding Issues & Risks
- `projects/studio-projects/` has 0 persisted projects, so populated stage views were audited by code inspection rather than populated UI fixtures.
- Phase 2 requires user decisions on whether to **merge** or **remove** the dead `PRODUCTION_ORDER` agents (`researcher`, `writer`, `critic`, `qa`), `local` provider option, `ttsRate`, `cutPlan`, and `motion-code` HTML editor.

## 9. Exact Next Actions
1. **Wait for user approval of Phase 1.**
2. Once approved, execute **Phase 2 (Architecture and Implementation Plan)**:
   - Design target architecture & one-way dependency boundaries.
   - Define P0 → P1 → P2/P3 implementation roadmap and task breakdown.
   - List every proposed removal/merge/replacement with justification.
   - Define shared Zod contracts, testing strategy (with fake providers), and core user journey (`Create project → Upload assets → Run pipeline → Preview → Edit a shot → Export`).
   - Stop for user approval at the end of Phase 2 before any implementation.
