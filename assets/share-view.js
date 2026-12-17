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
    const url = location.href;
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
