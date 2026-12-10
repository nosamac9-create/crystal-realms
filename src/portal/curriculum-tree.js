/* The curriculum as one tree for the portal: major > course > chapter >
   concept. It is built from the four lists courseService returns. Every
   node has a kind, a unique id for the page, a display name and the ids the
   services need (majorId, courseId, chapterId, conceptId). */

export const KIND_NAME = { major: 'Major', course: 'Course', chapter: 'Chapter', concept: 'Concept' };
const CHILD_KIND = { root: 'major', major: 'course', course: 'chapter', chapter: 'concept' };
export const childKind = (kind) => CHILD_KIND[kind];

/** The form fields each kind has, by their courseService names. */
export const FIELDS = { major: ['name'], course: ['code', 'title'], chapter: ['title'], concept: ['name'] };

function conceptNode(concept) {
  return { kind: 'concept', id: concept.conceptId, ...concept };
}
function chapterNode(chapter, concepts) {
  const inside = concepts.filter((concept) => concept.courseId === chapter.courseId && concept.chapterId === chapter.chapterId);
  return { kind: 'chapter', id: `${chapter.courseId}/${chapter.chapterId}`, name: chapter.title, ...chapter, children: inside.map(conceptNode) };
}
function courseNode(course, { chapters, concepts }) {
  const inside = chapters.filter((chapter) => chapter.courseId === course.courseId);
  return { kind: 'course', id: course.courseId, name: course.title, ...course, children: inside.map((chapter) => chapterNode(chapter, concepts)) };
}

/** The top of the tree: a node that holds the majors. */
export function buildTree(curriculum) {
  const majors = curriculum.majors.map((major) => ({
    kind: 'major', id: major.majorId, ...major,
    children: curriculum.courses.filter((course) => course.majorId === major.majorId).map((course) => courseNode(course, curriculum)),
  }));
  return { kind: 'root', id: null, name: 'All majors', children: majors };
}

// Visits every node with its parent. Stops early when visit() returns something.
function walk(node, visit) {
  for (const child of node.children || []) {
    const found = visit(child, node) ?? walk(child, visit);
    if (found !== undefined) return found;
  }
  return undefined;
}

export const findNode = (tree, id) => (id ? walk(tree, (node) => (node.id === id ? node : undefined)) || null : tree);
export const parentOf = (tree, id) => walk(tree, (node, parent) => (node.id === id ? parent : undefined)) || null;

/** The node's ancestors, from its major down to its direct parent. */
export function pathTo(tree, id) {
  const path = [];
  for (let parent = parentOf(tree, id); parent && parent.kind !== 'root'; parent = parentOf(tree, parent.id)) path.unshift(parent);
  return path;
}

/** Every course in the tree, in order. */
export const allCourses = (tree) => tree.children.flatMap((major) => major.children);

/** How many entries sit under a node. */
export const countInside = (node) => (node.children || []).reduce((sum, child) => sum + 1 + countInside(child), 0);

/** Where a material file belongs, as two lines: the course, then the chapter or "Whole course". */
export function placeLines(tree, material) {
  const course = findNode(tree, material.courseId);
  if (!course) return ['Removed course', ''];
  const chapter = material.chapterId && course.children.find((child) => child.chapterId === material.chapterId);
  return [`${course.code} ${course.title}`, chapter ? chapter.title : 'Whole course'];
}
