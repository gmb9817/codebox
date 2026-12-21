const paths = {
  plus: '<path d="M5 12h14M12 5v14"/>',
  success: '<circle cx="12" cy="12" r="10"/><path d="m7.5 12 3 3 6-6"/>',
  failed: '<circle cx="12" cy="12" r="10"/><path d="M12 7v6m0 4v.1"/>',
  waiting: '<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/>',
  gear: '<circle cx="12" cy="12" r="3.3"/><path d="M10 2h4l.7 2.6 2.3 1.3 2.6-.7 2 3.6-1.9 1.9v2.6l1.9 1.9-2 3.6-2.6-.7-2.3 1.3L14 22h-4l-.7-2.6L7 18.1l-2.6.7-2-3.6 1.9-1.9v-2.6L2.4 8.8l2-3.6 2.6.7 2.3-1.3z"/>',
  code: '<path d="m6 7-5 5 5 5m12-10 5 5-5 5M14 4l-4 16"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M10 4v16m7-11-3 3 3 3"/>',
  share: '<path d="m9 10 7-4m-7 8 7 4"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/>',
  play: '<path d="M6 4.4a1 1 0 0 1 1.5-.9l12 7.6a1 1 0 0 1 0 1.8l-12 7.6a1 1 0 0 1-1.5-.9Z" fill="currentColor"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
  options: '<path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
  terminal: '<path d="m4 6 6 6-6 6m9 0h7"/>',
  input: '<path d="M4 12h11m-5-5 5 5-5 5M15 4h5v16h-5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  reset: '<path d="M3.5 10a8.5 8.5 0 1 1 1 7M3 4v6h6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  copy: '<path d="M15 6V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h2"/><rect x="9" y="9" width="12" height="12" rx="2"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  shrink: '<path d="M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5"/>',
  trash: '<path d="M3 6h18m-6 0V3H9v3m-4 0 1 15h12l1-15m-9 4v7m4-7v7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
}
export function icon(node, name, title) {
  node.querySelector('svg')?.remove()
  node.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>')
  if (title) node.setAttribute('aria-label', title)
  if (node.ariaLabel) node.title = node.ariaLabel
}
document.querySelectorAll('[data-icon]').forEach(node => icon(node, node.dataset.icon))
