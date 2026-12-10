import * as St from '../state.js';
import { MAJORS, COURSES, CHAPTERS } from '../data/content.js';

/* The staff portal's mock data: the curriculum tree, the course material and
   the notices sent to Admins. It is kept in the saved state, so it survives a
   reload. When the backend arrives, the functions here become its API calls. */

const STORE_VERSION = 2;

// The curriculum is one tree: major > course > chapter > concept.
const CHILD_KIND = { root: 'major', major: 'course', course: 'chapter', chapter: 'concept' };
export const KIND_NAME = { major: 'Major', course: 'Course', chapter: 'Chapter', concept: 'Concept' };
export const childKind = (kind) => CHILD_KIND[kind];

function seedCurriculum() {
  return MAJORS.map((major) => ({
    kind: 'major', id: major.id, name: major.name,
    children: COURSES.filter((course) => course.home === major.id).map((course) => ({
      kind: 'course', id: course.id, name: course.name, code: course.code,
      children: (CHAPTERS[course.id] || []).map((chapter) => ({
        kind: 'chapter', id: `${course.id}/${chapter.id}`, name: chapter.name,
        children: chapter.concepts.map((concept) => ({ kind: 'concept', id: concept.id, name: concept.name, pre: [...concept.pre] })),
      })),
    })),
  }));
}

const seedMaterial = () => [
  { id: 'm1', file: 'Ch2_Stacks_Queues.pdf', size: 2400000, courseId: 'ds201', chapterId: 'ds201/c2', use: 'course', status: 'approved', by: 'Dr. Hana Alzahrani', byEmail: 'admin@uj.edu.sa', reviewer: 'Dr. Omar Basri' },
  { id: 'm2', file: 'Stack_lab_sheet.pdf', size: 380000, courseId: 'ds201', chapterId: 'ds201/c2', use: 'course', status: 'waiting', by: 'Dr. Hana Alzahrani', byEmail: 'admin@uj.edu.sa' },
  { id: 'm3', file: 'Queue_examples_old.pdf', size: 910000, courseId: 'ds201', chapterId: 'ds201/c2', use: 'course', status: 'rejected', by: 'Dr. Hana Alzahrani', byEmail: 'admin@uj.edu.sa', reviewer: 'Dr. Omar Basri', comment: 'Uses an older queue definition than the course slides (page 4).' },
  { id: 'm4', file: 'Worked_examples_circular_queues.pdf', size: 650000, courseId: 'ds201', chapterId: 'ds201/c2', use: 'shelf', status: 'waiting', by: 'Dr. Hana Alzahrani', byEmail: 'admin@uj.edu.sa' },
  { id: 'm5', file: 'Ch3_Linked_Lists.pdf', size: 3100000, courseId: 'ds201', chapterId: 'ds201/c3', use: 'course', status: 'approved', by: 'Dr. Hana Alzahrani', byEmail: 'admin@uj.edu.sa', reviewer: 'Dr. Omar Basri' },
  { id: 'm6', file: 'Data_Structures_syllabus.pdf', size: 210000, courseId: 'ds201', chapterId: null, use: 'shelf', status: 'approved', by: 'Dr. Hana Alzahrani', byEmail: 'admin@uj.edu.sa', reviewer: 'Dr. Omar Basri' },
];

const seed = () => ({
  version: STORE_VERSION,
  curriculum: seedCurriculum(),
  material: seedMaterial(),
  notices: [{ id: 'n1', materialId: 'm3', text: 'Dr. Omar Basri rejected Queue_examples_old.pdf.', read: false }],
  log: ['Dr. Hana Alzahrani created the account of Dr. Omar Basri (Instructor) · 01/12/2026'],
  confirmed: { 'ds201/c1': true, 'ds201/c2': true },
  costLimit: 120,
});

/** The portal's saved data. An older save without the curriculum tree starts again from the sample data. */
export function portalStore() {
  const state = St.state();
  if (state.portal?.version !== STORE_VERSION) state.portal = seed();
  return state.portal;
}
export const savePortal = () => St.save();

/* ---------------- curriculum tree (FR15.1) ---------------- */
/** The top of the tree: a node that holds the majors. */
export const curriculumRoot = () => ({ kind: 'root', id: null, name: 'All majors', children: portalStore().curriculum });

// Visits every node with its parent. Stops early when visit() returns something.
function walk(visit, node = curriculumRoot(), parent = null) {
  for (const child of node.children || []) {
    const found = visit(child, node) ?? walk(visit, child, node);
    if (found !== undefined) return found;
  }
  return undefined;
}
export const findNode = (id) => walk((node) => (node.id === id ? node : undefined)) || null;
export const parentOf = (id) => walk((node, parent) => (node.id === id ? parent : undefined)) || null;
/** The node's ancestors, from its major down to its direct parent. */
export function pathTo(id) {
  const path = [];
  for (let parent = parentOf(id); parent && parent.kind !== 'root'; parent = parentOf(parent.id)) path.unshift(parent);
  return path;
}
export const allCourses = () => portalStore().curriculum.flatMap((major) => major.children);

function nameProblem(siblings, name, self) {
  if (!name) return 'Enter a name.';
  if (siblings.some((node) => node !== self && node.name.toLowerCase() === name.toLowerCase())) return 'This name is already used here.';
  return '';
}
function codeProblem(code, self) {
  if (!code) return 'Enter the course code, like CCSW 201.';
  if (allCourses().some((course) => course !== self && course.code.toLowerCase() === code.toLowerCase())) return 'Another course already has this code.';
  return '';
}
// Returns the problems with a node's fields, by field name. Empty when all is well.
function fieldProblems(kind, siblings, { name, code }, self) {
  const errs = {};
  const badName = nameProblem(siblings, name, self);
  if (badName) errs.name = badName;
  if (kind === 'course') { const badCode = codeProblem(code, self); if (badCode) errs.code = badCode; }
  return errs;
}

/** Add a child under a node (or a major when parentId is null). Returns { node } or { errs }. */
export function addNode(parentId, fields) {
  const parent = parentId ? findNode(parentId) : curriculumRoot();
  const kind = CHILD_KIND[parent.kind];
  const clean = { name: (fields.name || '').trim(), code: (fields.code || '').trim() };
  const errs = fieldProblems(kind, parent.children, clean);
  if (Object.keys(errs).length) return { errs };
  const node = { kind, id: `${kind}-${Date.now()}`, name: clean.name };
  if (kind === 'course') node.code = clean.code;
  if (kind === 'concept') node.pre = []; else node.children = [];
  parent.children.push(node);
  savePortal();
  return { node };
}

export function editNode(id, fields) {
  const node = findNode(id);
  const clean = { name: (fields.name || '').trim(), code: (fields.code || '').trim() };
  const errs = fieldProblems(node.kind, parentOf(id).children, clean, node);
  if (Object.keys(errs).length) return { errs };
  node.name = clean.name;
  if (node.kind === 'course') node.code = clean.code;
  savePortal();
  return { node };
}

// every id inside a node, itself included
const idsInside = (node) => [node.id, ...(node.children || []).flatMap(idsInside)];
/** How many majors, courses, chapters or concepts sit under this node. */
export const nodesInside = (id) => idsInside(findNode(id)).length - 1;
/** How many material files would go if this node were deleted. */
export function materialInside(id) {
  const ids = idsInside(findNode(id));
  return portalStore().material.filter((m) => ids.includes(m.courseId) || ids.includes(m.chapterId)).length;
}
/** Delete a node with everything under it, its material, and any prerequisite links to it. */
export function deleteNode(id) {
  const store = portalStore();
  const ids = idsInside(findNode(id));
  store.material = store.material.filter((m) => !ids.includes(m.courseId) && !ids.includes(m.chapterId));
  const siblings = parentOf(id).children;
  siblings.splice(siblings.findIndex((node) => node.id === id), 1);
  walk((node) => { if (node.pre) node.pre = node.pre.filter((p) => !ids.includes(p)); });
  savePortal();
}

/* ---------------- concept map of a chapter ---------------- */
// true when the concept already needs the other one, directly or through other concepts
function needs(concepts, concept, otherId) {
  return concept.pre.some((id) => id === otherId || needs(concepts, concepts.find((c) => c.id === id) || { pre: [] }, otherId));
}
/** Make one concept a prerequisite of another. Returns { ok } or { errs }. */
export function linkConcepts(chapterId, firstId, nextId) {
  const concepts = findNode(chapterId).children;
  const first = concepts.find((c) => c.id === firstId), next = concepts.find((c) => c.id === nextId);
  if (!first || !next || first === next) return { errs: { next: 'Pick two different concepts.' } };
  if (next.pre.includes(firstId)) return { errs: { next: 'These two concepts are already linked.' } };
  if (needs(concepts, first, nextId)) return { errs: { next: 'That link would make a loop: the first concept already needs the second.' } };
  next.pre.push(firstId);
  savePortal();
  return { ok: true };
}
export const hasApprovedMaterial = (chapterId) => portalStore().material.some((m) => m.chapterId === chapterId && m.status === 'approved');
export const mapConfirmed = (chapterId) => !!portalStore().confirmed[chapterId];
export function confirmConceptMap(chapterId) {
  portalStore().confirmed[chapterId] = true;
  savePortal();
}

/* ---------------- course material (FR15.2, FR15.4 to FR15.7) ---------------- */
// Files chosen in this visit, by material id, so "Open file" can show the real PDF. They are not saved.
const openFiles = new Map();
export const fileOf = (materialId) => openFiles.get(materialId) || null;

export function addMaterial({ file, courseId, chapterId, use = 'course', by, approved = false }) {
  const record = {
    id: `m${Date.now()}`, file: file.name, size: file.size, courseId, chapterId: chapterId || null, use,
    status: approved ? 'approved' : 'waiting', by: by.name, byEmail: by.email, reviewer: approved ? by.name : undefined,
  };
  openFiles.set(record.id, file);
  portalStore().material.unshift(record);
  savePortal();
  return record;
}
/** The Admin answers a rejection with a corrected file. It goes back to waiting. */
export function replaceMaterial(materialId, file) {
  const record = portalStore().material.find((m) => m.id === materialId);
  Object.assign(record, { file: file.name, size: file.size, status: 'waiting', lastComment: record.comment });
  delete record.comment;
  openFiles.set(record.id, file);
  savePortal();
}
export function approveMaterial(materialId, reviewer) {
  const record = portalStore().material.find((m) => m.id === materialId);
  Object.assign(record, { status: 'approved', reviewer });
  notifyAdmins(record, `${reviewer} approved ${record.file}.`);
}
export function rejectMaterial(materialId, reviewer, comment) {
  const record = portalStore().material.find((m) => m.id === materialId);
  Object.assign(record, { status: 'rejected', reviewer, comment });
  notifyAdmins(record, `${reviewer} rejected ${record.file}.`);
}

/* ---------------- notices for Admins (FR15.6) ---------------- */
function notifyAdmins(record, text) {
  portalStore().notices.unshift({ id: `n${Date.now()}`, materialId: record.id, text, read: false });
  savePortal();
}
export const unreadNotices = () => portalStore().notices.filter((notice) => !notice.read);
export function markNoticesRead() {
  portalStore().notices.forEach((notice) => { notice.read = true; });
  savePortal();
}

/** One line for the account log on the Staff accounts page. */
export function logAccountAction(text) {
  portalStore().log.unshift(`${text} · ${new Date().toLocaleDateString('en-GB')}`);
  savePortal();
}

/** Where a file belongs, as two lines: the course, then the chapter or "Whole course". */
export function placeLines(record) {
  const course = findNode(record.courseId), chapter = record.chapterId && findNode(record.chapterId);
  if (!course) return ['Removed course', ''];
  return [`${course.code} ${course.name}`, chapter ? chapter.name : 'Whole course'];
}
/** The same on one line: "CCSW 201 Data Structures · Stacks & Queues". */
export const placeOf = (record) => placeLines(record).filter(Boolean).join(' · ');
