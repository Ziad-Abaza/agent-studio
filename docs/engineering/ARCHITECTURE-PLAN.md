---
noteId: "5ef0af70015011f2a461dd68698142f9"
tags: []

---

# ARCHITECTURE-PLAN.md — Phase 2: Target Architecture & Implementation Plan

> **Phase:** Phase 2 — Architecture and Implementation Plan  
> **Status:** Complete — Awaiting explicit user approval before Phase 3/4 implementation.  
> **Scope:** No application source code was modified in Phase 2.

---

## 1. Target Architecture & One-Way Module Boundaries

### Dependency Rule
All dependencies flow strictly in one direction:

```text
UI (src/) ──▶ API (server/routes/) ──▶ Orchestrator (server/orchestrator/) ──▶ Domain (server/domain/) ──▶ Infrastructure (server/infra/)
    │                                                                                                           ▲
    └───────────────────────────── Shared Contracts (shared/contracts/) ────────────────────────────────────────┘
```

- **No reverse imports:** `domain/` and `infra/` never import `routes/`, `orchestrator/`, or `src/`.
- **Thin Express routes (`server/routes/`):** Parse & validate `req.params` / `req.body` via shared Zod schemas, call orchestrator/service functions, map typed errors to HTTP status codes. No business logic or direct `fs` writes in route handlers.
- **Orchestrator (`server/orchestrator/`):** Owns stage state machine (`idle | running | waiting_approval | paused | completed | failed`), stage sequencing, pause/resume, and job persistence.
- **Domain (`server/domain/`):** Pure/deterministic business logic: planning context assembly, `director` sub-shot snapping (`buildSubShotsForScene`), asset matching, subtitle cue building, quality gate, calibration, and stage output validation.
- **Infrastructure (`server/infra/`):** File-system store (atomic writes + path safety), FFmpeg/FFprobe runner, Remotion bundler/renderer, Headless Chrome/Edge cover renderer, Python `faster-whisper` STT, and external AI provider adapters (`GeminiLLMProvider`, `OpenAILLMProvider`, `GeminiTTSProvider`, `EdgeTTSProvider`, `ImageGenProvider`) behind clean interfaces.
- **Shared Contracts (`shared/contracts/`):** Single source of truth for Zod schemas and TypeScript/JSDoc types shared by Express API validation, orchestrator persistence, and React UI forms/API client.

### Target Directory Layout (Incremental Refactor in Phase 5)
```text
shared/
  contracts/
    common.js (→ .ts)       # StageId, Format, ProviderId, ErrorResponse
    project.js (→ .ts)      # ProjectSchema, CreateProjectInput, UpdateProjectInput, DuplicateProjectInput
    settings.js (→ .ts)     # SettingsSchema, BrandSchema
    stages.js (→ .ts)       # PlanningOutput, DirectorOutput, MotionOutput, MontageOutput, CoversOutput, ExportOutput
server/
  routes/                   # Thin Express routers (projects, stages, assets, settings, health)
  orchestrator/             # Pipeline state machine, stage runners, job recovery
  domain/                   # Planning, director, audio/subtitle timing, asset matching, quality gate
  infra/
    providers/              # Interfaces + Gemini/OpenAI/Edge/Fake implementations
    store.js                # Atomic JSON persistence, safe path resolution, .env secret isolation
    ffmpeg.js               # FFmpeg/FFprobe execution with timeouts & typed errors
    remotionRenderer.js     # Remotion MP4 export reading unified project/motion/subtitle settings
    coverRenderer.js        # Headless Edge/Chrome cover PNG rendering
  index.js                  # Express app factory (`createApp`) + `127.0.0.1` server bootstrap
src/
  api/                      # Typed API client with unified error handling
  state/                    # Project/settings hooks & state management
  components/
    stages/                 # Split from monolithic StageViews.jsx (one file per stage + shared StageNextStepBar)
    modals/                 # NewProjectModal, BrandSettingsModal, CommandPaletteModal, HelpModal
    panels/                 # ProjectContentPanel, MediaLibraryPanel
    ui/                     # Reusable UI primitives
  remotion/                 # StudioVideo.jsx reading theme, animationSpeed, subtitleFontSize/Position
```

---

## 2. Shared Zod Contracts & API Validation

1. **Request Validation (`AUD-015`):**
   - `CreateProjectInputSchema`: `title`, `idea`, `format`, `targetDuration`, `promoPreset`, `audience`, `tone`, `hashtags`, `ttsVoice`, `bgmPreset`, `selectedAssets`.
   - `UpdateProjectInputSchema`: Partial update including `audioSettings`, `motionSettings`, `renderSettings`, `coverOverrides`, `selectedAssets`, `hashtags`, `promoPreset`, `bgmPreset`, `script`.
   - `UpdateStageInputSchema`: Validates stage-specific output against `STAGE_SCHEMAS[stage]` before persisting.
   - `UpdateSettingsInputSchema`: Validates `provider` (`'gemini' | 'openai'`), `model`, `ttsProvider`, `ttsVoice`, `ttsStyle`, `apiKey` (never echoed back in plaintext on `GET /api/settings`).
   - `AnalyticsInputSchema`: `views`, `likes`, `comments`, `shares`, `watchTimeSec`, `notes`.
2. **Unified Error Shape:**
   - `{ ok: false, error: { code: string, message: string, details?: unknown } }` with proper HTTP status (`400` validation, `404` not found, `409` invalid state transition, `500` internal).

---

## 3. Pipeline & State Machine Fixes (Design)

1. **Fix `waiting_approval` Off-by-One (`AUD-002`):**
   - Keep `project.currentStage` pointing to the **stage that just completed and is awaiting approval** (or store `pendingApprovalStage` explicitly).
   - `App.jsx` approval banner and `StageViews` `StageNextStepBar` both read the same canonical helper (`getAwaitingApprovalStage(project)`), so the approve CTA is always visible and labels the exact next stage.
2. **Fix `director` vs `subtitleCues` Ordering (`AUD-004`):**
   - Ensure audio + word timestamps (`ensureProjectAudio`) run **before** `director` sub-shot snapping (either as a pre-step inside `director` when `plan.subtitleCues` is empty, or by running audio/timing generation immediately after `planning` approval), so `buildSubShotsForScene` always receives real `subtitleCues` on a fresh pipeline run.
3. **Wire Context into `planning` (`AUD-006`):**
   - Pass `brand.md` guidelines, `project.selectedAssets` metadata, `project.hashtags`, and `getPerformanceLessons()` into `runPlanningAgent`.

---

## 4. Proposed Removals, Merges, and Replacements

> **Explicit user approval is requested for each removal/replacement below before Phase 4 execution.**

| Item | Proposed Action | Justification | Affected Files |
|---|---|---|---|
| **Dead `PRODUCTION_ORDER` & unused agents (`AUD-005`)** (`researcher`, `writer`, `critic`, `qa`, `runScriptWithCriticLoop`) | **Remove** dead orchestrator code & unused prompt/agent files (after extracting `getPerformanceLessons()` usage into `planning.js`). | Exported in `server/orchestrator.js` but never called by `STAGE_RUNNERS` or any HTTP route. Maintaining two competing pipelines causes confusion and dead schema drift. | `server/orchestrator.js`, `server/agents/{researcher,writer,critic,qa}.js`, `server/prompts/{researcher,writer,critic,qa,director}.js` |
| **`provider: 'local'` ("محرك الاستوديو المحلي") (`AUD-003`)** | **Remove** misleading `local` option; default to `'gemini'` and show explicit API-key configuration status in UI. | `server/services/llm.js:33` silently remaps `'local'` → `'gemini'` and throws missing API key error, contradicting the UI promise "يعمل فوراً بدون مفتاح API". | `src/components/BrandSettingsModal.jsx`, `server/store.js`, `server/services/llm.js` |
| **`ttsRate` selector (`AUD-011`)** | **Remove** dead control & unused parameter. | `TTS_RATES` only has one option (`+0%`), `tts.js` ignores `rate`, and Gemini TTS uses `ttsStyle` instead. | `src/constants.js`, `src/components/NewProjectModal.jsx`, `ProjectContentPanel.jsx`, `StageViews.jsx`, `BrandSettingsModal.jsx`, `server/tts.js` |
| **`cutPlan` editor in `MontageStageView` (`AUD-007`)** | **Remove** (Recommended) *or* **Fix** by wiring into `StudioVideo.jsx` / `ffmpeg.js`. | Currently edits `cut-plan.json` with zero effect on Remotion or FFmpeg export. Shot-level asset selection is already handled by `director` (`shots` / `scenes`). Removing eliminates a deceptive control; alternatively we can wire it if desired. | `src/components/StageViews.jsx`, `server/agents/montage.js`, `server/schemas/stages.js` |
| **`motion-code` HTML editor & `PUT /api/projects/:id/motion-code` (`AUD-010`)** | **Replace / Remove** raw HTML code editor in `MotionStageView` (keep Remotion as the single canonical export engine, and make `motionSettings` drive both preview and export). | `ffmpeg.js` defaults to `renderWithRemotion()`, so raw edits to `projects/motion/<id>/index.html` never appear in exported MP4s. Replacing raw HTML editing with working `motionSettings` + shot editor guarantees WYSIWYG export. | `src/components/StageViews.jsx`, `server/index.js`, `server/ffmpeg.js` |
| **`subtitleFontSize` & `subtitlePosition` (`AUD-008`)** | **Fix** (wire into `ProjectContentPanel` UI, `StudioVideo.jsx`, and `motionEngine.js`) *or* **Remove** from `renderSettings`. | Currently initialized in `store.js` and `ProjectContentPanel` state but unread by renderers and hidden from UI. **Recommended:** Fix & expose so users can control subtitle size/position end-to-end. | `src/components/ProjectContentPanel.jsx`, `src/remotion/StudioVideo.jsx`, `server/motionEngine.js`, `server/store.js` |

---

## 5. Implementation Order (P0 → P1 → P2/P3) & Verifiable Tasks

### Phase 3 — Safety Net (Before Behavior Changes)
- **T3.1:** Add test runner (`vitest`) and Playwright E2E harness (`@playwright/test`) [requires dependency approval].
- **T3.2:** Introduce provider interfaces (`LLMProvider`, `TTSProvider`, `STTProvider`, `ImageGenProvider`) + deterministic **Fake Providers** (`STUDIO_FAKE_PROVIDERS=1`) so **zero real model tokens** are spent in tests.
- **T3.3:** Write characterization tests for `store.js`, `schemas/stages.js`, `director.js` (`buildSubShotsForScene`), and `createApp()` API lifecycle.
- **T3.4:** Write Core User Journey E2E test (`Create project → Upload assets → Run pipeline → Preview → Edit a shot → Export`) — initially marking broken assertions (`AUD-001`, `AUD-002`, etc.) as expected failures until Phase 4.

### Phase 4 — Functional Repair (P0 → P1)
- **T4.1 (P0, `AUD-001`):** Fix `ExportStageView` `onUpdateProject` prop & wire `getPerformanceLessons()` into `planning.js`. Verify via Playwright click + persistence check.
- **T4.2 (P0, `AUD-002`):** Fix `waiting_approval` stage tracking in `orchestrator.js`, `App.jsx`, and `StageViews.jsx`. Verify approval banner & `StageNextStepBar` across all 6 stages.
- **T4.3 (P0, `AUD-003`):** Remove misleading `local` provider option; surface clear API-key status in `BrandSettingsModal` and header.
- **T4.4 (P0, `AUD-004`):** Ensure `subtitleCues` are generated before `director` runs `buildSubShotsForScene`. Verify shot boundaries snap to cues on fresh run.
- **T4.5 (P0, `AUD-006`):** Inject `brand.md`, `selectedAssets`, `hashtags`, and `getPerformanceLessons()` into `runPlanningAgent`.
- **T4.6 (P0/P1, Removals):** Execute approved removals/replacements (`AUD-005`, `AUD-007`, `AUD-010`, `AUD-011`).
- **T4.7 (P1, `AUD-008`, `AUD-009`):** Wire `motionSettings.theme`, `animationSpeed`, and `subtitleFontSize`/`subtitlePosition` into `StudioVideo.jsx` (Remotion) and `motionEngine.js`.
- **T4.8 (P1, `AUD-012`, `AUD-013`, `AUD-014`):** Fix `ProjectContentPanel` dropped fields (`promoPreset`, `bgmPreset`, `audioSettings`, `motionSettings`, `coverOverrides`), expose `bgmVolume` / `autoGenerateImages`, and fix `duplicateProject` to copy all settings.

### Phase 5 — Architectural Refactoring
- **T5.1:** Move schemas to `shared/contracts/` and enforce Zod validation on all Express routes (`AUD-015`).
- **T5.2:** Split `server/index.js` into `server/routes/*` + `createApp()`; extract `server/domain/*` and `server/infra/*` with one-way imports.
- **T5.3:** Split monolithic `src/App.jsx` (1628 lines) and `src/components/StageViews.jsx` (2053 lines) into focused stage/panel/hook modules (`AUD-020`), and add `.catch()` error handling to all UI async actions (`AUD-016`, `AUD-019`).
- **T5.4:** Add incremental strict TypeScript (`tsconfig.json` with `checkJs` / `.ts` migration on contracts & server core), ESLint + Prettier, and run `knip` to verify zero dead code.

### Phase 6 — Reliability & Security
- **T6.1:** Atomic JSON writes (`writeFileSync` to `.tmp` + `renameSync`) in `store.js` and `orchestrator.js` (`AUD-018`).
- **T6.2:** Strict path traversal guards (`path.resolve` containment check) on `/raw`, `/projects`, `/exports`, and upload filenames.
- **T6.3:** Persisted pipeline job recovery on server restart (mark stale `running` jobs as `paused`/`failed` with clear recovery message), timeouts/retries on external calls, and structured logging.

### Phase 7 — Final Verification & Documentation
- **T7.1:** Run fresh `lint`, `typecheck`, unit/integration tests, `npm run build`, `npm run audit:ui`, and full Playwright Core User Journey E2E with fake providers.
- **T7.2:** Update `AUDIT.md` (all items verified), `README.md`, `ARCHITECTURE.md`, and `docs/engineering/`.

---

## 6. Testing Strategy & Core User Journey

### Zero-Token Testing Principle
- All automated tests run with `STUDIO_FAKE_PROVIDERS=1` (or injected fake provider instances).
- `FakeLLMProvider` returns schema-valid deterministic JSON for `planning` and `covers`.
- `FakeTTSProvider` writes a valid minimal WAV file (matching scene durations) without calling Gemini or Edge TTS.
- `FakeSTTProvider` returns deterministic word timestamps aligned to the generated WAV.
- `FakeImageProvider` generates a local solid/gradient PNG without calling Imagen.

### Core User Journey (E2E Verification Target)
1. **Create project:** Open New Project modal → fill title, idea, format, preset → submit → verify project appears in sidebar & persists across reload.
2. **Upload assets:** Open Media Library → upload a sample image/audio asset → select asset for project.
3. **Run pipeline:** Trigger pipeline (with fake providers) → step through `waiting_approval` gates (`planning` → `director` → `motion` → `montage` → `covers` → `export`) verifying approval banner & `StageNextStepBar` work at every stage.
4. **Preview:** Verify motion preview, audio playback source, SRT cues, and cover variants render without console/page errors.
5. **Edit a shot:** Edit a scene/shot (narration/onScreenText/visualType or motionSettings) → save → verify persistence.
6. **Export:** Run export → verify MP4/cover outputs are generated on disk and downloadable via `/exports/...` or `/projects/...`, and test `ExportStageView` analytics save without crashing.
