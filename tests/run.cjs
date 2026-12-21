const { spawnSync, fork } = require('node:child_process');
const path = require('node:path');
(async () => {
  let server;
  const env = { ...process.env };
  if (!env.SITE_URL) {
    server = fork(path.join(__dirname, 'server.cjs'));
    env.SITE_URL = await new Promise((resolve, reject) => {
      server.once('message', resolve);
      server.once('error', reject);
    });
  }
  let status = 0;
  try {
    for (const name of [
      'safe-html',
      'match-evidence-loading',
      'leave-match-list',
      'enlarged-archive-rows',
      'enlarged-name-transitions',
      'archive-phone-spacing',
      'archive-desktop-spacing',
      'enlarged-ranking-rows',
      'enlarged-ranking-columns',
      'enlarged-opponents',
      'enlarged-meetings',
      'enlarged-scoring-rows',
      'enlarged-scoring-cards',
      'enlarged-scoring-columns',
      'enlarged-controls',
      'control-spacing',
      'ranking-comparison',
      'ranking-host-context',
      'ranking-note-focus', 'ranking-source-focus',
      'result-and-crowds',
      'evidence-retry-empty',
      'mobile-match-return',
      'linked-close',
      'filtered-link',
      'link-recovery',
      'link-retry',
      'filtered-back',
      'width-back',
      'match-action-resize',
      'reference-resize',
      'retry-resize',
      'manual-link',
      'expanded-discovery',
      'data-check-notes',
      'filter-groups',
      'filter-definitions',
      'team-search',
      'release-compatibility',
      'audit-critical',
      'match-link-notices',
      'date-provenance',
      'recorded-references',
      'recorded-book-pages', 'additional-book-references', 'yearbook-reference-scopes', 'named-publisher-references', 'tour-bibliography', 'reference-descriptions',
      'recorded-web-links',
      'source-contexts',
      'source-corrections',
      'rwc-2011-source-review',
      'rwc-2011-knockout-source-review',
      'rwc-2011-october-source-review',
      'rwc-2011-final-pool-source-review',
      'rwc-2011-september-source-review',
      'rwc-2011-mid-pool-source-review',
      'rwc-2011-early-pool-source-review',
      'rwc-2011-harbour-source-review',
      'rwc-2007-finals-source-review',
      'rwc-2007-quarters-source-review',
      'rwc-2007-pools-source-review',
      'rwc-2003-source-review',
      'six-nations-2012-13',
      'rugby-championship-2012',
      'international-sources-2012-13',
      'awarded-draw',
      'match-identity',
      'test-reconciliation',
      'japan-cap-reconciliation',
      'national-tests-2012',
      'japan-taipei-2002',
      'japan-england-a',
      'japan-pacific',
      'japan-australia-a',
      'record-order',
      'meaning-labels',
      'test-status-basis',
      'image-dimensions',
      'header-image-budget',
      'light-logo',
      'context-messages',
      'calendar-stepping',
      'mobile-timeline',
      'disclosure-keyboard',
      'filter-availability',
      'static-skip-links',
      'static-navigation',
      'display-consistency',
      'summary-dates',
      'report-framing',
      'table-accessibility',
      'scoring-scope',
      'early-scoring-scope',
      'scoring-transitions',
      'scoring-reference-basis',
      'loading-bypass',
      'quarantine',
      'opponent-perspective',
      'toggle-states',
      'general-feedback',
      'share-links',
      'archive-loading',
      'compact-archive',
      'rankings-links',
      'rankings-loading',
      'csv-export',
      'csv-context',
      'contrast',
      'accessibility',
      'supporting-pages',
      'security-policy',
      'discovery',
      'static-download',
      'social-metadata',
      'badge-readability',
      'minimum-text',
      'narrow-chart-text',
      'mobile-meetings',
      'mobile-opponents',
      'mobile-chart',
      'chart-axis',
      'numeric-inputs',
      'focus-recovery',
      'status-sharing',
      'ranking-context',
      'ranking-record-limits',
      'tool-readability',
      'visitor-terminology',
      'start-format',
      'rank-sharing',
      'filter-coverage',
      'date-spacing',
      'audit-contrast',
    ]) {
      const result = spawnSync(
        process.execPath,
        [path.join(__dirname, name + '.cjs')],
        { stdio: 'inherit', env },
      );
      if (result.error) throw result.error;
      if (result.status !== 0) {
        status = result.status || 1;
        break;
      }
    }
  } finally {
    if (server) server.kill();
  }
  process.exitCode = status;
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
