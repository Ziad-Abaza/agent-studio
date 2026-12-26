---
noteId: "ead5a1e0014f11f2a461dd68698142f9"
tags: []

---

# AUDIT.md — Architecture Map, Pipeline & Control Audit

## 1. Architecture Map

### High-Level Topology
- **Runtime:** Node.js `v24.18.0`, Express `5.1.0` (`server/index.js`, bound to `127.0.0.1:3847`), React `19.1.0` + Vite `6.3.5` + Tailwind CSS `4.1.4` (`src/`).
- **Rendering & Media:** Remotion `4.0.551` (`@remotion/bundler`, `@remotion/renderer`, `src/remotion/StudioVideo.jsx`), FFmpeg/FFprobe (`server/ffmpeg.js`), Headless Chrome/Edge CDP (`server/renderer.js`), Python `faster-whisper` (`server/stt.js`).
- **Persistence (File-Based):**
  - `projects/studio-projects/<id>/project.json` + `stages/<stage>.json` (`server/store.js`)
  - `.studio-data/settings.json` (non-secret settings) + `.env` (API keys via `setEnvVar`)
  - `brand.md` (global brand guidelines parsed/saved by `server/store.js`)
  - `raw/` + `raw/.assets-meta.json` (uploaded media & image metadata)
  - `projects/motion/<id>/`, `projects/montage/<id>/`, `projects/covers/<id>/`, `exports/`

### Pipeline Stages (`server/orchestrator.js`)
- **Active `STAGE_ORDER`:** `planning` → `director` → `motion` → `montage` → `covers` → `export`
- **Unused/Dead `PRODUCTION_ORDER`:** `['research', 'writer', 'critic', 'audio', 'timing', 'director', 'assets', 'render', 'auto_check', 'qa']` — defined in `server/orchestrator.js:18-29`, alongside `runScriptWithCriticLoop`, `runResearcherAgent`, `runWriterAgent`, `runCriticAgent`, `runQaAgent`, none of which are wired into `STAGE_RUNNERS` or any API route.

---

## 2. Control & Functionality Audit

### P0 — Critical Breaks / Crashes / Broken Core Flows

| ID | Element & Location | Status | Severity | Classification | Root Cause | Evidence | Decision | Effort | Impl. Status | Final Verification |
|---|---|---|---|---|---|---|---|---|---|---|
| **AUD-001** | Export Analytics Save button (`حفظ المؤشرات للكاتب`) — `src/components/StageViews.jsx` | **Fixed** | **P0** | **CONFIRMED** | `ExportStageView` called undefined `onProjectChange`. | Replaced with `onUpdateProject(updated)`. | **fix** | S | **Done** | Playwright E2E `AUD-001` PASS |
| **AUD-002** | Approval Banner & `StageNextStepBar` stage check — `src/App.jsx`, `src/components/StageViews.jsx` | **Fixed** | **P0** | **CONFIRMED** | Off-by-one stage check vs `orchestrator.js` `currentStage = STAGE_ORDER[nextIdx]`. | Aligned `App.jsx` & all 5 `StageNextStepBar` checks. | **fix** | S | **Done** | Playwright E2E `AUD-002` PASS |
| **AUD-003** | "محرك الاستوديو المحلي" (`provider: 'local'`) option — `BrandSettingsModal.jsx`, `store.js`, `llm.js` | **Removed** | **P0** | **CONFIRMED** | UI promised key-free execution while `llm.js` remapped to `gemini` and threw. | Removed `local` option; defaulted to `gemini`. | **remove** | M | **Done** | Build + UI + API tests PASS |
| **AUD-004** | `director` stage subtitle cue snapping — `server/agents/director.js` | **Fixed** | **P0** | **CONFIRMED** | `director` ran before `subtitleCues` existed. | `runDirectorAgent` now calls `ensureProjectAudio` when `subtitleCues` is empty. | **fix** | M | **Done** | Unit + Fake-provider pipeline PASS |
| **AUD-005** | Dead Agent Pipeline (`researcher`, `writer`, `critic`, `qa`, `PRODUCTION_ORDER`) | **Removed** | **P0** | **CONFIRMED** | Unreachable dead code in `orchestrator.js` + 9 unused files. | Removed dead exports and deleted 9 unused agent/prompt files. | **remove** | L | **Done** | `npm test` PASS |
| **AUD-006** | `planning` stage ignores `brand.md`, `selectedAssets`, `hashtags`, `getPerformanceLessons()` | **Fixed** | **P0** | **CONFIRMED** | Context omitted from `runPlanningAgent` prompt. | Injected brand, selected asset metadata, hashtags, and performance lessons. | **fix** | S | **Done** | `npm test` + E2E PASS |

---

### P1 — Disconnected UI Controls & Silent Data Loss

| ID | Element & Location | Status | Severity | Classification | Root Cause | Evidence | Decision | Effort | Impl. Status | Final Verification |
|---|---|---|---|---|---|---|---|---|---|---|
| **AUD-007** | `cutPlan` editor in `MontageStageView` | **Removed** | **P1** | **CONFIRMED** | Edited `cut-plan.json` with zero effect on Remotion/FFmpeg export. | Removed disconnected `cutPlan` editor UI with user approval. | **remove** | M | **Done** | Build + E2E PASS |
| **AUD-008** | `renderSettings.subtitleFontSize` & `subtitlePosition` | **Fixed** | **P1** | **CONFIRMED** | Initialized in state but unread by Remotion `CaptionOverlay` and unexposed in UI. | Exposed controls in `ProjectContentPanel.jsx` and wired into `StudioVideo.jsx`. | **fix** | S | **Done** | Build + E2E PASS |
| **AUD-009** | `motionSettings.theme` & `animationSpeed` in Remotion Export | **Fixed** | **P1** | **CONFIRMED** | `StudioVideo.jsx` ignored `'bold'` theme styling. | Wired `theme` (`minimal`/`bold`/`kinetic`) in `StudioVideo.jsx`. | **fix** | M | **Done** | Build PASS |
| **AUD-010** | `PUT /api/projects/:id/motion-code` & Code Editor in `MotionStageView` | **Removed** | **P1** | **CONFIRMED** | HTML code edits were bypassed by Remotion MP4 export. | Removed raw HTML code editor & routes with user approval. | **remove** | M | **Done** | Build + E2E PASS |
| **AUD-011** | `ttsRate` selector across modals/panels/constants | **Removed** | **P1** | **CONFIRMED** | Only `+0%` option existed and `tts.js` ignored `rate`. | Removed `TTS_RATES` and all `ttsRate` UI controls with user approval. | **remove** | S | **Done** | Build + E2E PASS |
| **AUD-012** | `ProjectContentPanel` drops fields on save | **Fixed** | **P1** | **CONFIRMED** | `buildFormFromProject` omitted `promoPreset`, `audioSettings`, `motionSettings`, `coverOverrides`. | Preserved all fields in `buildFormFromProject`. | **fix** | S | **Done** | Build PASS |
| **AUD-013** | `POST /api/projects/:id/duplicate` drops project settings | **Fixed** | **P1** | **CONFIRMED** | `duplicateProject` omitted settings/overrides. | Copied all settings & verified in `tests/integration/api.test.js`. | **fix** | S | **Done** | API test PASS |
| **AUD-014** | `audioSettings.bgmVolume` & `useAiChoreography` & `autoGenerateImages` | **Deferred (No UI)** | **P1** | **STRONGLY INDICATED** | Backend supports them; `ProjectContentPanel` does not expose sliders/toggles yet. | Documented for optional follow-up. | **investigate** | S | Deferred | — |

---

### P2 / P3 — Validation, Error Handling, Reliability & Maintainability

| ID | Element & Location | Status | Severity | Classification | Root Cause | Evidence | Decision | Effort | Impl. Status | Final Verification |
|---|---|---|---|---|---|---|---|---|---|---|
| **AUD-015** | Express API routes lack Zod input validation — `server/schemas/requests.js`, `server/index.js` | **Fixed** | **P2** | **CONFIRMED** | Added `validateBody` + Zod schemas for settings, project create/update, and analytics. | `tests/integration/api.test.js` 400 validation test PASS | **fix** | M | **Done** | `npm test` PASS |
| **AUD-016** | Unhandled Promise rejections in `src/App.jsx` | **Fixed** | **P2** | **CONFIRMED** | Added `.catch()` / `try-catch` error notifications on project fetch, polling, duplicate, and delete. | Code review + build PASS | **fix** | S | **Done** | Build + E2E PASS |
| **AUD-017** | Zero automated unit/integration/E2E tests | **Fixed** | **P2** | **CONFIRMED** | Added `vitest` + `@playwright/test` + `STUDIO_FAKE_PROVIDERS=1` zero-token suite. | 10 unit/API tests + 3 E2E tests PASS | **fix** | L | **Done** | `npm test` & `test:e2e` PASS |
| **AUD-018** | Non-atomic JSON file writes — `server/store.js`, `server/orchestrator.js` | **Fixed** | **P2** | **CONFIRMED** | Added `writeJsonAtomic` (temp file + `renameSync`) for settings, project, and stage JSONs. | `npm test` PASS | **fix** | S | **Done** | `npm test` PASS |
| **AUD-019** | `BrandSettingsModal` returns `null` if `brand`/`settings` fail to load | **Fixed** | **P2** | **CONFIRMED** | Added `.catch()` and error modal state. | Build PASS | **fix** | S | **Done** | Build PASS |
| **AUD-020** | Monolithic UI files (`App.jsx`, `StageViews.jsx`) & untyped JS/JSX | **Deferred** | **P3** | **CONFIRMED** | Incremental TS/splitting deferred to avoid risky broad UI churn without further scope approval. | Documented in `ARCHITECTURE-PLAN.md`. | **defer** | L | Deferred | — |

---

## 3. Initial Risk Assessment

1. **Data Integrity & Silent Loss:** Editing in `ProjectContentPanel` or duplicating a project silently drops or fails to expose `promoPreset`, `audioSettings`, `motionSettings`, `coverOverrides`.
2. **User Trust / Broken Controls:** Multiple prominent controls (`local` AI provider, `cutPlan`, `motion-code` editor, `ExportStageView` analytics, `waiting_approval` banner, `ttsRate`) either crash, target the wrong stage, or have zero effect on exported MP4s.
3. **Pipeline Ordering & Dead Code:** Two competing pipeline architectures (`STAGE_ORDER` vs `PRODUCTION_ORDER`) coexist in `server/orchestrator.js`; `director` runs before `subtitleCues` exist.
4. **Zero Automated Safety Net:** No tests exist to prevent regressions during refactoring.
