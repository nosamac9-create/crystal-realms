import { el, esc } from '../ui/dom.js';
import * as courseService from '../services/course-service.js';
import * as materialService from '../services/material-service.js';
import { buildTree, placeLines } from './curriculum-tree.js';
import { pageHeader, statusChip, emptyState, formatSize } from './portal-ui.js';
import { USE_NAME } from './material-upload.js';
import { bindPreviewButtons } from './material-preview.js';

/* Instructor: the material waiting for review (FR15.4). A file opens in the preview panel,
   where it is approved (FR15.5) or rejected with a comment for the Admin (FR15.6). */

// "CCSW 201 Data Structures · Stacks & Queues"
const placeOf = (tree, material) => placeLines(tree, material).filter(Boolean).join(' · ');

const waitingItem = (tree, material) => `<li><button type="button" class="p-item" data-preview="${material.materialId}">
  <b><bdi>${esc(material.fileName)}</bdi></b>
  <span class="note">${esc(placeOf(tree, material))} · ${USE_NAME[material.use]} · ${formatSize(material.sizeBytes)} · uploaded by ${esc(material.uploadedBy.name)}</span>
  ${material.previousComment ? '<span class="note"><b>Corrected file</b>, sent again after a rejection</span>' : ''}</button></li>`;

const reviewedItem = (material) => `<li><button type="button" class="p-item" data-preview="${material.materialId}">
  <span class="p-row spread"><b><bdi>${esc(material.fileName)}</bdi></b>${statusChip(material.status)}</span></button></li>`;

function waitingCard(tree, waiting) {
  return `<div class="pc"><h2>Waiting for review (${waiting.length})</h2>
    ${waiting.length ? `<ul class="p-list">${waiting.map((material) => waitingItem(tree, material)).join('')}</ul>` : emptyState('Nothing is waiting for review. New uploads will appear here.')}</div>`;
}

function reviewedCard(reviewed) {
  return `<div class="pc"><h2>Recently reviewed</h2>
    ${reviewed.length ? `<ul class="p-list">${reviewed.map(reviewedItem).join('')}</ul>` : emptyState('No reviews yet.')}</div>`;
}

export async function reviewPage(main, { refresh }) {
  const [curriculum, waiting, materials] = await Promise.all([courseService.getCurriculum(), materialService.listForReview(), materialService.listMaterial()]);
  const tree = buildTree(curriculum);
  const reviewed = materials.filter((material) => material.status !== 'pending' && material.reviewedBy).slice(0, 4);
  const page = el(`<div>${pageHeader('Review material', 'Open a file to read it, then approve it or reject it with a comment for the Admin. Missions are generated from approved material only.')}
    <div class="pg2">${waitingCard(tree, waiting)}${reviewedCard(reviewed)}</div></div>`);
  main.replaceChildren(page);
  bindPreviewButtons(page, { tree, materials: [...waiting, ...reviewed], role: 'instructor', onDone: refresh });
}
