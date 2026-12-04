# Matching page code and data

The publisher binds each page to the full SHA-256 digests of its local executable scripts. Native browser Subresource Integrity rejects wrong bytes before they execute, regardless of a URL's query string. A page received before a deployment will reject a different script received afterwards; a newer page similarly rejects a cached older payload. LF and CRLF representations of the same source are explicitly accepted for local Windows validation and GitHub publication.

Optional scripts use the same rule. Pages with the lazy loader contain an inert JSON digest manifest for the published data files, including report shards. The loader requires a same-origin URL present in this manifest, sets native integrity metadata before insertion, and keeps existing failure/retry behavior. No eval, blob execution, additional source trust or CSP relaxation is used.

`assets/release-guard.js` is a deliberately small, backward-compatible recovery bootstrap. It is loaded before bound scripts and is not itself integrity-pinned, so it can explain failed loads even when an older page meets newer code. It performs no archive calculation and does not interpret match data. Do not add business logic to it. A static script failure hides interactive results/forms and offers a cache-busting refresh preserving the URL's parameters and fragment. Optional data failure preserves the already-loaded view and its retry; the warning clears when the affected request recovers.

`pipeline/engine/script_integrity.py` creates and validates bindings after generators and ordinary URL versioning. Missing/stale bindings block publication. Query hashes remain useful cache keys but are not described as server-side immutability. This guards matching bytes, not correctness of the recorded facts, and cannot repair already-open pre-rollout pages that never loaded the guard.

Regression: `tests/release-compatibility.cjs` replaces valid code/core/optional responses with different executable bodies. Those bodies must not run; initial results must stay hidden, optional archive rankings remain usable, refresh preserves filters, and retry works with matching content. Existing lazy-load and report-shard tests remain active. No standalone service worker or cache rewrite is introduced.

Mechanism reference: [W3C Subresource Integrity](https://www.w3.org/TR/sri/), response verification and integrity violation handling. The implementation uses the established script integrity attribute, not draft Integrity-Policy headers.

Sandboxed feedback embeds have an opaque security origin and may reject integrity-bound script requests through CORS. The early bootstrap therefore preserves the existing safe direct-opening link and removes the form without needing the data scripts to run. The normal report script retains its own framing guard for older pages. No CORS or framing policy is relaxed.

An integrity-rejected script can remain in the current document’s resource cache. Optional retries therefore add a fresh request parameter after failure while retaining the original expected digest. The warning tracks the canonical asset URL, so a successful fresh request clears it. No mismatched bytes are accepted to recover.

The refresh action replaces recorded failed same-origin HTTP-cache entries with `cache: reload` fetches before navigating to fresh HTML. Responses are not executed or interpreted; the new page still enforces its digests. An eight-second abort bound prevents a failed network from trapping the refresh button. This handles cacheable mismatches as well as document-local failed-resource caching.
