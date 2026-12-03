# Feedback pages in frames

The report and general-feedback forms activate only in a top-level page. An embedded page removes the form before registering submission handlers or requesting a match shard, and offers a direct link in a new tab with `noopener noreferrer`. Match/general query parameters are preserved. Direct visits retain the existing form behavior.

This is a limited client-side mitigation, not a sitewide framing ban. It does not stop an external site from displaying other archive pages or imitating the site. With JavaScript disabled, the form remains hidden and cannot submit. A sandbox may block new tabs; visitors can instead open the archive directly.

The stronger control is a response-header `Content-Security-Policy: frame-ancestors` policy. The existing HTML CSP cannot provide it: [MDN documents that frame-ancestors is unsupported in meta elements](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/frame-ancestors). No ineffective meta directive or automatic top-window navigation has been added. Hosting and response headers remain unchanged; changing the hosting/CDN is outside this fix.

The regression test uses direct visits and cross-origin frames, including sandboxed frames, at phone and desktop widths. It checks form removal, safe direct navigation and zero form submissions. No real feedback is sent.
