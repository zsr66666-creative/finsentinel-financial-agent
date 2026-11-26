# Financial Analysis UI Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Polish the financial analysis page with readable numbers, LaTeX-style formulas, direct PDF actions, and a compact evidence drawer.

**Architecture:** Keep API normalization unchanged. Add presentation helpers and local drawer state in `financial-analysis-panel.tsx`; add focused styles in `globals.css`; cover formatting and drawer behavior with frontend node tests.

**Tech Stack:** Next.js 15, React, TypeScript, CSS, Node test runner.

## Global Constraints

- Do not change backend routes, calculation semantics, or evidence identifiers.
- Do not add a runtime math rendering dependency; use accessible LaTeX-style text with a typeset fraction layout.
- Preserve light and dark themes and the existing portal component language.

---

### Task 1: Add presentation helpers and failing tests

**Files:**
- Modify: `frontend/src/lib/financial-analysis-presentation.mjs`
- Create: `frontend/tests/financial-analysis-presentation.test.mjs`

- [ ] Add tests for locale number formatting, percent formatting, ratio formatting, and formula expression and substitution selection.
- [ ] Run the focused test and confirm it fails because the helper does not exist.
- [ ] Implement `formatAnalysisValue(value, unit)`, `formulaExpression(name)`, and `formulaSubstitution(metric)` with null-safe output.
- [ ] Run the focused test and the full frontend suite.

### Task 2: Replace the financial analysis presentation

**Files:**
- Modify: `frontend/src/components/financial-analysis-panel.tsx`
- Modify: `frontend/src/app/globals.css`

- [ ] Add compact chart rows with formatted values and stable value columns.
- [ ] Add formula cards with expression, collapsed substitution, and result.
- [ ] Add compact evidence rows and a right-side drawer with backdrop, close button, and Escape handling.
- [ ] Keep direct source PDF links and physical page metadata in the drawer.
- [ ] Run TypeScript checks and frontend tests.

### Task 3: Verify and commit

**Files:**
- Modify: `frontend/tests/financial-analysis.test.mjs` if an existing contract test needs extension.

- [ ] Add a regression assertion that the panel includes the drawer label and PDF action while hiding full evidence details by default.
- [ ] Run `npm test --prefix frontend`.
- [ ] Run `npx --prefix frontend tsc --noEmit`.
- [ ] Run `npm run build --prefix frontend`.
- [ ] Review the diff and commit the implementation.
