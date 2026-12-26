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
| **AUD-001** | Export Analytics Save button (`حفظ المؤشرات للكاتب`) — `src/components/StageViews.jsx:2037-2050` | **Broken (Crashes)** | **P0** | **CONFIRMED** | `ExportStageView` calls `onProjectChange(updated)` at line 2045, but `onProjectChange` is not a prop (`ExportStageView` only receives `{ project, onReExport, onUpdateProject }` from `src/App.jsx:1376-1380`). | Playwright Run 2 clicked button and captured uncaught `pageError: "onProjectChange is not defined"`. Also `getPerformanceLessons()` (`server/store.js:660`) is only read by dead `writer.js`, not `planning.js`. | **fix** | S | Pending | — |
| **AUD-002** | Approval Banner & `StageNextStepBar` stage check — `src/App.jsx:1235-1259`, `src/components/StageViews.jsx:409,544,966,1331,1504` | **Broken (Wrong Stage / Hidden CTA)** | **P0** | **CONFIRMED** | `orchestrator.js:198-200` advances `project.currentStage = STAGE_ORDER[nextIdx]` when entering `waiting_approval`. `App.jsx:1236` then looks up `STAGES[currentIdx + 1]` (two stages ahead, or undefined on export). Meanwhile all `StageViews` check `project.currentStage === '<currentStage>'` (already advanced!), so `StageNextStepBar` never shows the approve button. | Code trace of `server/orchestrator.js:195-200` vs `src/App.jsx:1235-1259` and `src/components/StageViews.jsx:409`. | **fix** | S | Pending | — |
| **AUD-003** | "محرك الاستوديو المحلي" (`provider: 'local'`) option — `src/components/BrandSettingsModal.jsx:269` vs `server/services/llm.js:33-38` | **Broken (Misleading / Fails)** | **P0** | **CONFIRMED** | UI promises "يعمل فوراً بدون مفتاح API", but `callLLMJson` remaps `local` → `gemini` (`const provider = settings.provider === 'local' ? 'gemini' : settings.provider`) and throws `مفتاح API غير مضبوط` if no key is set. Default `settings.provider` in `store.js:158` is `'local'`. | Direct inspection of `server/services/llm.js:33-38` and `server/store.js:158`. | **fix** or **remove** | M | Pending | — |
| **AUD-004** | `director` stage subtitle cue snapping — `server/orchestrator.js:16`, `server/agents/director.js:122`, `server/services/audioPipeline.js:75` | **Broken Integration** | **P0** | **CONFIRMED** | `director` runs at step 2 (before `motion`/`montage`), reading `plan.subtitleCues`. However `subtitleCues` is only generated later in `ensureProjectAudio()` during `motion`/`montage`. On a fresh pipeline run, `subtitleCues` is always `[]`. | Code trace across `orchestrator.js:16`, `director.js:122`, `audioPipeline.js:75`. | **fix** (reorder or run audio/timing before director) | M | Pending | — |
| **AUD-005** | Dead/Disconnected Agent Pipeline (`researcher`, `writer`, `critic`, `qa`, `runScriptWithCriticLoop`) — `server/orchestrator.js:18-108`, `server/agents/{researcher,writer,critic,qa}.js` | **Unreachable Code** | **P0** | **CONFIRMED** | `PRODUCTION_ORDER` and 4 agent modules + 4 prompt modules are exported in `orchestrator.js` but never invoked by `STAGE_RUNNERS` or any HTTP route. | `Select-String` across `server/` confirms zero callers outside `orchestrator.js`. | **merge** or **remove** (user decision in Phase 2) | L | Pending | — |
| **AUD-006** | `planning` stage ignores `brand.md`, `selectedAssets`, `hashtags`, and `getPerformanceLessons()` — `server/agents/planning.js:1-62` | **Disconnected Context** | **P0** | **CONFIRMED** | `runPlanningAgent` only passes `title, idea, promoPreset, audience, tone, script, format, targetDuration, feedback` to LLM; ignores `project.brand`, `project.selectedAssets`, `project.hashtags`, and analytics lessons. | Direct inspection of `server/agents/planning.js:41-50`. | **fix** | S | Pending | — |

---

### P1 — Disconnected UI Controls & Silent Data Loss

| ID | Element & Location | Status | Severity | Classification | Root Cause | Evidence | Decision | Effort | Impl. Status | Final Verification |
|---|---|---|---|---|---|---|---|---|---|---|
| **AUD-007** | `cutPlan` editor in `MontageStageView` — `src/components/StageViews.jsx:1580-1615`, `server/ffmpeg.js`, `server/remotionRenderer.js` | **No Observable Effect** | **P1** | **CONFIRMED** | Users can edit `sourceClip` per scene in `MontageStageView` and save `cut-plan.json`, but neither `ffmpeg.js` nor `remotionRenderer.js` reads `cutPlan` during export. | `Select-String` for `cutPlan` shows zero reads in `ffmpeg.js`, `remotionRenderer.js`, `motionEngine.js`. | **fix** or **remove** | M | Pending | — |
| **AUD-008** | `renderSettings.subtitleFontSize` & `subtitlePosition` — `server/store.js:569-574`, `src/components/ProjectContentPanel.jsx:57-58` | **No Observable Effect** | **P1** | **CONFIRMED** | Initialized in `store.js` and `ProjectContentPanel` state, but never read by `StudioVideo.jsx`, `remotionRenderer.js`, `ffmpeg.js`, or `motionEngine.js`. (Not even exposed as inputs in `ProjectContentPanel` UI). | `Select-String` across `src/remotion/` and `server/`. | **fix** or **remove** | S | Pending | — |
| **AUD-009** | `motionSettings.theme` & `animationSpeed` in Remotion Export — `src/components/StageViews.jsx:1087-1139`, `src/remotion/StudioVideo.jsx` | **Partially Disconnected** | **P1** | **CONFIRMED** | `motionEngine.js` (HTML preview) uses `theme` and `animationSpeed`, but `StudioVideo.jsx` (Remotion MP4 export) only reads `showProgressBar` and `showSceneBadge`. Exported MP4 ignores theme/speed! | `Select-String` in `src/remotion/StudioVideo.jsx:839-842`. | **fix** | M | Pending | — |
| **AUD-010** | `PUT /api/projects/:id/motion-code` & Code Editor in `MotionStageView` — `server/index.js:294-305`, `src/components/StageViews.jsx:900-908,1164-1185` | **Disconnected from Export** | **P1** | **CONFIRMED** | Editing HTML in `MotionStageView` updates `projects/motion/<id>/index.html`, but `ffmpeg.js:97` defaults to `renderWithRemotion()` unless `motionSettings.engine === 'html'` (which has no UI toggle). Thus manual code edits never appear in exported MP4! | `server/ffmpeg.js:97-106`. | **fix** or **remove** | M | Pending | — |
| **AUD-011** | `ttsRate` selector in `NewProjectModal`, `ProjectContentPanel`, `MontageStageView`, `BrandSettingsModal` — `src/constants.js:15-17`, `server/tts.js:126-140` | **Dead / No-op Control** | **P1** | **CONFIRMED** | `TTS_RATES` only has 1 option (`+0%`), `BrandSettingsModal:397` labels it `(Edge TTS فقط)`, and `tts.js` completely ignores `rate`. | `src/constants.js:15-17`, `server/tts.js:126-140`. | **remove** (with approval) | S | Pending | — |
| **AUD-012** | `ProjectContentPanel` drops fields on save — `src/components/ProjectContentPanel.jsx:44-66` | **Silent Data Loss / Missing Controls** | **P1** | **CONFIRMED** | `buildFormFromProject` omits `promoPreset`, `audioSettings`, `motionSettings`, `coverOverrides`; `NewProjectModal` sets `promoPreset` and `bgmPreset` which cannot be edited in `ProjectContentPanel`. | `src/components/ProjectContentPanel.jsx:44-66`. | **fix** | S | Pending | — |
| **AUD-013** | `POST /api/projects/:id/duplicate` drops project settings — `server/index.js:272-286` | **Incomplete Copy** | **P1** | **CONFIRMED** | `duplicateProject` omits `audience`, `tone`, `promoPreset`, `hashtags`, `audioSettings`, `motionSettings`, `renderSettings`, `coverOverrides`. | `server/index.js:272-286`. | **fix** | S | Pending | — |
| **AUD-014** | `audioSettings.bgmVolume` & `useAiChoreography` & `autoGenerateImages` — `server/store.js:550-567` | **No UI Controls** | **P1** | **STRONGLY INDICATED** | `bgmVolume` is used in `audio.js`, `autoGenerateImages` in `motionEngine.js`, `useAiChoreography` in `store.js`, but none have UI controls in `ProjectContentPanel` or `StageViews`. | Code inspection of `store.js` vs `ProjectContentPanel.jsx`. | **investigate** | S | Pending | — |

---

### P2 / P3 — Validation, Error Handling, Reliability & Maintainability

| ID | Element & Location | Status | Severity | Classification | Root Cause | Evidence | Decision | Effort | Impl. Status | Final Verification |
|---|---|---|---|---|---|---|---|---|---|---|
| **AUD-015** | Express API routes lack Zod input validation — `server/index.js:150-350` | **Missing Validation** | **P2** | **CONFIRMED** | `PUT /api/settings`, `POST /api/projects`, `PATCH /api/projects/:id`, `PATCH /api/projects/:id/stages/:stage`, `POST /api/projects/:id/analytics` accept arbitrary `req.body` without Zod schemas. | `server/index.js` inspection. | **fix** | M | Pending | — |
| **AUD-016** | Unhandled Promise rejections in `src/App.jsx` — `src/App.jsx:181,193,215,224,358,370` | **Silent Failures** | **P2** | **CONFIRMED** | `api.getProject`, polling `setInterval`, `handleDuplicateProject`, `handleDeleteProject`, `handleSaveStageOutput`, `handleSelectCover` lack `.catch()` / `try-catch` error notifications. | `src/App.jsx` inspection. | **fix** | S | Pending | — |
| **AUD-017** | Zero automated unit/integration/E2E tests — `package.json` | **No Test Coverage** | **P2** | **CONFIRMED** | Only `vite build` and static regex `audit:ui` exist. | `package.json` inspection. | **fix** (Phase 3) | L | Pending | — |
| **AUD-018** | Non-atomic JSON file writes — `server/store.js`, `server/orchestrator.js` | **Crash-Safety Risk** | **P2** | **CONFIRMED** | `fs.writeFileSync` writes directly to `project.json` and stage JSONs without temp-file + rename. | `server/store.js:625`. | **fix** (Phase 6) | S | Pending | — |
| **AUD-019** | `BrandSettingsModal` returns `null` if `brand`/`settings` fail to load — `src/components/BrandSettingsModal.jsx:33-38` | **Silent Failure** | **P2** | **CONFIRMED** | `api.getBrand()` and `api.getSettings()` have no `.catch()`; if either fails, modal stays invisible with no error feedback. | `src/components/BrandSettingsModal.jsx:33-38`. | **fix** | S | Pending | — |
| **AUD-020** | Monolithic UI files (`App.jsx` 1628 lines, `StageViews.jsx` 2053 lines) & untyped JS/JSX | **Maintainability** | **P3** | **CONFIRMED** | Large single-file components mix API calls, state, and presentation; no TypeScript/ESLint/Prettier configured. | File line counts & `package.json`. | **fix** (Phase 5) | L | Pending | — |

---

## 3. Initial Risk Assessment

1. **Data Integrity & Silent Loss:** Editing in `ProjectContentPanel` or duplicating a project silently drops or fails to expose `promoPreset`, `audioSettings`, `motionSettings`, `coverOverrides`.
2. **User Trust / Broken Controls:** Multiple prominent controls (`local` AI provider, `cutPlan`, `motion-code` editor, `ExportStageView` analytics, `waiting_approval` banner, `ttsRate`) either crash, target the wrong stage, or have zero effect on exported MP4s.
3. **Pipeline Ordering & Dead Code:** Two competing pipeline architectures (`STAGE_ORDER` vs `PRODUCTION_ORDER`) coexist in `server/orchestrator.js`; `director` runs before `subtitleCues` exist.
4. **Zero Automated Safety Net:** No tests exist to prevent regressions during refactoring.
