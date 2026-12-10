import { esc } from '../ui/dom.js';
import * as courseService from '../services/course-service.js';
import { formField, showErrors, readForm, emptyState, icon } from './portal-ui.js';

/* Admin: a chapter's concept map and item bank (FR15.3), shown under the
   chapter on the Curriculum page. Arrows run from a concept to the ones that need it. */

const MAP_WIDTH = 760, ROW_HEIGHT = 70, BOX_WIDTH = 144, BOX_HEIGHT = 40;

// A concept sits one column to the right of its deepest prerequisite.
function findColumns(concepts) {
  const columnOf = {};
  const find = (concept) => (columnOf[concept.conceptId] ??= 1 + Math.max(-1, ...concepts.filter((other) => concept.prerequisites.includes(other.conceptId)).map(find)));
  concepts.forEach(find);
  return columnOf;
}

// where each concept's box is drawn, and how tall the drawing must be
function layout(concepts) {
  const columnOf = findColumns(concepts), columns = [];
  concepts.forEach((concept) => (columns[columnOf[concept.conceptId]] ??= []).push(concept));
  const height = Math.max(140, Math.max(...columns.map((list) => list.length)) * ROW_HEIGHT + 30);
  const gap = columns.length > 1 ? (MAP_WIDTH - 180) / (columns.length - 1) : 0;
  const position = {};
  columns.forEach((list, columnIndex) => list.forEach((concept, rowIndex) => {
    position[concept.conceptId] = {
      x: columns.length > 1 ? 90 + columnIndex * gap : MAP_WIDTH / 2,
      y: (height - list.length * ROW_HEIGHT) / 2 + ROW_HEIGHT / 2 + rowIndex * ROW_HEIGHT,
    };
  }));
  return { position, height };
}

function arrow(from, to) {
  const startX = from.x + BOX_WIDTH / 2, endX = to.x - BOX_WIDTH / 2 - 4;
  return `<path d="M${startX} ${from.y} C ${startX + 48} ${from.y}, ${endX - 44} ${to.y}, ${endX} ${to.y}" fill="none" stroke="#6b5a44" stroke-width="2" marker-end="url(#map-arrow)"/>`;
}
const box = (concept, { x, y }) => `<g><rect x="${x - BOX_WIDTH / 2}" y="${y - BOX_HEIGHT / 2}" width="${BOX_WIDTH}" height="${BOX_HEIGHT}" rx="12" fill="#fff6e4" stroke="#2f5b4f" stroke-width="2"/>
  <text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="#2a2016">${esc(concept.name)}</text></g>`;

function mapSvg(concepts) {
  const { position, height } = layout(concepts);
  const arrows = concepts.flatMap((concept) => concept.prerequisites.filter((id) => position[id]).map((id) => arrow(position[id], position[concept.conceptId])));
  return `<svg viewBox="0 0 ${MAP_WIDTH} ${height}" width="100%" role="img" aria-label="Concept map">
    <defs><marker id="map-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10z" fill="#6b5a44"/></marker></defs>
    ${arrows.join('')}${concepts.map((concept) => box(concept, position[concept.conceptId])).join('')}</svg>`;
}

const hasApprovedMaterial = (chapter, materials) => materials
  .some((file) => file.courseId === chapter.courseId && file.chapterId === chapter.chapterId && file.status === 'approved');

function confirmState(chapter, materials) {
  if (chapter.conceptMapConfirmed) return '<span class="st ok">Concept map confirmed</span>';
  if (hasApprovedMaterial(chapter, materials)) return '<button class="pb ok" type="button" data-confirm-map>Confirm concept map</button>';
  return '<span class="st warn">Waiting for approved material</span>';
}

function linkForm(concepts) {
  const options = concepts.map((concept) => [concept.conceptId, concept.name]);
  return `<form class="p-form p-add" data-form="link" novalidate><h3>Add a prerequisite</h3>
    <div class="p-fields">${formField({ id: 'link-first', name: 'prerequisiteId', label: 'Learn this first', options })}
      ${formField({ id: 'link-next', name: 'conceptId', label: 'Before this', options, value: options[1][0] })}</div>
    <div class="p-row"><button class="pb sec" type="submit">Link the two</button></div></form>`;
}

function bankHtml(concepts) {
  const count = concepts.length;
  const metric = (value, text) => `<div class="metric"><b>${value}</b><span>${text}</span></div>`;
  return `<div class="pg4">${metric(count * 36, 'Items in the bank')}${metric(count * 41, 'Generated')}${metric(count * 5, 'Failed checks, regenerated')}${metric('94%', 'Team sample rated correct (target 90%)')}</div>
    <div class="p-table"><table class="pt"><thead><tr><th>Concept</th><th>Mission types</th><th>Difficulty levels</th><th>Checks</th></tr></thead><tbody>
      ${concepts.map((concept, index) => `<tr><td>${esc(concept.name)}</td><td>6</td><td>3</td><td>${index % 4 === 3 ? '<span class="st warn">Bank running low: variants queued</span>' : '<span class="st ok">Source-checked · code verified</span>'}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="note">Each item stores its source passage. A second model compares items with the source, code answers are run, and failures are discarded and generated again.</p>`;
}

/** The two cards shown under a chapter: its concept map and its item bank. */
export function conceptMapCards(chapter, materials) {
  const concepts = chapter.children;
  if (!concepts.length) return `<div class="pc"><h3>Concept map</h3>${emptyState('Add concepts to this chapter to see its concept map.')}</div>`;
  return `<div class="pc"><div class="p-row spread"><h3>Concept map</h3>${confirmState(chapter, materials)}</div>
      <p class="note">${icon('spark', 16)} Concepts and prerequisites are suggested by the Mission Generation Agent from the approved material. Check them before confirming.</p>
      ${mapSvg(concepts)}${concepts.length > 1 ? linkForm(concepts) : ''}</div>
    <div class="pc"><h3>Item bank</h3><div data-bank>${chapter.conceptMapConfirmed ? bankHtml(concepts) : emptyState('The item bank is generated after the concept map is confirmed.')}</div></div>`;
}

const STEPS = ['Retrieving passages from the approved material', 'Drafting items, answer keys and wrong options', 'Checking each item against its source passage', 'Running code answers', 'Discarding and regenerating failed items'];

// Plays the mock generation steps, then shows the finished bank.
function generateBank(host, concepts) {
  host.innerHTML = '<p><b>Generating items…</b></p><div class="pbar"><i style="width:0%"></i></div><p class="note" data-step></p>';
  let percent = 0;
  const timer = setInterval(() => {
    percent += 10;
    if (!host.isConnected) return clearInterval(timer);
    host.querySelector('i').style.width = `${percent}%`;
    host.querySelector('[data-step]').textContent = STEPS[Math.min(STEPS.length - 1, Math.floor(percent / 21))];
    if (percent >= 100) { clearInterval(timer); host.innerHTML = bankHtml(concepts); }
  }, 260);
}

export function bindConceptMap(page, chapter, refresh) {
  page.querySelector('[data-confirm-map]')?.addEventListener('click', async () => {
    await courseService.confirmConceptMap(chapter.courseId, chapter.chapterId);
    await refresh('Concept map confirmed. The item bank is being generated.');
    generateBank(document.querySelector('.portal [data-bank]'), chapter.children);
  });
  page.querySelector('[data-form=link]')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const { conceptId, prerequisiteId } = readForm(event.target);
    const answer = await courseService.addPrerequisite(conceptId, prerequisiteId);
    if (answer.errors) return showErrors(event.target, answer.errors);
    refresh('Prerequisite added.');
  });
}
