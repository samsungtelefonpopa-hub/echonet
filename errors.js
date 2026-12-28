function showError(text) {
  const p = document.createElement('pre');
  p.style.cssText = 'color:red;background:white;padding:40px 12px;white-space:pre-wrap';
  p.textContent = text;
  document.body.prepend(p);
}
addEventListener('error', e => showError(e.message + '\n' + e.filename + ':' + e.lineno), true);
addEventListener('unhandledrejection', e => showError(String(e.reason?.stack ?? e.reason)));
