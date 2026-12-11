// Tiny DOM helpers shared by every UI module.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export const ui = () => document.getElementById('ui');

let openModals = [];
export function modal(html, { cls = '', veil = '', onClose, closable = true, dir } = {}) {
  const v = el(`<div class="veil ${veil}" role="dialog" aria-modal="true"><div class="sheet panel ${cls}" ${dir ? `dir="${dir}"` : ''}>${closable ? '<button class="close" aria-label="Close">×</button>' : ''}${html}</div></div>`);
  ui().appendChild(v);
  const sheet = v.firstElementChild;
  const api = {
    el: sheet, veil: v,
    close() { v.remove(); openModals = openModals.filter((m) => m !== api); onClose?.(); },
    set(h) { sheet.innerHTML = (closable ? '<button class="close" aria-label="Close">×</button>' : '') + h; bindClose(); },
  };
  const bindClose = () => sheet.querySelector('.close')?.addEventListener('click', () => api.close());
  bindClose();
  if (closable) v.addEventListener('pointerdown', (e) => { if (e.target === v) api.close(); });
  openModals.push(api);
  setTimeout(() => sheet.querySelector('[autofocus], button.btn, input')?.focus(), 30);
  return api;
}
export const anyModal = () => openModals.length > 0;
export function closeAll() { [...openModals].forEach((m) => m.close()); }
addEventListener('keydown', (e) => { if (e.key === 'Escape' && openModals.length) openModals[openModals.length - 1].close(); });

export function toast(msg, { icon = 'spark', ms = 3600, color } = {}) {
  let wrap = document.querySelector('.toast-wrap');
  if (!wrap) { wrap = el('<div class="toast-wrap" aria-live="polite"></div>'); document.body.appendChild(wrap); }
  // dir="auto" lays an Arabic message out right to left
  const t = el(`<div class="toast"><span class="ico">${icons[icon] ? icons[icon](color) : ''}</span><span dir="auto">${msg}</span></div>`);
  wrap.appendChild(t);
  setTimeout(() => { t.style.transition = 'opacity .4s, transform .4s'; t.style.opacity = '0'; t.style.transform = 'translateY(-10px)'; setTimeout(() => t.remove(), 450); }, ms);
}

export const mbar = (m, dim = false, locked = false) => locked
  ? `<div class="mbar"><div class="tr"></div><span class="pc muted">Locked</span></div>`
  : `<div class="mbar ${dim ? 'dim' : ''}"><div class="tr"><div class="fi" style="width:${m}%"></div></div><span class="pc">${m}%</span></div>`;

// Engraved line icons: thin strokes in the current text colour (gold/ivory), no cartoon fills.
const S = (inner, vb = '0 0 32 32') => `<svg viewBox="${vb}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${inner}</svg>`;
export const icons = {
  map: () => S('<path d="M4 8 11 5l10 3 7-3v19l-7 3-10-3-7 3Z"/><path d="M11 5v19M21 8v19"/>'),
  quest: () => S('<path d="M8 4h13l4 4v20H8Z"/><path d="M12 12h9M12 17h9M12 22h5"/><path d="M21 4v4h4"/>'),
  crystal: (c) => S(`<path d="M16 3 23 12 16 29 9 12Z" ${c ? `fill="${c}" fill-opacity=".35"` : ''}/><path d="M9 12h14M16 3l-3 9 3 17 3-17Z"/>`),
  book: () => S('<path d="M5 7c4-2 8-2 11 1 3-3 7-3 11-1v19c-4-2-8-2-11 1-3-3-7-3-11-1Z"/><path d="M16 8v19"/>'),
  calendar: () => S('<rect x="5" y="7" width="22" height="20" rx="2"/><path d="M5 13h22M11 4v6M21 4v6"/><path d="M11 19h2M15 19h2M19 19h2M11 23h2M15 23h2"/>'),
  person: () => S('<circle cx="16" cy="11" r="5"/><path d="M6 27c1-6 5-9 10-9s9 3 10 9"/>'),
  friends: () => S('<circle cx="12" cy="11" r="4"/><circle cx="22" cy="12" r="3"/><path d="M4 26c1-5 4-8 8-8s7 3 8 8"/><path d="M20 18.5c3.5 0 6 2.2 7 6.5"/>'),
  trophy: () => S('<path d="M10 5h12v6a6 6 0 0 1-12 0Z"/><path d="M10 7H6a4 4 0 0 0 4.5 5M22 7h4a4 4 0 0 1-4.5 5M16 17v5M12 27h8M13 22h6v5"/>'),
  house: () => S('<path d="M4 15 16 5l12 10"/><path d="M7 13v14h18V13"/><path d="M13 27v-7h6v7"/>'),
  gear: () => S('<circle cx="16" cy="16" r="4.5"/><path d="M16 4v4M16 24v4M4 16h4M24 16h4M7.5 7.5l2.8 2.8M21.7 21.7l2.8 2.8M7.5 24.5l2.8-2.8M21.7 10.3l2.8-2.8"/>'),
  spark: (c) => S(`<path d="M16 4l2.6 8.4L27 16l-8.4 2.6L16 27l-2.6-8.4L5 16l8.4-3.6Z" ${c ? `fill="${c}" fill-opacity=".3"` : ''}/>`),
  owl: () => S('<path d="M5 11 16 6l11 5-11 5Z"/><path d="M9 13v6c2 2 4.5 3 7 3s5-1 7-3v-6"/><path d="M27 11v7"/><circle cx="27" cy="19.5" r="1.2"/>'),
  firefly: () => S('<circle cx="16" cy="16" r="3.2"/><circle cx="16" cy="16" r="7.5" stroke-opacity=".45"/><path d="M16 3v3M16 26v3M3 16h3M26 16h3M7 7l2 2M23 23l2 2M7 25l2-2M23 9l2-2" stroke-opacity=".6"/>'),
  lock: () => S('<rect x="7" y="14" width="18" height="13" rx="2"/><path d="M11 14v-4a5 5 0 0 1 10 0v4M16 19v3"/>'),
  check: (c = '#8fbf7a') => S(`<circle cx="16" cy="16" r="12" stroke="${c}"/><path d="M10.5 16.5l3.8 3.8 7.5-8.5" stroke="${c}" stroke-width="2.2"/>`),
  x: (c = '#d9774a') => S(`<circle cx="16" cy="16" r="12" stroke="${c}"/><path d="M11.5 11.5l9 9M20.5 11.5l-9 9" stroke="${c}" stroke-width="2.2"/>`),
  flag: () => S('<path d="M8 28V5"/><path d="M8 6h15l-3 5 3 5H8"/>'),
  sword: () => S('<path d="M22 4h6v6L14 24l-6-6Z"/><path d="M6 20l6 6M4 28l4-4M9 17l6 6"/>'),
  door: () => S('<path d="M8 28V9a8 5 0 0 1 16 0v19Z"/><circle cx="20" cy="18" r="1.2"/><path d="M5 28h22"/>'),
  upload: () => S('<path d="M16 22V6m0 0-6 6m6-6 6 6M6 22v5h20v-5"/>'),
  mic: () => S('<rect x="12" y="4" width="8" height="15" rx="4"/><path d="M7 15a9 9 0 0 0 18 0M16 24v4"/>'),
  globe: () => S('<circle cx="16" cy="16" r="12"/><path d="M4 16h24M16 4c4 4 4 20 0 24M16 4c-4 4-4 20 0 24"/>'),
  door2: () => S('<rect x="8" y="4" width="16" height="24" rx="1.5"/><path d="M5 28h22M20 16h.01"/>'),
  play: () => S('<circle cx="16" cy="16" r="12"/><path d="M13 10.5l8.5 5.5-8.5 5.5Z"/>'),
};
