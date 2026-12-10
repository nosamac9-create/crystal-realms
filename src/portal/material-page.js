import { el, esc } from '../ui/dom.js';
import * as St from '../state.js';
import { portalStore, addMaterial, replaceMaterial, unreadNotices, markNoticesRead } from './portal-store.js';
import { pageHeader, statusChip, emptyState, formatSize } from './portal-ui.js';
import { uploadForm, bindUploadForm, pdfProblem, placeCell, USE_NAME, PDF_ONLY } from './material-upload.js';

/* Admin: upload course material and follow its review (FR15.2). A rejected
   file shows the Instructor's reason and can be answered with a corrected file. */

const FILTERS = [['all', 'All'], ['waiting', 'Waiting for review'], ['rejected', 'Rejected'], ['approved', 'Approved']];
const view = { filter: 'all' };

function noticesCard() {
  const notices = unreadNotices();
  if (!notices.length) return '';
  return `<div class="pc p-notices" role="status"><div class="p-row spread"><h2>New from the Instructors (${notices.length})</h2>
    <button class="pb sec" type="button" data-read>Mark as read</button></div>
    <ul>${notices.map((notice) => `<li>${esc(notice.text)}</li>`).join('')}</ul></div>`;
}

// the Instructor's reason, with the way to answer it right under it
const rejection = (record) => `<div class="p-reason"><p><b>Rejected by ${esc(record.reviewer)}:</b> ${esc(record.comment)}</p>
  <button class="pb sec" type="button" data-correct="${record.id}">Upload corrected file</button>
  <span class="p-err" role="alert" data-correct-error="${record.id}"></span></div>`;

const fileRow = (record) => `<tr><td><b>${esc(record.file)}</b><span class="note">${formatSize(record.size)} · uploaded by ${esc(record.by)}</span>
    ${record.status === 'rejected' ? rejection(record) : ''}</td>
  <td>${placeCell(record)}</td><td class="nowrap">${USE_NAME[record.use]}</td><td>${statusChip(record.status)}</td></tr>`;

function filesCard() {
  const all = portalStore().material;
  const shown = all.filter((record) => view.filter === 'all' || record.status === view.filter);
  const filters = FILTERS.map(([id, name]) => `<button type="button" class="p-filter" data-filter="${id}" aria-pressed="${view.filter === id}">${name}</button>`).join('');
  const table = `<div class="p-table"><table class="pt"><thead><tr><th>File</th><th>For</th><th>Use</th><th>Status</th></tr></thead>
    <tbody>${shown.map(fileRow).join('')}</tbody></table></div>`;
  return `<div class="pc"><h2>Files (${all.length})</h2><div class="p-row" role="group" aria-label="Show">${filters}</div>
    ${shown.length ? table : emptyState(all.length ? 'No files with this status.' : 'No material yet. Upload the first PDF on the left.')}
    <p class="note">Missions are generated from approved material only.</p></div>`;
}

// One hidden file chooser serves every "Upload corrected file" button.
function bindCorrections(page, refresh) {
  const chooser = page.querySelector('[data-chooser]');
  let materialId = null;
  page.querySelectorAll('[data-correct]').forEach((button) => {
    button.onclick = () => { materialId = button.dataset.correct; chooser.value = ''; chooser.click(); };
  });
  chooser.onchange = async () => {
    const file = chooser.files[0], problem = await pdfProblem(file);
    if (problem) { page.querySelector(`[data-correct-error="${materialId}"]`).textContent = problem; return; }
    replaceMaterial(materialId, file);
    refresh(`${file.name} was sent to the Instructors for review.`);
  };
}

export function materialPage(main, { refresh }) {
  const page = el(`<div>${pageHeader('Course material', 'Upload a PDF for a course or one of its chapters. An Instructor reviews every file before missions are generated from it.')}
    ${noticesCard()}
    <div class="pg-form"><div class="pc"><h2>Upload</h2>${uploadForm({ submitLabel: 'Upload for review' })}</div>${filesCard()}</div>
    <input type="file" hidden data-chooser ${PDF_ONLY} aria-label="Corrected PDF file"></div>`);
  main.replaceChildren(page);

  bindUploadForm(page, (values) => {
    const record = addMaterial({ ...values, by: St.account() });
    view.filter = 'all';
    refresh(`${record.file} was uploaded. It is now waiting for an Instructor's review.`);
  });
  bindCorrections(page, refresh);
  page.querySelectorAll('[data-filter]').forEach((button) => { button.onclick = () => { view.filter = button.dataset.filter; refresh(); }; });
  page.querySelector('[data-read]')?.addEventListener('click', () => { markNoticesRead(); refresh(); });
}
