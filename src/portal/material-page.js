import { el, esc } from '../ui/dom.js';
import * as courseService from '../services/course-service.js';
import * as materialService from '../services/material-service.js';
import { buildTree } from './curriculum-tree.js';
import { pageHeader, statusChip, emptyState, formatSize, isolated } from './portal-ui.js';
import { uploadForm, bindUploadForm, placeCell, USE_NAME, PDF_ONLY } from './material-upload.js';
import { bindPreviewButtons } from './material-preview.js';
import { deleteButton, bindDeleteButtons } from './material-delete.js';

/* Admin: upload course material and follow its review (FR15.2). A file name opens the file in the
   preview panel. A rejected file shows the Instructor's reason and can be answered with a corrected file.
   The Admin can delete any file. */

const FILTERS = [['all', 'All'], ['pending', 'Waiting for review'], ['rejected', 'Rejected'], ['approved', 'Approved']];
const view = { filter: 'all' };

function noticesCard(notices) {
  if (!notices.length) return '';
  return `<div class="pc p-notices" role="status"><div class="p-row spread"><h2>New from the Instructors (${notices.length})</h2>
    <button class="pb sec" type="button" data-read>Mark as read</button></div>
    <ul>${notices.map((notice) => `<li>${esc(notice.text)}</li>`).join('')}</ul></div>`;
}

// the Instructor's reason, with the way to answer it right under it
const rejection = (material) => `<div class="p-reason"><p><b>Rejected by ${esc(material.reviewedBy.name)}:</b> ${esc(material.comment)}</p>
  <button class="pb sec" type="button" data-correct="${material.materialId}">Upload corrected file</button>
  <span class="p-err" role="alert" data-correct-error="${material.materialId}"></span></div>`;

const fileRow = (tree, material) => `<tr><td><button type="button" class="p-open" data-preview="${material.materialId}"><bdi>${esc(material.fileName)}</bdi></button><span class="note">${formatSize(material.sizeBytes)} · uploaded by ${esc(material.uploadedBy.name)}</span>
    ${material.status === 'rejected' ? rejection(material) : ''}</td>
  <td>${placeCell(tree, material)}</td><td class="nowrap">${USE_NAME[material.use]}</td><td>${statusChip(material.status)}</td><td>${deleteButton(material)}</td></tr>`;

function filesCard(tree, materials) {
  const shown = materials.filter((material) => view.filter === 'all' || material.status === view.filter);
  const filters = FILTERS.map(([id, name]) => `<button type="button" class="p-filter" data-filter="${id}" aria-pressed="${view.filter === id}">${name}</button>`).join('');
  const table = `<div class="p-table"><table class="pt"><thead><tr><th>File</th><th>For</th><th>Use</th><th>Status</th><th><span class="sr-only">Delete</span></th></tr></thead>
    <tbody>${shown.map((material) => fileRow(tree, material)).join('')}</tbody></table></div>`;
  return `<div class="pc"><h2>Files (${materials.length})</h2><div class="p-row" role="group" aria-label="Show">${filters}</div>
    ${shown.length ? table : emptyState(materials.length ? 'No files with this status.' : 'No material yet. Upload the first PDF on the left.')}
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
    const file = chooser.files[0];
    const answer = await materialService.uploadCorrectedFile(materialId, file);
    if (answer.errors) { page.querySelector(`[data-correct-error="${materialId}"]`).textContent = answer.errors.file; return; }
    refresh(`${isolated(file.name)} was sent to the Instructors for review.`);
  };
}

export async function materialPage(main, { user, refresh }) {
  const [curriculum, materials, notices] = await Promise.all([courseService.getCurriculum(), materialService.listMaterial(), materialService.listUnreadNotices()]);
  const tree = buildTree(curriculum);
  const page = el(`<div>${pageHeader('Course material', 'Upload a PDF for a course or one of its chapters. An Instructor reviews every file before missions are generated from it.')}
    ${noticesCard(notices)}
    <div class="pg-form"><div class="pc"><h2>Upload</h2>${uploadForm(tree, { submitLabel: 'Upload for review' })}</div>${filesCard(tree, materials)}</div>
    <input type="file" hidden data-chooser ${PDF_ONLY} aria-label="Corrected PDF file"></div>`);
  main.replaceChildren(page);

  bindUploadForm(page, tree, materialService.uploadMaterial, (material) => {
    view.filter = 'all';
    return refresh(`${isolated(material.fileName)} was uploaded. It is now waiting for an Instructor's review.`);
  });
  bindCorrections(page, refresh);
  bindPreviewButtons(page, { tree, materials, user, onDone: refresh });
  bindDeleteButtons(page, { materials, onDone: refresh });
  page.querySelectorAll('[data-filter]').forEach((button) => { button.onclick = () => { view.filter = button.dataset.filter; refresh(); }; });
  page.querySelector('[data-read]')?.addEventListener('click', async () => { await materialService.markNoticesRead(); refresh(); });
}
