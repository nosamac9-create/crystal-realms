import { el, esc } from '../ui/dom.js';
import { KIND_NAME, childKind, curriculumRoot, findNode, parentOf, pathTo, addNode, editNode, deleteNode, materialInside, nodesInside } from './portal-store.js';
import { pageHeader, formField, showErrors, readForm, whileBusy, confirmDialog, emptyState } from './portal-ui.js';
import { conceptMapCards, bindConceptMap } from './concept-map.js';

/* Admin: the curriculum (FR15.1). Majors hold courses, courses hold chapters
   and chapters hold concepts. Every level can be added, renamed and deleted. */

const PLURAL = { major: 'Majors', course: 'Courses', chapter: 'Chapters', concept: 'Concepts' };
// which node is shown on the right, and which branches of the tree are open
const view = { selected: 'ds201', open: new Set(['se', 'ds201']) };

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

const treeCard = () => `<nav class="pc tree" aria-label="Curriculum tree">
  <div class="tree-row ${view.selected ? '' : 'sel'}"><span class="tree-toggle"></span><button type="button" class="tree-name" data-select="">All majors</button></div>
  ${treeList(curriculumRoot().children)}</nav>`;

function nameFields(kind, prefix, node = {}) {
  const code = kind === 'course' ? formField({ id: `${prefix}-code`, name: 'code', label: 'Course code', value: node.code, placeholder: 'CCSW 201' }) : '';
  return code + formField({ id: `${prefix}-name`, name: 'name', label: `${KIND_NAME[kind]} name`, value: node.name });
}

function heading(node) {
  if (node.kind === 'root') return '<div class="p-crumbs"><h2>All majors</h2></div>';
  const path = pathTo(node.id).map((step) => esc(step.name)).join(' › ');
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

function prerequisitesCard(concept) {
  const names = parentOf(concept.id).children.filter((other) => concept.pre.includes(other.id)).map((other) => esc(other.name));
  return `<div class="pc"><h3>Needs first</h3>
    ${names.length ? `<p>${names.join(' · ')}</p>` : emptyState('This concept has no prerequisites.')}
    <p class="note">Prerequisite links are set on the chapter's concept map.</p></div>`;
}

function detail(node) {
  if (node.kind === 'root') return childrenCard(node);
  if (node.kind === 'concept') return editCard(node) + prerequisitesCard(node);
  return editCard(node) + childrenCard(node) + (node.kind === 'chapter' ? conceptMapCards(node) : '');
}

function select(id) {
  view.selected = id || null;
  if (id) view.open.add(id);
}

async function askDelete(node, refresh) {
  const inside = nodesInside(node.id), files = materialInside(node.id);
  const extra = inside || files ? ` It holds ${inside} item${inside === 1 ? '' : 's'} and ${files} material file${files === 1 ? '' : 's'}, which are deleted too.` : '';
  const agreed = await confirmDialog({ title: `Delete ${fullName(node)}?`, text: `This ${node.kind} is removed from the curriculum.${extra} This cannot be undone.`, confirmLabel: `Delete ${node.kind}` });
  if (!agreed) return;
  select(parentOf(node.id).id);
  deleteNode(node.id);
  refresh(`${KIND_NAME[node.kind]} “${node.name}” deleted.`);
}

function saveEdit(form, node, refresh) {
  const result = editNode(node.id, readForm(form));
  if (result.errs) return showErrors(form, result.errs);
  refresh(`${KIND_NAME[node.kind]} saved.`);
}

function saveNew(form, parent, refresh) {
  const result = addNode(parent.id, readForm(form));
  if (result.errs) return showErrors(form, result.errs);
  if (parent.id) view.open.add(parent.id);
  refresh(`${KIND_NAME[result.node.kind]} “${result.node.name}” added.`);
}

export function curriculumPage(main, { refresh }) {
  const node = findNode(view.selected) || curriculumRoot();
  view.selected = node.id;
  const page = el(`<div>${pageHeader('Curriculum', 'Majors are realms, courses are cities, chapters are districts and concepts are crystals. Pick an entry in the tree to edit it or to add inside it.')}
    <div class="psplit">${treeCard()}<section class="p-stack">${heading(node)}${detail(node)}
      <p class="note">Changes are saved in this browser. The game world keeps its sample curriculum until the backend connects the two.</p></section></div></div>`);
  main.replaceChildren(page);

  page.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-toggle]'), pick = event.target.closest('[data-select]');
    if (toggle) { view.open.has(toggle.dataset.toggle) ? view.open.delete(toggle.dataset.toggle) : view.open.add(toggle.dataset.toggle); refresh(); }
    else if (pick) { select(pick.dataset.select); refresh(); }
    else if (event.target.closest('[data-delete]')) askDelete(node, refresh);
  });
  page.addEventListener('submit', (event) => {
    const save = { edit: saveEdit, add: saveNew }[event.target.dataset.form];
    if (!save) return;
    event.preventDefault();
    whileBusy(event.submitter, () => save(event.target, node, refresh));
  });
  if (node.kind === 'chapter') bindConceptMap(page, node, refresh);
}
