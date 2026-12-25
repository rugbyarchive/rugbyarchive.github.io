/* Share the current tool URL; clipboard denial offers a selectable link. */
(function () {
  'use strict';
  const anchor =
    document.querySelector('.export-help') || document.getElementById('export') || document.getElementById('today');
  if (!anchor) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'copy-view-link';
  button.className = 'ghostbtn';
  button.textContent = 'Copy link';
  button.setAttribute('aria-label', 'Copy link to this view');
  const status = document.createElement('span');
  status.className = 'share-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const fallback = document.createElement('div');
  fallback.className = 'share-fallback';
  fallback.hidden = true;
  const input = document.createElement('textarea');
  input.rows = 4;
  input.readOnly = true;
  input.setAttribute('aria-label', 'Link to this view');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'ghostbtn';
  close.textContent = 'Close link';
  close.onclick = () => {
    clearFeedback();
    button.focus();
  };
  fallback.append(input, close);
  anchor.after(button, status, fallback);
  const viewURL = () =>
    typeof window.RUGBY_RANKING_URL === 'function' ? window.RUGBY_RANKING_URL() : location.href;
  let request = 0;
  // Each result belongs to the view that was copied. An old prompt can
  // finish after someone changes a filter or leaves the comparison.
  function clearFeedback() {
    request++;
    fallback.hidden = true;
    input.value = '';
    status.textContent = '';
  }
  window.addEventListener('rugby:view-changed', clearFeedback);
  window.addEventListener('hashchange', clearFeedback);
  window.addEventListener('popstate', clearFeedback);
  input.addEventListener('focus', () => input.select());
  button.onclick = async () => {
    const current = ++request;
    const initial = document.activeElement;
    fallback.hidden = true;
    status.textContent = '';
    const url = viewURL();
    const stillCurrent = () => current === request && !button.disabled && url === viewURL();
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(url);
      if (stillCurrent()) status.textContent = 'Link copied.';
    } catch (_) {
      if (!stillCurrent()) return;
      input.value = url;
      fallback.hidden = false;
      status.textContent = 'Select and copy this link.';
      // A permission prompt may finish after the visitor has moved on.
      if (document.activeElement === initial && (initial === button || initial === document.body)) {
        input.focus();
        input.select();
        fallback.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
  };
})();

// A history traversal can rebuild the whole tool and lose keyboard focus.
// The archive has its own return handling for charts and match reports.
(function () {
  'use strict';
  const help = 'a.export-help[href]';
  const navigation = document.querySelector('#opp-find, #step-unit, #f-target')
    ? '.mainnav a[href], .mobile-nav a[href], ' + help
    : help;
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.detail !== 0 || event.button !== 0 ||
        event.altKey || event.ctrlKey || event.shiftKey || event.metaKey) return;
    const link = event.target.closest?.(navigation);
    if (!link || link !== document.activeElement || link.hasAttribute('aria-current') ||
        link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const toolReturn = { view: location.href, target: link.href };
    try {
      history.replaceState({ ...history.state, toolReturn }, '');
    } catch { /* The browser can still follow the link. */ }
  });
  window.addEventListener('pageshow', event => {
    const saved = history.state?.toolReturn;
    if (!saved) return;
    try {
      const state = { ...history.state };
      delete state.toolReturn;
      history.replaceState(state, '');
    } catch { /* Respect history storage restrictions. */ }
    if (saved.view !== location.href ||
        (!event.persisted && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward')) return;
    requestAnimationFrame(() => {
      const focused = document.activeElement;
      if (saved.view !== location.href || (focused !== document.body && focused?.href !== saved.target)) return;
      const targets = Array.from(document.querySelectorAll(navigation)).filter(a => a.href === saved.target);
      // Reopen only the panel containing the exact link the reader followed.
      const printing = targets.find(a => a.matches(help));
      if (printing) {
        for (let el = printing.parentElement; el; el = el.parentElement) {
          if (el.tagName === 'DETAILS') el.open = true;
        }
      }
      let link = targets.find(a => !a.closest('details:not([open])') && a.getClientRects().length);
      if (!link) {
        const mobile = targets.find(a => a.closest('.mobile-menu'));
        const menu = mobile?.closest('.mobile-menu');
        if (!menu?.getClientRects().length) return;
        menu.open = true;
        link = mobile;
      }
      link.focus({ preventScroll: true });
      link.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
  });
})();
