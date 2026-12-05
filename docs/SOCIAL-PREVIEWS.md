# Share previews

Each public tool, information page and generated team/rivalry summary declares
its own static title, description and canonical Open Graph URL. The shared brand
image is an opaque 1200 × 630 PNG; its dimensions, media type and alternative
text are included for crawlers. Twitter card metadata mirrors the same values.

`tools/build-social.py` runs after discovery pages are generated and before their
sitemap digests are calculated. This prevents generated pages from retaining the
About page's share URL or title. To recreate the image with the existing artwork,
run `node tools/render-social.cjs` and inspect `assets/share-card.png`.

Filters, selected matches and ranking dates use URL fragments. Fragments are not
sent in HTTP requests, so a shared match/filter URL has its parent page's preview.
The link still opens the selected view in a JavaScript-enabled browser. Unique
per-match social cards would require distinct crawlable pages or server-side
rendering; this change does not implement those features.

Tests check raw page metadata with JavaScript disabled, the image response and
dimensions, and opacity of every decoded pixel. Social networks may cache old
cards or crop images differently. These checks do not certify the appearance
inside every messaging or social-network application.
