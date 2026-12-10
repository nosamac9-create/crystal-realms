import { REALMS } from '../../data/realms.js';

/* The sample curriculum: majors, courses, chapters and concepts as four flat
   tables, the way they will be stored in PostgreSQL. Data Structures is
   written out in full. The other courses get short chapters so every city
   has districts. */

// courseId, code, title, home major, every major whose students may take it
const COURSES = [
  ['ds201', 'CCSW 201', 'Data Structures', 'se', ['se', 'cs', 'ai', 'ds', 'cyber', 'cne']],
  ['oop', 'CCSW 213', 'Object-Oriented Programming', 'se', ['se', 'cs']],
  ['req', 'CCSW 321', 'Software Requirements', 'se', ['se']],
  ['test', 'CCSW 323', 'Software Testing', 'se', ['se']],
  ['ml', 'CCAI 321', 'Machine Learning', 'ai', ['ai', 'ds']],
  ['search', 'CCAI 221', 'Intelligent Search', 'ai', ['ai']],
  ['stats', 'CCDS 211', 'Statistics for Data Science', 'ds', ['ds']],
  ['viz', 'CCDS 311', 'Data Visualization', 'ds', ['ds']],
  ['algo', 'CCCS 311', 'Design & Analysis of Algorithms', 'cs', ['cs', 'se']],
  ['os', 'CCCS 341', 'Operating Systems', 'cs', ['cs']],
  ['crypto', 'CCCY 311', 'Cryptography', 'cyber', ['cyber']],
  ['netsec', 'CCCY 221', 'Network Security', 'cyber', ['cyber', 'cne']],
  ['nets', 'CCCN 231', 'Computer Networks', 'cne', ['cne', 'cyber']],
  ['digital', 'CCCN 211', 'Digital Logic Design', 'cne', ['cne']],
];

// Data Structures: chapter title, then each concept as [conceptId, name, prerequisites]
const DATA_STRUCTURES = [
  ['Arrays & Complexity', [['bigo', 'Big-O notation', []], ['arr', 'Arrays', []], ['bsearch', 'Binary search', ['arr', 'bigo']], ['resize', 'Dynamic arrays', ['arr']]]],
  ['Stacks & Queues', [['lifo', 'LIFO order', []], ['push', 'Push', ['lifo']], ['pop', 'Pop', ['lifo']], ['peek', 'Peek', ['pop']], ['fifo', 'Queue (FIFO)', []], ['cqueue', 'Circular queue', ['fifo', 'arr']]]],
  ['Linked Lists', [['sll', 'Singly linked list', []], ['insert', 'Insertion', ['sll']], ['dll', 'Doubly linked list', ['sll']], ['trav', 'Traversal', ['sll']]]],
  ['Trees', [['btree', 'Binary tree', []], ['bst', 'BST insert', ['btree']], ['tord', 'Tree traversals', ['btree']]]],
];

// the other courses: chapter title, then its concept names. Each concept needs the one before it.
const SHORT_COURSES = {
  oop: [['Classes & Objects', ['Class', 'Object', 'Constructor', 'Encapsulation']], ['Inheritance', ['Subclass', 'Override', 'super']], ['Polymorphism', ['Dynamic binding', 'Interfaces', 'Abstract class']]],
  req: [['Elicitation', ['Stakeholders', 'Interviews', 'Surveys']], ['Specification', ['Functional req.', 'Non-functional req.', 'Use cases']]],
  test: [['Testing basics', ['Unit test', 'Test case', 'Oracle']], ['Coverage', ['Statement coverage', 'Branch coverage', 'Path coverage']]],
  ml: [['Supervised learning', ['Regression', 'Classification', 'Overfitting']], ['Evaluation', ['Train/test split', 'Accuracy', 'Precision & recall']]],
  search: [['Uninformed search', ['BFS', 'DFS', 'Uniform cost']], ['Informed search', ['Heuristics', 'A*', 'Greedy best-first']]],
  stats: [['Descriptive', ['Mean', 'Median', 'Variance']], ['Probability', ['Events', 'Bayes rule', 'Distributions']]],
  viz: [['Chart types', ['Bar chart', 'Line chart', 'Scatter plot']], ['Design', ['Colour', 'Scale', 'Annotation']]],
  algo: [['Analysis', ['Recurrences', 'Master theorem', 'Asymptotics']], ['Paradigms', ['Divide & conquer', 'Greedy', 'Dynamic programming']]],
  os: [['Processes', ['Process states', 'Scheduling', 'Context switch']], ['Memory', ['Paging', 'Segmentation', 'Virtual memory']]],
  crypto: [['Classical ciphers', ['Caesar cipher', 'Substitution', 'Vigenère']], ['Modern crypto', ['Symmetric keys', 'Public keys', 'Hashing']]],
  netsec: [['Threats', ['Phishing', 'DoS', 'Man-in-the-middle']], ['Defences', ['Firewalls', 'VPN', 'IDS']]],
  nets: [['Layers', ['OSI model', 'TCP/IP', 'Encapsulation']], ['Addressing', ['IPv4', 'Subnetting', 'Routing']]],
  digital: [['Gates', ['AND/OR/NOT', 'NAND/NOR', 'XOR']], ['Circuits', ['Truth tables', 'K-maps', 'Flip-flops']]],
};

// a first guess until the Mission Generation Agent rates each concept
const difficultyOf = (prerequisites) => Math.min(3, 1 + prerequisites.length);

function chapterRows(courseId, chapterList) {
  const chapters = [], concepts = [];
  chapterList.forEach(([title, conceptList], index) => {
    const chapterId = `c${index + 1}`;
    chapters.push({ courseId, chapterId, title, order: index + 1, conceptMapConfirmed: courseId === 'ds201' && index < 2 });
    conceptList.forEach(([conceptId, name, prerequisites]) => {
      concepts.push({ conceptId, courseId, chapterId, name, difficulty: difficultyOf(prerequisites), prerequisites });
    });
  });
  return { chapters, concepts };
}

// the short courses' concepts get ids like "oop-0-2" and a chain of prerequisites
function shortCourseChapters(courseId) {
  return SHORT_COURSES[courseId].map(([title, names], chapterIndex) => [title,
    names.map((name, k) => [`${courseId}-${chapterIndex}-${k}`, name, k ? [`${courseId}-${chapterIndex}-${k - 1}`] : []])]);
}

export function seedCurriculum() {
  const majors = REALMS.map((realm) => ({ majorId: realm.id, name: realm.major }));
  const courses = COURSES.map(([courseId, code, title, majorId, openToMajors]) => ({ courseId, majorId, code, title, openToMajors }));
  const chapters = [], concepts = [];
  for (const { courseId } of courses) {
    const rows = chapterRows(courseId, courseId === 'ds201' ? DATA_STRUCTURES : shortCourseChapters(courseId));
    chapters.push(...rows.chapters);
    concepts.push(...rows.concepts);
  }
  return { majors, courses, chapters, concepts };
}
