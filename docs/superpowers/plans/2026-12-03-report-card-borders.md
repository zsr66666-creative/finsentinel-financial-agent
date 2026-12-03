# Report card borders implementation plan

**Goal:** Apply the user-approved report card preview without changing data or pagination.

**Architecture:** Scoped CSS in frontend/src/app/portal.css, inheriting existing theme tokens. No API changes.

- [x] Apply white/lavender cards, clearer borders, grouped coverage metadata and separate actions. Keep the source disclosure keyboard accessible.
- [x] Adapt colors for dark mode and card spacing for mobile.
- [x] Run frontend tests, production build and existing report pagination browser regression; inspect desktop/mobile/dark captures.
- [ ] Commit fixed source revision and build/read back the ECS source archive.
- [ ] Deploy via the existing guarded installer if SSH is available; otherwise deliver the verified archive and exact console command.
- [ ] Verify deployed revision, services and public assets; distinguish deployment from preview acceptance.

Validation: 88 frontend tests pass, Next production build passes, existing report browser regression passes at five widths with filtering/page boundaries/source links. Desktop/mobile/dark captures visually inspected. SSH to ECS port 22 timed out twice; public HTTPS returned 200. Deployment pending transport access.
