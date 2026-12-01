# Company card colour implementation plan

Goal: implement approved 05-company-colour-study.png in the existing cream and rounded portal.
Architecture: retain the live catalog and links; replace company card markup and its existing CSS block. No new dependencies.

- [x] Update search/filter hierarchy and company cards: industry badge, actual period chips, source status and linked actions.
- [x] Replace card rules with semantic blue/purple/teal/gold tokens and explicit dark theme equivalents. Preserve responsive layout.
- [x] Run frontend tests and production build; inspect desktop/mobile rendering and filters with local API fixtures.
- [x] Commit and build source package; verify manifest and provide checksum and manual ECS instructions.
