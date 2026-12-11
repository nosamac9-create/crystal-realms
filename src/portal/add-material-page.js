import { el, esc } from '../ui/dom.js';
import * as courseService from '../services/course-service.js';
import * as materialService from '../services/material-service.js';
import { buildTree } from './curriculum-tree.js';
import { pageHeader, statusChip, emptyState, isolated } from './portal-ui.js';
import { uploadForm, bindUploadForm, placeCell, USE_NAME } from './material-upload.js';
import { bindPreviewButtons } from './material-preview.js';
import { deleteButton, bindDeleteButtons } from './material-delete.js';

/* Instructor: add their own material (FR15.7). It needs no review, so it is saved as approved.
   The Instructor can delete the files they added. */

function ownFilesCard(tree, own) {
  const rows = own.map((material) => `<tr><td><button type="button" class="p-open" data-preview="${material.materialId}"><bdi>${esc(material.fileName)}</bdi></button></td><td>${placeCell(tree, material)}</td>
    <td class="nowrap">${USE_NAME[material.use]}</td><td>${statusChip(material.status)}</td><td>${deleteButton(material)}</td></tr>`).join('');
  return `<div class="pc"><h2>Added by you (${own.length})</h2>
    ${rows ? `<div class="p-table"><table class="pt"><thead><tr><th>File</th><th>For</th><th>Use</th><th>Status</th><th><span class="sr-only">Delete</span></th></tr></thead><tbody>${rows}</tbody></table></div>`
    : emptyState('You have not added any material yet.')}</div>`;
}

export async function addMaterialPage(main, { user, refresh }) {
  const [curriculum, materials] = await Promise.all([courseService.getCurriculum(), materialService.listMaterial()]);
  const tree = buildTree(curriculum);
  const own = materials.filter((material) => material.uploadedBy.userId === user.userId);
  const page = el(`<div>${pageHeader('Add material', 'Material you add yourself needs no review. It is saved as approved and used for the course straight away.')}
    <div class="pg-form"><div class="pc"><h2>Upload</h2>${uploadForm(tree, { submitLabel: 'Add as approved' })}</div>${ownFilesCard(tree, own)}</div></div>`);
  main.replaceChildren(page);
  bindUploadForm(page, tree, materialService.addMaterial, (material) => refresh(`${isolated(material.fileName)} was added and saved as approved.`));
  bindPreviewButtons(page, { tree, materials: own, user, onDone: refresh });
  bindDeleteButtons(page, { materials: own, onDone: refresh });
}
