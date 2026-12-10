import { table, saveTables, newId, copyOf } from './mock-database.js';
import { onlyProblems, hasProblems } from './validation.js';

/* The mock version of course-service.js, used with VITE_USE_MOCK=true.
   The curriculum (FR15.1): majors hold courses, courses hold chapters and
   chapters hold concepts (classes Major, Course, Chapter and Concept). The
   Admin edits it in the portal and the game world reads the same data. A
   chapter's id is only unique inside its course, so chapters are always
   named by courseId and chapterId together. */

const byOrder = (first, second) => first.order - second.order;

const majorRow = (majorId) => table('majors').find((row) => row.majorId === majorId);
const courseRow = (courseId) => table('courses').find((row) => row.courseId === courseId);
const chapterRow = (courseId, chapterId) => table('chapters').find((row) => row.courseId === courseId && row.chapterId === chapterId);
const conceptRow = (conceptId) => table('concepts').find((row) => row.conceptId === conceptId);
const chaptersOf = (courseId) => table('chapters').filter((row) => row.courseId === courseId);
const conceptsOf = (courseId, chapterId) => table('concepts').filter((row) => row.courseId === courseId && row.chapterId === chapterId);

/** Everything at once: four lists, as the game and the portal tree need them. */
export async function getCurriculum() {
  return copyOf({ majors: table('majors'), courses: table('courses'), chapters: [...table('chapters')].sort(byOrder), concepts: table('concepts') });
}

export const listMajors = async () => copyOf(table('majors'));
export const listCourses = async () => copyOf(table('courses'));
export const listChapters = async (courseId) => copyOf(chaptersOf(courseId).sort(byOrder));
export const listConcepts = async (courseId) => copyOf(table('concepts').filter((row) => row.courseId === courseId));

// a name must be given and must differ from the others at the same level
function nameProblem(name, siblingNames) {
  if (!name) return 'Enter a name.';
  return siblingNames.some((other) => other.toLowerCase() === name.toLowerCase()) ? 'This name is already used here.' : '';
}
function codeProblem(code, courseId) {
  if (!code) return 'Enter the course code, like CCSW 201.';
  return table('courses').some((row) => row.courseId !== courseId && row.code.toLowerCase() === code.toLowerCase()) ? 'Another course already has this code.' : '';
}
const clean = (text) => (text || '').trim();

// Saves when there is no problem. Answers { errors } or { [kind]: the saved row }.
function saveIfValid(errors, kind, row, change) {
  if (hasProblems(errors)) return { errors };
  change();
  saveTables();
  return { [kind]: copyOf(row) };
}

export async function addMajor({ name }) {
  const major = { majorId: newId('major'), name: clean(name) };
  const errors = onlyProblems({ name: nameProblem(major.name, table('majors').map((row) => row.name)) });
  return saveIfValid(errors, 'major', major, () => table('majors').push(major));
}

export async function editMajor(majorId, { name }) {
  const major = majorRow(majorId);
  const others = table('majors').filter((row) => row !== major).map((row) => row.name);
  const errors = onlyProblems({ name: nameProblem(clean(name), others) });
  return saveIfValid(errors, 'major', major, () => { major.name = clean(name); });
}

export async function addCourse(majorId, { code, title }) {
  const course = { courseId: newId('course'), majorId, code: clean(code), title: clean(title), openToMajors: [majorId] };
  const siblings = table('courses').filter((row) => row.majorId === majorId).map((row) => row.title);
  const errors = onlyProblems({ code: codeProblem(course.code), title: nameProblem(course.title, siblings) });
  return saveIfValid(errors, 'course', course, () => table('courses').push(course));
}

export async function editCourse(courseId, { code, title }) {
  const course = courseRow(courseId);
  const siblings = table('courses').filter((row) => row.majorId === course.majorId && row !== course).map((row) => row.title);
  const errors = onlyProblems({ code: codeProblem(clean(code), courseId), title: nameProblem(clean(title), siblings) });
  return saveIfValid(errors, 'course', course, () => Object.assign(course, { code: clean(code), title: clean(title) }));
}

export async function addChapter(courseId, { title }) {
  const siblings = chaptersOf(courseId);
  const lastNumber = Math.max(0, ...siblings.map((row) => +row.chapterId.slice(1) || 0));
  const lastOrder = Math.max(0, ...siblings.map((row) => row.order));
  const chapter = { courseId, chapterId: `c${lastNumber + 1}`, title: clean(title), order: lastOrder + 1, conceptMapConfirmed: false };
  const errors = onlyProblems({ title: nameProblem(chapter.title, siblings.map((row) => row.title)) });
  return saveIfValid(errors, 'chapter', chapter, () => table('chapters').push(chapter));
}

export async function editChapter(courseId, chapterId, { title }) {
  const chapter = chapterRow(courseId, chapterId);
  const others = chaptersOf(courseId).filter((row) => row !== chapter).map((row) => row.title);
  const errors = onlyProblems({ title: nameProblem(clean(title), others) });
  return saveIfValid(errors, 'chapter', chapter, () => { chapter.title = clean(title); });
}

export async function addConcept(courseId, chapterId, { name }) {
  const concept = { conceptId: newId('concept'), courseId, chapterId, name: clean(name), difficulty: 1, prerequisites: [] };
  const errors = onlyProblems({ name: nameProblem(concept.name, conceptsOf(courseId, chapterId).map((row) => row.name)) });
  return saveIfValid(errors, 'concept', concept, () => table('concepts').push(concept));
}

export async function editConcept(conceptId, { name }) {
  const concept = conceptRow(conceptId);
  const others = conceptsOf(concept.courseId, concept.chapterId).filter((row) => row !== concept).map((row) => row.name);
  const errors = onlyProblems({ name: nameProblem(clean(name), others) });
  return saveIfValid(errors, 'concept', concept, () => { concept.name = clean(name); });
}

// Removes the rows that match, from the concepts down to the material, and any prerequisite link to a removed concept.
function removeRows({ courses = () => false, chapters = () => false, concepts = () => false, materials = () => false }) {
  const removedConcepts = new Set(table('concepts').filter(concepts).map((row) => row.conceptId));
  const removeWhere = (name, matches) => {
    const kept = table(name).filter((row) => !matches(row));
    table(name).splice(0, Infinity, ...kept);
  };
  removeWhere('courses', courses);
  removeWhere('chapters', chapters);
  removeWhere('concepts', concepts);
  removeWhere('materials', materials);
  table('concepts').forEach((row) => { row.prerequisites = row.prerequisites.filter((id) => !removedConcepts.has(id)); });
  saveTables();
  return { deleted: true };
}

export async function deleteMajor(majorId) {
  const ownCourses = new Set(table('courses').filter((row) => row.majorId === majorId).map((row) => row.courseId));
  table('majors').splice(table('majors').indexOf(majorRow(majorId)), 1);
  table('courses').forEach((row) => { row.openToMajors = row.openToMajors.filter((id) => id !== majorId); });
  const inside = (row) => ownCourses.has(row.courseId);
  return removeRows({ courses: inside, chapters: inside, concepts: inside, materials: inside });
}

export async function deleteCourse(courseId) {
  const inside = (row) => row.courseId === courseId;
  return removeRows({ courses: inside, chapters: inside, concepts: inside, materials: inside });
}

export async function deleteChapter(courseId, chapterId) {
  const inside = (row) => row.courseId === courseId && row.chapterId === chapterId;
  return removeRows({ chapters: inside, concepts: inside, materials: inside });
}

export async function deleteConcept(conceptId) {
  return removeRows({ concepts: (row) => row.conceptId === conceptId });
}

// true when the concept already needs the other one, directly or through other concepts
function needs(concept, otherId) {
  return concept.prerequisites.some((id) => id === otherId || needs(conceptRow(id) || { prerequisites: [] }, otherId));
}

/** The concept-map arrow: the prerequisite must be learned before the concept. */
export async function addPrerequisite(conceptId, prerequisiteId) {
  const concept = conceptRow(conceptId), prerequisite = conceptRow(prerequisiteId);
  if (!concept || !prerequisite || concept === prerequisite) return { errors: { conceptId: 'Pick two different concepts.' } };
  if (concept.prerequisites.includes(prerequisiteId)) return { errors: { conceptId: 'These two concepts are already linked.' } };
  if (needs(prerequisite, conceptId)) return { errors: { conceptId: 'That link would make a loop: the first concept already needs the second.' } };
  concept.prerequisites.push(prerequisiteId);
  saveTables();
  return { concept: copyOf(concept) };
}

/** The Admin checked the chapter's concept map, so its item bank can be generated. */
export async function confirmConceptMap(courseId, chapterId) {
  chapterRow(courseId, chapterId).conceptMapConfirmed = true;
  saveTables();
  return { chapter: copyOf(chapterRow(courseId, chapterId)) };
}
