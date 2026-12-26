---
noteId: "dc100bf0014f11f2a461dd68698142f9"
tags: []

---

# DECISIONS.md — Engineering Decisions Log

## DEC-001: Establish Dedicated Audit Branch & Baseline Commit
- **Date:** 2026-12-26
- **Context & Problem:** On initial inspection, `main` had 9 modified files and 13 untracked files/directories (`src/components/ui/`, `src/hooks/`, `scripts/usability-audit.mjs`, etc.) from prior un-committed UI work.
- **Alternatives Considered:**
  1. Leave working tree dirty on `main` during Phase 1.
  2. Discard uncommitted changes.
  3. Create `audit/full-audit-refactor` branch and commit the existing working tree as the pre-audit baseline (`723e840`), leaving `main` untouched at `fe152f4`.
- **Selected Approach:** Option 3.
- **Technical Justification:** Satisfies Critical Operating Rule 1 ("Work on a dedicated Git branch. Inspect the repository and establish a committed baseline before implementation") while preserving all existing code without modifying it during Phase 1.
- **Consequences & Trade-offs:** `main` remains clean at `fe152f4`; all future diffs on `audit/full-audit-refactor` are cleanly measured against `723e840`.
- **Approval Status:** Procedural baseline (no behavioral change).

---

## DEC-002: Playwright Execution via System Edge Binary
- **Date:** 2026-12-26
- **Context & Problem:** `playwright` is not listed in `package.json` dependencies; launching default headless Chromium via `npx` cache hung waiting for a missing browser binary.
- **Alternatives Considered:**
  1. Install `playwright` into `package.json` during Phase 1 (violates "no adding dependencies without approval" and Phase 1 read-only rule).
  2. Use cached `playwright` module in `%LOCALAPPDATA%\npm-cache\_npx` pointing `executablePath` to system Microsoft Edge (`msedge.exe`).
- **Selected Approach:** Option 2 for Phase 1 read-only discovery.
- **Technical Justification:** Zero modifications to `package.json` or `node_modules` during Phase 1, while enabling full live browser verification.
- **Consequences & Trade-offs:** In Phase 3 (Safety Net), we will request approval to add proper test dependencies (`vitest`, `@playwright/test` or similar).
- **Approval Status:** Phase 1 tooling choice; dependency addition deferred to Phase 2/3 approval.

---

## DEC-003: Target Architecture, One-Way Boundaries & Removals (Proposed in Phase 2)
- **Date:** 2026-12-26
- **Context & Problem:** Phase 1 identified 20 audit findings (6 P0, 8 P1, 6 P2/P3), including two competing pipeline definitions (`STAGE_ORDER` vs dead `PRODUCTION_ORDER`), disconnected UI controls (`local` provider, `ttsRate`, `cutPlan`, `motion-code` vs Remotion export, `subtitleFontSize`/`subtitlePosition`), and zero automated tests.
- **Proposed Approach (see `ARCHITECTURE-PLAN.md`):**
  1. Enforce one-way module boundaries: `UI → API → orchestrator → domain → infrastructure` with `shared/contracts/` Zod schemas.
  2. Standardize on Remotion (`StudioVideo.jsx`) as the canonical MP4 export engine and remove/replace raw `motion-code` HTML editing (`AUD-010`).
  3. Remove dead `PRODUCTION_ORDER` agents (`AUD-005`), misleading `local` provider (`AUD-003`), dead `ttsRate` (`AUD-011`), and disconnected `cutPlan` (`AUD-007`) — or wire `cutPlan` / `subtitleFontSize` if user prefers.
  4. Introduce provider interfaces + deterministic fake providers (`STUDIO_FAKE_PROVIDERS=1`) with `vitest` and `@playwright/test` for zero-token automated testing.
- **Approval Status:** **Pending explicit user approval at Phase 2 gate.**
