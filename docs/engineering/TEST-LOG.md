---
noteId: "dc258fc0014f11f2a461dd68698142f9"
tags: []

---

# TEST-LOG.md — Verification & Test Execution Log

## 2026-12-26 — Baseline Verification (Phase 1)

- **Commit:** `723e840` (`audit/full-audit-refactor`)
- **Environment:** Windows, Node.js `v24.18.0`, FFmpeg `9.1-full_build-www.gyan.dev`

### 1. Production Build
- **Command:** `npm run build`
- **Actual Result:** **PASS** (exit code 0, 4.67s)
- **Output Summary:** `vite v6.4.6 building for production... 1647 modules transformed. dist/index.html 1.00 kB, dist/assets/index-DhJ8mCen.css 57.43 kB, dist/assets/index-Dy5J0Dt9.js 451.57 kB`.

### 2. Static UI/UX Audit Script
- **Command:** `npm run audit:ui` (`node scripts/usability-audit.mjs`)
- **Actual Result:** **PASS** (12/12 static checks passed)
- **Limitations:** Script only performs static regex/file-existence checks on `src/` and `src/index.css`; it does NOT execute the app, test APIs, or verify that controls work.

### 3. Automated Unit / Integration / E2E Tests
- **Command:** N/A — no test runner or test files exist in repository.
- **Actual Result:** **MISSING (0 tests)**

### 4. Live Server & Playwright UI Inspection
- **Target:** `http://127.0.0.1:3847` (running `server/index.js` serving `dist/`)
- **Health Check:** `curl.exe -s http://127.0.0.1:3847/api/health` → `{"ok":true,"ffmpeg":{"available":true,...}}`
- **Playwright Run 1 (Initial empty state, 0 projects):**
  - `consoleErrors`: 0, `pageErrors`: 0, `failedRequests`: 0
  - Verified modals open/close: `BrandSettings`, `AISettings`, `NewProject`, `CommandPalette` (`Ctrl+K`).
- **Playwright Run 2 (Full interactive lifecycle with temporary project, deleted after test):**
  - `create_project`: PASS (`visibleInHeader: true`)
  - `reload_persistence`: PASS (`visibleInSidebar: true`)
  - `inline_title_persist`: PASS (`persisted: true`)
  - `workspace_tabs`: PASS (3/3 tabs `aria-selected="true"`)
  - `pipeline_stages`: PASS (6/6 stage tabs clickable)
  - `export_analytics_click`: **FAIL** — `pageError: "onProjectChange is not defined"`
  - `logs_drawer`: PASS (`visible: true`)
  - `help_modal_shortcut` (`?`): PASS (`open: true`)
  - `delete_project_and_reload`: PASS (`stillExists: false`)
- **Remaining Limitations:** Pipeline execution (`runPipeline`) was NOT executed against live Gemini/OpenAI APIs to avoid spending real model tokens (Rule 7) and because no fake provider layer exists yet.
