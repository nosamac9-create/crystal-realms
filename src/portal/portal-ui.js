import { el, icons, esc } from '../ui/dom.js';

/* Small pieces every staff page uses: the page header, status chips, form
   fields with their error lines, a busy button and a confirm dialog. */

// a button shows its waiting label for this long, as it will when a server answers
const WAITING_LABEL_MS = 450;

export const icon = (name, size = 18) => icons[name]().replace('<svg', `<svg width="${size}" height="${size}"`);

export const pageHeader = (title, lead) => `<header class="p-top"><h1>${title}</h1><p>${lead}</p></header>`;

const STATUS = { approved: ['ok', 'Approved'], pending: ['info', 'Waiting for review'], rejected: ['bad', 'Rejected'] };
export const statusChip = (status) => `<span class="st ${STATUS[status][0]}">${STATUS[status][1]}</span>`;

export const emptyState = (text) => `<p class="p-empty">${text}</p>`;

// A file name inside a message keeps its own reading direction (an Arabic name in English text, for example).
export const isolated = (fileName) => `\u2068${fileName}\u2069`;

export const formatSize = (bytes) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);

const optionsHtml = (options, value) => options
  .map(([optionValue, text]) => `<option value="${esc(optionValue)}" ${optionValue === value ? 'selected' : ''}>${esc(text)}</option>`).join('');

/**
 * A label, its control, an optional hint and an empty error line.
 * Give `options` ([value, text] pairs) for a select, or type 'textarea' for a text area.
 */
export function formField({ id, name, label, type = 'text', value = '', options, hint = '', placeholder = '', attrs = '' }) {
  const common = `id="${id}" name="${name}" class="pi" aria-describedby="${id}-err${hint ? ` ${id}-hint` : ''}" ${attrs}`;
  let control = `<input ${common} type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}">`;
  if (options) control = `<select ${common}>${optionsHtml(options, value)}</select>`;
  if (type === 'textarea') control = `<textarea ${common} placeholder="${esc(placeholder)}">${esc(value)}</textarea>`;
  return `<div class="pf"><label for="${id}">${label}</label>${control}
    ${hint ? `<span class="p-hint" id="${id}-hint">${hint}</span>` : ''}<span class="p-err" id="${id}-err" role="alert"></span></div>`;
}
export function setOptions(select, options) { select.innerHTML = optionsHtml(options, ''); }

export const readForm = (form) => Object.fromEntries(new FormData(form));

/** Write each problem under its field and move to the first one. Pass {} to clear them. */
export function showErrors(form, errs) {
  for (const control of form.querySelectorAll('[name]')) {
    const problem = errs[control.name] || '';
    control.setAttribute('aria-invalid', problem ? 'true' : 'false');
    document.getElementById(`${control.id}-err`).textContent = problem;
  }
  const firstProblem = form.querySelector('[aria-invalid=true]');
  if (!firstProblem) return;
  // an earlier "saved" message would be wrong next to an error
  document.querySelector('.portal .p-flash').textContent = '';
  firstProblem.focus();
}

/** Disable the button and show its waiting label until the work (which may wait for a service) is done. */
export function whileBusy(button, work) {
  const label = button.textContent;
  button.disabled = true;
  button.textContent = button.dataset.wait || 'Saving…';
  setTimeout(async () => {
    await work();
    button.disabled = false;
    button.textContent = label;
  }, WAITING_LABEL_MS);
}

/** Ask before something is deleted. Resolves to true when the person confirms. */
export function confirmDialog({ title, text, confirmLabel }) {
  const dialog = el(`<dialog class="p-dialog"><form method="dialog"><h2>${esc(title)}</h2><p>${esc(text)}</p>
    <div class="p-row end"><button class="pb sec" value="cancel">Cancel</button><button class="pb bad" value="confirm">${esc(confirmLabel)}</button></div></form></dialog>`);
  document.querySelector('.portal').appendChild(dialog);
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => { dialog.remove(); resolve(dialog.returnValue === 'confirm'); });
  });
}
