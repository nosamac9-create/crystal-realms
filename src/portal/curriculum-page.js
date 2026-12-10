import { el, esc } from '../ui/dom.js';
import * as courseService from '../services/course-service.js';
import * as materialService from '../services/material-service.js';
import { KIND_NAME, childKind, buildTree, findNode, parentOf, pathTo, countInside } from './curriculum-tree.js';
import { pageHeader, formField, showErrors, readForm, whileBusy, confirmDialog, emptyState } from './portal-ui.js';
import { conceptMapCards, bindConceptMap } from './concept-map.js';

/* Admin: the curriculum (FR15.1). Majors hold courses, courses hold chapters
   and chapters hold concepts. Every level can be added, renamed and deleted. */

const PLURAL = { major: 'Majors', course: 'Courses', chapter: 'Chapters', concept: 'Concepts' };
// which node is shown on the right, and which branches of the tree are open
const view = { selected: 'ds201', open: new Set(['se', 'ds201']) };

// the courseService call for each kind, with the ids that kind needs
const ADD = {
  major: (parent, values) => courseService.addMajor(values),
  course: (parent, values) => courseService.addCourse(parent.majorId, values),
  chapter: (parent, values) => courseService.addChapter(parent.courseId, values),
  concept: (parent, values) => courseService.addConcept(parent.courseId, parent.chapterId, values),
};
const EDIT = {
  major: (node, values) => courseService.editMajor(node.majorId, values),
  course: (node, values) => courseService.editCourse(node.courseId, values),
  chapter: (node, values) => courseService.editChapter(node.courseId, node.chapterId, values),
  concept: (node, values) => courseService.editConcept(node.conceptId, values),
};
const DELETE = {
  major: (node) => courseService.deleteMajor(node.majorId),
  course: (node) => courseService.deleteCourse(node.courseId),
  chapter: (node) => courseService.deleteChapter(node.courseId, node.chapterId),
  concept: (node) => courseService.deleteConcept(node.conceptId),
};

const fullName = (node) => (node.code ? `${node.code} ${node.name}` : node.name);

function treeList(nodes) {
  return `<ul>${nodes.map((node) => {
    const open = view.open.has(node.id);
    const toggle = node.children
      ? `<button type="button" class="tree-toggle" data-toggle="${esc(node.id)}" aria-expanded="${open}" aria-label="${open ? 'Close' : 'Open'} ${esc(node.name)}"></button>`
      : '<span class="tree-toggle"></span>';
    return `<li><div class="tree-row ${node.id === view.selected ? 'sel' : ''}">${toggle}
      <button type="button" class="tree-name" data-select="${esc(node.id)}"><small>${KIND_NAME[node.kind]}</small>${esc(fullName(node))}</button></div>
      ${open && node.children?.length ? treeList(node.children) : ''}</li>`;
  }).join('')}</ul>`;
}

const treeCard = (tree) => `<nav class="pc tree" aria-label="Curriculum tree">
  <div class="tree-row ${view.selected ? '' : 'sel'}"><span class="tree-toggle"></span><button type="button" class="tree-name" data-select="">All majors</button></div>
  ${treeList(tree.children)}</nav>`;

// Courses and chapters have a title, majors and concepts a name. The field id stays "-name" for all.
function nameFields(kind, prefix, node = {}) {
  const code = kind === 'course' ? formField({ id: `${prefix}-code`, name: 'code', label: 'Course code', value: node.code, placeholder: 'CCSW 201' }) : '';
  const fieldName = kind === 'course' || kind === 'chapter' ? 'title' : 'name';
  return code + formField({ id: `${prefix}-name`, name: fieldName, label: `${KIND_NAME[kind]} name`, value: node.name });
}

function heading(tree, node) {
  if (node.kind === 'root') return '<div class="p-crumbs"><h2>All majors</h2></div>';
  const path = pathTo(tree, node.id).map((step) => esc(step.name)).join(' › ');
  return `<div class="p-crumbs">${path ? `<p class="note">${path}</p>` : ''}<h2>${esc(fullName(node))} <span class="st gray">${KIND_NAME[node.kind]}</span></h2></div>`;
}

const editCard = (node) => `<form class="pc p-form" data-form="edit" novalidate><h3>Edit this ${node.kind}</h3>
  <div class="p-fields">${nameFields(node.kind, 'edit', node)}</div>
  <div class="p-row"><button class="pb" type="submit" data-wait="Saving…">Save changes</button>
    <button class="pb bad" type="button" data-delete>Delete ${node.kind}</button></div></form>`;

// the list of what a node holds, and the form that adds one more
function childrenCard(node) {
  const kind = childKind(node.kind);
  const rows = node.children.map((child) => `<li><button type="button" class="p-item" data-select="${esc(child.id)}">
    <b>${esc(fullName(child))}</b>${child.children ? `<span class="note">${child.children.length} ${PLURAL[childKind(child.kind)].toLowerCase()}</span>` : ''}</button></li>`).join('');
  return `<div class="pc"><h3>${PLURAL[kind]} (${node.children.length})</h3>
    ${rows ? `<ul class="p-list">${rows}</ul>` : emptyState(`No ${PLURAL[kind].toLowerCase()} here yet. Add the first one below.`)}
    <form class="p-form p-add" data-form="add" novalidate><h3>Add a ${kind}</h3>
      <div class="p-fields">${nameFields(kind, 'add')}</div>
      <div class="p-row"><button class="pb sec" type="submit" data-wait="Adding…">Add ${kind}</button></div></form></div>`;
}

function prerequisitesCard(tree, concept) {
  const names = parentOf(tree, concept.id).children.filter((other) => concept.prerequisites.includes(other.id)).map((other) => esc(other.name));
  return `<div class="pc"><h3>Needs first</h3>
    ${names.length ? `<p>${names.join(' · ')}</p>` : emptyState('This concept has no prerequisites.')}
    <p class="note">Prerequisite links are set on the chapter's concept map.</p></div>`;
}

function detail(tree, node, materials) {
  if (node.kind === 'root') return childrenCard(node);
  if (node.kind === 'concept') return editCard(node) + prerequisitesCard(tree, node);
  return editCard(node) + childrenCard(node) + (node.kind === 'chapter' ? conceptMapCards(node, materials) : '');
}

function select(id) {
  view.selected = id || null;
  if (id) view.open.add(id);
}

// how many material files sit in a major, course or chapter
function materialInside(node, materials) {
  if (node.kind === 'concept') return 0;
  const courseIds = node.kind === 'major' ? node.children.map((course) => course.courseId) : [node.courseId];
  return materials.filter((file) => courseIds.includes(file.courseId) && (node.kind !== 'chapter' || file.chapterId === node.chapterId)).length;
}

async function askDelete({ tree, node, materials }, refresh) {
  const inside = countInside(node), files = materialInside(node, materials);
  const extra = inside || files ? ` It holds ${inside} item${inside === 1 ? '' : 's'} and ${files} material file${files === 1 ? '' : 's'}, which are deleted too.` : '';
  const agreed = await confirmDialog({ title: `Delete ${fullName(node)}?`, text: `This ${node.kind} is removed from the curriculum.${extra} This cannot be undone.`, confirmLabel: `Delete ${node.kind}` });
  if (!agreed) return;
  select(parentOf(tree, node.id).id);
  await DELETE[node.kind](node);
  await refresh(`${KIND_NAME[node.kind]} “${node.name}” deleted.`);
}

async function saveEdit(form, { node }, refresh) {
  const answer = await EDIT[node.kind](node, readForm(form));
  if (answer.errors) return showErrors(form, answer.errors);
  await refresh(`${KIND_NAME[node.kind]} saved.`);
}

async function saveNew(form, { node: parent }, refresh) {
  const kind = childKind(parent.kind);
  const answer = await ADD[kind](parent, readForm(form));
  if (answer.errors) return showErrors(form, answer.errors);
  if (parent.id) view.open.add(parent.id);
  const saved = answer[kind];
  await refresh(`${KIND_NAME[kind]} “${saved.name ?? saved.title}” added.`);
}

export async function curriculumPage(main, { refresh }) {
  const [curriculum, materials] = await Promise.all([courseService.getCurriculum(), materialService.listMaterial()]);
  const tree = buildTree(curriculum);
  const node = findNode(tree, view.selected) || tree;
  view.selected = node.id;
  const shown = { tree, node, materials };
  const page = el(`<div>${pageHeader('Curriculum', 'Majors are realms, courses are cities, chapters are districts and concepts are crystals. Pick an entry in the tree to edit it or to add inside it.')}
    <div class="psplit">${treeCard(tree)}<section class="p-stack">${heading(tree, node)}${detail(tree, node, materials)}
      <p class="note">Changes are saved in this browser. Player-learners see them in the game the next time they log in.</p></section></div></div>`);
  main.replaceChildren(page);

  page.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-toggle]'), pick = event.target.closest('[data-select]');
    if (toggle) { view.open.has(toggle.dataset.toggle) ? view.open.delete(toggle.dataset.toggle) : view.open.add(toggle.dataset.toggle); refresh(); }
    else if (pick) { select(pick.dataset.select); refresh(); }
    else if (event.target.closest('[data-delete]')) askDelete(shown, refresh);
  });
  page.addEventListener('submit', (event) => {
    const save = { edit: saveEdit, add: saveNew }[event.target.dataset.form];
    if (!save) return;
    event.preventDefault();
    whileBusy(event.submitter, () => save(event.target, shown, refresh));
  });
  if (node.kind === 'chapter') bindConceptMap(page, node, refresh);
}
