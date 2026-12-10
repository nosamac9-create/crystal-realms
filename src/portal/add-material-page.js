import { el, esc } from '../ui/dom.js';
import * as St from '../state.js';
import { portalStore, addMaterial } from './portal-store.js';
import { pageHeader, statusChip, emptyState } from './portal-ui.js';
import { uploadForm, bindUploadForm, placeCell, USE_NAME } from './material-upload.js';

/* Instructor: add their own material (FR15.7). It needs no review, so it is saved as approved. */

function ownFilesCard() {
  const own = portalStore().material.filter((record) => record.byEmail === St.account().email);
  const rows = own.map((record) => `<tr><td><b>${esc(record.file)}</b></td><td>${placeCell(record)}</td><td class="nowrap">${USE_NAME[record.use]}</td><td>${statusChip(record.status)}</td></tr>`).join('');
  return `<div class="pc"><h2>Added by you (${own.length})</h2>
    ${rows ? `<div class="p-table"><table class="pt"><thead><tr><th>File</th><th>For</th><th>Use</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div>`
    : emptyState('You have not added any material yet.')}</div>`;
}

export function addMaterialPage(main, { refresh }) {
  const page = el(`<div>${pageHeader('Add material', 'Material you add yourself needs no review. It is saved as approved and used for the course straight away.')}
    <div class="pg-form"><div class="pc"><h2>Upload</h2>${uploadForm({ submitLabel: 'Add as approved' })}</div>${ownFilesCard()}</div></div>`);
  main.replaceChildren(page);
  bindUploadForm(page, (values) => {
    const record = addMaterial({ ...values, by: St.account(), approved: true });
    refresh(`${record.file} was added and saved as approved.`);
  });
}
