# PDF reader embedding repair

The report reader embeds the authenticated, hash-verified PDF endpoint in an
iframe. The global observability middleware applied `X-Frame-Options: DENY` to
that endpoint as well, causing Chromium to refuse the document.

Successful GET/HEAD responses (200 or 206) from the exact registered PDF route,
with `application/pdf` content type, now use `SAMEORIGIN` and CSP
`frame-ancestors 'self'`. Other responses passing through the middleware retain
DENY. Authentication short-circuit responses are unchanged. Document identity,
hash validation, private caching and byte-range behavior are unchanged.

Validated locally: 11 reader/security tests; a real authenticated browser test
reproduces refusal with DENY, then renders both pages with the corrected headers.
Full PDF bytes and a range request match the fixture. The standalone repair's
nine policy boundary cases, embedded Python and Bash syntax are checked.

`deploy/ecs/repair-pdf-frame-offline.sh` locates the running backend via its PID,
patches only the expected header assignment, preserves ownership and permissions,
saves a backup, restarts the backend and checks health. It rolls back on failure.
It shares the deployment lock with frontend releases. It does not change the
frontend revision, database, report blobs or Nginx configuration.

Run as root on ECS. The downloadable delivery name is `deploy-pdf-frame-v24.sh`.
Use its `status` argument for progress and the receipt/backup location. Production
authenticated visual acceptance requires reloading the report reader after it
prints `PASS PDF same-origin embedding repair; backend healthy.`
