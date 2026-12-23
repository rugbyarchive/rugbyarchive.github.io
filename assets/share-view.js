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
  const input = document.createElement('input');
  input.type = 'text';
  input.readOnly = true;
  input.setAttribute('aria-label', 'Link to this view');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'ghostbtn';
  close.textContent = 'Close link';
  close.onclick = () => {
    fallback.hidden = true;
    button.focus();
  };
  fallback.append(input, close);
  anchor.after(button, status, fallback);
  button.onclick = async () => {
    fallback.hidden = true;
    status.textContent = '';
    const url = typeof window.RUGBY_RANKING_URL === 'function' ? window.RUGBY_RANKING_URL() : location.href;
    try {
      if (!navigator.clipboard?.writeText)
        throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(url);
      status.textContent = 'Link copied.';
    } catch (_) {
      input.value = url;
      fallback.hidden = false;
      status.textContent = 'Select and copy this link.';
      input.focus();
      input.select();
    }
  };
})();

// A history traversal can rebuild the whole tool and lose keyboard focus.
// The archive has its own return handling for charts and match reports.
(function () {
  'use strict';
  if (!document.querySelector('#opp-find, #step-unit, #f-target')) return;
  const navigation = '.mainnav a[href], .mobile-nav a[href]';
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
