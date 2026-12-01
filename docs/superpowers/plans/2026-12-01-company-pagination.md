# Company pagination implementation plan

Goal: 12 companies per page, existing colour design, manual ECS delivery.
Architecture: client-side paging after full-catalog filters. Local state resets on search/industry/route query changes; derived page clamps if catalog shrinks. Compact and report views retain existing behavior.

- [x] Test 31 companies as 12/12/7 with no gaps, empty/single page and invalid/out-of-range page handling; bounded page numbers for large catalogs.
- [x] Implement typed pagination helper and integrate count, previous/next and accessible numbered controls; scroll to catalog on page changes, reset on filters.
- [x] Verify frontend tests/build and browser pagination, filter reset, first/last disabled states, empty data, mobile/dark layout.
- [x] Commit; package and read back manifest/revision; deliver ECS upload link and Bash.
