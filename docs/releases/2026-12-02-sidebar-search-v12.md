# Sidebar and search interactions v12

- Desktop menu toggles between the existing 206px sidebar and a 72px icon rail. Preference is saved locally; storage failure does not block toggling.
- Navigation labels remain available through accessible names and native tooltips. Mobile retains the existing modal drawer.
- Reproduced misleading search state: the global `button:disabled { cursor: wait }` styled the empty search button as busy after catalog loading finished. Search now shows a waiting cursor only while catalog loading is active.
- Search suggestions, exact company navigation and fallback company filtering retain their existing behavior. No server failure was demonstrated by the hover reproduction.

Validation: 84 frontend tests; production Next build; browser regression with synthetic API fixtures, eight widths from 320 to 2372px, no horizontal overflow or sidebar overlap, persistence, hover cursor, suggestion selection, fallback search and mobile drawer. Fixtures do not establish production API availability. ECS deployment and user acceptance remain pending.

Browser regression: start production frontend on loopback port 3201, install Python playwright and its Chromium browser, then run `python scripts/verify_portal_navigation.py`. Optional `PORTAL_TEST_BROWSER` selects an installed Chromium executable and `PORTAL_TEST_ARTIFACTS` selects screenshot output directory. The script uses an isolated headless browser and mock API responses.
