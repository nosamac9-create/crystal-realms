import { REALMS } from './realms.js';

// Mock content standing in for the Admin-prepared, Instructor-approved course material and the generated item bank.
// Missions and questions are in English (exam language). Hints/explanations exist in English and Arabic (technical terms in English).

// Majors are realms. Names, colours and biomes all come from data/realms.js so there
// is exactly one place to change a realm's identity.
export const MAJORS = REALMS.map((r) => ({
  id: r.id, name: r.major, biome: r.biome, color: r.palette.primary,
  realm: r.name, realmAr: r.nameAr, realmKey: r.key, motto: r.motto,
}));
export const majorById = (id) => MAJORS.find((m) => m.id === id);

// Courses = cities. `majors` lists who may play it (shared courses list several majors).
export const COURSES = [
  { id: 'ds201', code: 'CCSW 201', name: 'Data Structures', majors: ['se', 'cs', 'ai', 'ds', 'cy', 'cn'], home: 'se', shared: true },
  { id: 'oop', code: 'CCSW 213', name: 'Object-Oriented Programming', majors: ['se', 'cs'], home: 'se', shared: true },
  { id: 'req', code: 'CCSW 321', name: 'Software Requirements', majors: ['se'], home: 'se' },
  { id: 'test', code: 'CCSW 323', name: 'Software Testing', majors: ['se'], home: 'se' },
  { id: 'ml', code: 'CCAI 321', name: 'Machine Learning', majors: ['ai', 'ds'], home: 'ai', shared: true },
  { id: 'search', code: 'CCAI 221', name: 'Intelligent Search', majors: ['ai'], home: 'ai' },
  { id: 'stats', code: 'CCDS 211', name: 'Statistics for Data Science', majors: ['ds'], home: 'ds' },
  { id: 'viz', code: 'CCDS 311', name: 'Data Visualization', majors: ['ds'], home: 'ds' },
  { id: 'algo', code: 'CCCS 311', name: 'Design & Analysis of Algorithms', majors: ['cs', 'se'], home: 'cs', shared: true },
  { id: 'os', code: 'CCCS 341', name: 'Operating Systems', majors: ['cs'], home: 'cs' },
  { id: 'crypto', code: 'CCCY 311', name: 'Cryptography', majors: ['cy'], home: 'cy' },
  { id: 'netsec', code: 'CCCY 221', name: 'Network Security', majors: ['cy', 'cn'], home: 'cy', shared: true },
  { id: 'nets', code: 'CCCN 231', name: 'Computer Networks', majors: ['cn', 'cy'], home: 'cn', shared: true },
  { id: 'digital', code: 'CCCN 211', name: 'Digital Logic Design', majors: ['cn'], home: 'cn' },
];
export const courseById = (id) => COURSES.find((c) => c.id === id);
export const coursesOf = (majorId) => COURSES.filter((c) => c.home === majorId);

// Chapters (districts) and concepts (crystals) with prerequisites. Data Structures is fully authored.
export const CHAPTERS = {
  ds201: [
    { id: 'c1', name: 'Arrays & Complexity', concepts: [
      { id: 'bigo', name: 'Big-O notation', pre: [] },
      { id: 'arr', name: 'Arrays', pre: [] },
      { id: 'bsearch', name: 'Binary search', pre: ['arr', 'bigo'] },
      { id: 'resize', name: 'Dynamic arrays', pre: ['arr'] },
    ] },
    { id: 'c2', name: 'Stacks & Queues', concepts: [
      { id: 'lifo', name: 'LIFO order', pre: [] },
      { id: 'push', name: 'Push', pre: ['lifo'] },
      { id: 'pop', name: 'Pop', pre: ['lifo'] },
      { id: 'peek', name: 'Peek', pre: ['pop'] },
      { id: 'fifo', name: 'Queue (FIFO)', pre: [] },
      { id: 'cqueue', name: 'Circular queue', pre: ['fifo', 'arr'] },
    ] },
    { id: 'c3', name: 'Linked Lists', concepts: [
      { id: 'sll', name: 'Singly linked list', pre: [] },
      { id: 'insert', name: 'Insertion', pre: ['sll'] },
      { id: 'dll', name: 'Doubly linked list', pre: ['sll'] },
      { id: 'trav', name: 'Traversal', pre: ['sll'] },
    ] },
    { id: 'c4', name: 'Trees', concepts: [
      { id: 'btree', name: 'Binary tree', pre: [] },
      { id: 'bst', name: 'BST insert', pre: ['btree'] },
      { id: 'tord', name: 'Tree traversals', pre: ['btree'] },
    ] },
  ],
};
// Light chapters for the other courses so every city has districts.
const GENERIC = {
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
for (const [cid, chs] of Object.entries(GENERIC)) {
  CHAPTERS[cid] = chs.map(([name, cs], i) => ({ id: `c${i + 1}`, name, concepts: cs.map((n, k) => ({ id: `${cid}-${i}-${k}`, name: n, pre: k ? [`${cid}-${i}-${k - 1}`] : [] })) }));
}
import { buildGeneric, genericHelp } from './generic-items.js';
export const conceptById = (cid) => { for (const chs of Object.values(CHAPTERS)) for (const ch of chs) for (const c of ch.concepts) if (c.id === cid) return c; return null; };

/* ------------------------------------------------------------------ */
/* Item bank (Data Structures, chapters 1–2 authored in detail).        */
/* Each wrong option is linked to a misconception (ECD evidence rule).  */
/* ------------------------------------------------------------------ */
export const ITEMS = {
  duel: [
    { concept: 'peek', q: 'After push(4), push(7), pop(), push(9) — what does peek() return?', options: ['4', '7', '9', 'The stack is empty'], answer: 2, mis: { 0: 'Reads the bottom of the stack', 1: 'Forgets that pop() removed 7', 3: 'Thinks peek removes items' } },
    { concept: 'lifo', q: 'Which item leaves a stack first?', options: ['The first one pushed', 'The last one pushed', 'The smallest one', 'A random one'], answer: 1, mis: { 0: 'Confuses LIFO with FIFO' } },
    { concept: 'pop', q: 'What does pop() do on an empty stack in a safe implementation?', options: ['Returns 0', 'Throws an underflow error', 'Returns the last popped value', 'Resizes the array'], answer: 1, mis: { 0: 'Assumes a default value' } },
    { concept: 'fifo', q: 'A queue removes items from the…', options: ['rear', 'front', 'middle', 'top'], answer: 1, mis: { 0: 'Mixes up enqueue and dequeue ends', 3: 'Applies stack vocabulary to queues' } },
    { concept: 'push', q: 'What is the time complexity of push() on an array-based stack with free space?', options: ['O(n)', 'O(log n)', 'O(1)', 'O(n²)'], answer: 2, mis: { 0: 'Thinks items must shift' } },
    { concept: 'cqueue', q: 'In a circular queue of capacity 5, rear = 4. After one enqueue, rear becomes…', options: ['5', '0', '4', '1'], answer: 1, mis: { 0: 'Forgets the wrap-around (mod)', 3: 'Wraps the front instead of the rear' } },
    { concept: 'bigo', q: 'Binary search on a sorted array of n items runs in…', options: ['O(n)', 'O(log n)', 'O(1)', 'O(n log n)'], answer: 1, mis: { 0: 'Treats it like linear search' } },
    { concept: 'arr', q: 'Accessing arr[i] in an array takes…', options: ['O(1)', 'O(i)', 'O(n)', 'O(log n)'], answer: 0, mis: { 1: 'Thinks access walks from the start' } },
  ],
  sequence: [
    { concept: 'push', task: 'Put the lines in the order that pushes a value onto an array-based stack.', lines: ['if (top == capacity - 1) throw new Overflow();', 'top = top + 1;', 'data[top] = value;', 'size++;'] },
    { concept: 'pop', task: 'Order the steps of pop() on an array-based stack.', lines: ['if (top == -1) throw new Underflow();', 'int v = data[top];', 'top = top - 1;', 'return v;'] },
    { concept: 'cqueue', task: 'Order the steps of enqueue() in a circular queue.', lines: ['if (size == capacity) throw new Full();', 'rear = (rear + 1) % capacity;', 'data[rear] = value;', 'size++;'] },
  ],
  spot: [
    { concept: 'pop', task: 'One line breaks this pop(). Tap it, then choose the fix.', code: ['int pop() {', '  if (top == -1) throw new Underflow();', '  int v = data[top];', '  top = top + 1;', '  return v;', '}'], bad: 3, fixes: ['top = top - 1;', 'top = 0;', 'top = top * 2;'], fix: 0 },
    { concept: 'peek', task: 'Find the bug in peek().', code: ['int peek() {', '  if (top == -1) throw new Underflow();', '  return data[top--];', '}'], bad: 2, fixes: ['return data[top];', 'return data[0];', 'return top;'], fix: 0 },
  ],
  predict: [
    { concept: 'lifo', code: ['Stack s = new Stack();', 's.push("A"); s.push("B"); s.push("C");', 'print(s.pop() + s.pop());'], options: ['AB', 'CB', 'BC', 'CA'], answer: 1, mis: { 0: 'Pops from the bottom' } },
    { concept: 'fifo', code: ['Queue q = new Queue();', 'q.enqueue(1); q.enqueue(2); q.enqueue(3);', 'q.dequeue();', 'print(q.peek());'], options: ['1', '2', '3', 'error'], answer: 1, mis: { 2: 'Treats the queue like a stack' } },
  ],
  match: [
    { concept: 'fifo', pairs: [['Stack', 'Last in, first out'], ['Queue', 'First in, first out'], ['Peek', 'Read the top without removing'], ['Circular queue', 'Rear wraps around with mod']] },
    { concept: 'bigo', pairs: [['Array access', 'O(1)'], ['Linear search', 'O(n)'], ['Binary search', 'O(log n)'], ['Nested loops over n', 'O(n²)']] },
  ],
  dialogue: [
    { concept: 'fifo', line: 'I stack crates and always take from the top. My cousin at the harbour serves whoever arrived first. Which of us is running a queue?', options: ['You, because crates leave from the top', 'Your cousin, because first in is first out', 'Both of you', 'Neither of you'], answer: 1, mis: { 0: 'Confuses LIFO with FIFO' } },
    { concept: 'pop', line: 'My tower of scrolls is empty, yet my apprentice keeps calling pop(). What should happen?', options: ['Return the last scroll again', 'Signal an underflow', 'Create a new scroll', 'Nothing at all'], answer: 1, mis: { 0: 'Thinks pop remembers removed items' } },
    { concept: 'bsearch', line: 'My 1,000 maps are sorted by name. How many looks, at most, to find one by halving?', options: ['About 10', 'About 100', 'About 500', '1,000'], answer: 0, mis: { 2: 'Halves only once', 3: 'Thinks of linear search' } },
  ],
};

// Three-level hints and error-type explanations, keyed by concept. ar = Arabic with English technical terms.
export const HELP = {
  default: {
    hints: [
      { en: 'Think about which end of the structure changes.', ar: 'فكّر في أي طرف من الـ structure يتغيّر.' },
      { en: 'What happens to the index before the value is stored or read?', ar: 'ماذا يحدث للـ index قبل تخزين القيمة أو قراءتها؟' },
      { en: 'Solved step: check the boundary first, then move the index, then read or write.', ar: 'خطوة محلولة: افحص الحدّ أولًا، ثم حرّك الـ index، ثم اقرأ أو اكتب.' },
    ],
    explain: {
      notRemembered: { en: 'Reminder: a stack is LIFO — the last item pushed is the first one popped, and peek() reads that same top item without removing it.', ar: 'تذكير: الـ stack يعمل بمبدأ LIFO — آخر عنصر يُضاف بـ push هو أول من يُزال بـ pop، و peek() تقرأ نفس العنصر في القمة دون حذفه.' },
      notApplied: { en: 'One solved step: after push(4), push(7) the top is 7. pop() removes 7, so the top is 4 again. Now continue with push(9).', ar: 'خطوة محلولة: بعد push(4) ثم push(7) تكون القمة 7. الـ pop() يحذف 7 فتعود القمة 4. أكمل الآن بـ push(9).' },
      misconception: { en: 'Careful: a stack never reads from the bottom. Every operation — push, pop, peek — works only at the top.', ar: 'انتبه: الـ stack لا يقرأ من الأسفل أبدًا. كل العمليات — push و pop و peek — تعمل عند القمة فقط.' },
      slip: { en: 'Close — you knew this one. Re-read the last operation before answering.', ar: 'قريب جدًا — أنت تعرف هذا. أعد قراءة آخر عملية قبل الإجابة.' },
    },
    full: { en: 'Full explanation: a stack stores items in LIFO order. push adds at the top, pop removes the top (underflow if empty), and peek returns the top without changing the stack. In an array-based stack the variable top holds the index of the top item; it starts at -1, increases on push and decreases on pop. All three operations run in O(1).', ar: 'الشرح الكامل: الـ stack يخزّن العناصر بترتيب LIFO. الـ push يضيف في القمة، والـ pop يحذف القمة (underflow إذا كان فارغًا)، والـ peek يُرجع القمة دون تغيير. في الـ stack المبني على array يحمل المتغير top رقم index العنصر في القمة؛ يبدأ من -1، ويزيد مع push وينقص مع pop. العمليات الثلاث تعمل في O(1).' },
  },
};
HELP.queue = {
  hints: [
    { en: 'Think about which end items join and which end they leave from.', ar: 'فكّر: من أي طرف تدخل العناصر، ومن أي طرف تخرج؟' },
    { en: 'If the first person in line is served first, which end is that?', ar: 'إذا كان أول من وقف في الطابور يُخدم أولًا، فأي طرف هذا؟' },
    { en: 'Solved step: enqueue adds at the rear; dequeue removes from the front. In a circular queue, rear = (rear + 1) % capacity.', ar: 'خطوة محلولة: الـ enqueue يضيف عند الـ rear، والـ dequeue يحذف من الـ front. في الـ circular queue يكون rear = (rear + 1) % capacity.' },
  ],
  explain: {
    notRemembered: { en: 'Reminder: a queue is FIFO — first in, first out. Items join at the rear and leave from the front.', ar: 'تذكير: الـ queue يعمل بمبدأ FIFO — الداخل أولًا يخرج أولًا. العناصر تدخل من الـ rear وتخرج من الـ front.' },
    notApplied: { en: 'One solved step: enqueue(1), enqueue(2), enqueue(3) gives front → 1, 2, 3 ← rear. dequeue() removes 1, so the front is now 2.', ar: 'خطوة محلولة: بعد enqueue(1) و enqueue(2) و enqueue(3) يصبح الترتيب front → 1, 2, 3 ← rear. الـ dequeue() يحذف 1 فيصبح الـ front هو 2.' },
    misconception: { en: 'Careful: that is stack behaviour. A queue never removes the newest item first — it always removes from the front.', ar: 'انتبه: هذا سلوك الـ stack. الـ queue لا يحذف أحدث عنصر أولًا — بل يحذف دائمًا من الـ front.' },
    slip: { en: 'Close — you knew this. Check which end the operation uses before answering.', ar: 'قريب — أنت تعرف هذا. تأكد من الطرف الذي تستخدمه العملية قبل الإجابة.' },
  },
  full: { en: 'Full explanation: a queue stores items in FIFO order. enqueue adds an item at the rear, dequeue removes the item at the front, and peek reads the front without removing it. A circular queue reuses the array: when rear reaches the end it wraps to index 0 using rear = (rear + 1) % capacity, and the same for front. It is full when size == capacity.', ar: 'الشرح الكامل: الـ queue يخزّن العناصر بترتيب FIFO. الـ enqueue يضيف عنصرًا عند الـ rear، والـ dequeue يحذف العنصر عند الـ front، والـ peek يقرأ الـ front دون حذفه. الـ circular queue يعيد استخدام الـ array: عندما يصل الـ rear للنهاية يعود إلى index 0 باستخدام rear = (rear + 1) % capacity، وكذلك الـ front. ويكون ممتلئًا عندما size == capacity.' },
};
HELP.complexity = {
  hints: [
    { en: 'How many items does the algorithm look at as n grows?', ar: 'كم عنصرًا تفحص الـ algorithm كلما زاد n؟' },
    { en: 'Does each step throw away half of what is left, or just one item?', ar: 'هل كل خطوة تستبعد نصف ما تبقى، أم عنصرًا واحدًا فقط؟' },
    { en: 'Solved step: halving 1,024 items takes 10 steps, because 2^10 = 1,024 — that is O(log n).', ar: 'خطوة محلولة: تنصيف 1,024 عنصرًا يحتاج 10 خطوات لأن 2^10 = 1,024 — وهذا O(log n).' },
  ],
  explain: {
    notRemembered: { en: 'Reminder: O(1) is constant, O(log n) halves the work each step, O(n) looks at every item once.', ar: 'تذكير: O(1) ثابت، و O(log n) ينصّف العمل في كل خطوة، و O(n) يفحص كل عنصر مرة واحدة.' },
    notApplied: { en: 'One solved step: binary search on 64 items checks the middle, keeps 32, then 16, 8, 4, 2, 1 — about 6 comparisons, so O(log n).', ar: 'خطوة محلولة: الـ binary search على 64 عنصرًا يفحص المنتصف ويبقي 32 ثم 16 ثم 8 ثم 4 ثم 2 ثم 1 — حوالي 6 مقارنات، أي O(log n).' },
    misconception: { en: 'Careful: array access does not walk from the start. The address is computed directly from the index, so it is O(1).', ar: 'انتبه: الوصول إلى عنصر في الـ array لا يمر من البداية. العنوان يُحسب مباشرة من الـ index، لذلك هو O(1).' },
    slip: { en: 'Close — you knew this. Re-read whether the input halves or shrinks by one.', ar: 'قريب — أعد القراءة: هل المدخلات تنقص للنصف أم بعنصر واحد؟' },
  },
  full: { en: 'Full explanation: Big-O describes how running time grows with input size n. Accessing arr[i] is O(1) because the address is computed from i. Linear search is O(n). Binary search needs a sorted array and halves the range each step, so it is O(log n). Two nested loops over n are O(n²).', ar: 'الشرح الكامل: الـ Big-O يصف كيف يزيد وقت التنفيذ مع حجم المدخلات n. الوصول إلى arr[i] هو O(1) لأن العنوان يُحسب من i. الـ linear search هو O(n). الـ binary search يحتاج array مرتبة وينصّف المدى كل خطوة فيكون O(log n). حلقتان متداخلتان على n تعطيان O(n²).' },
};
const FAMILY = { fifo: 'queue', cqueue: 'queue', bigo: 'complexity', arr: 'complexity', bsearch: 'complexity', resize: 'complexity' };
export const helpFor = (concept) => helpForAny(concept) || HELP[FAMILY[concept]] || HELP.default;
// Which data-structures topic a concept belongs to (stack, queue or complexity), or null in other courses.
export const helpFamily = (concept) => (helpForAny(concept) ? null : FAMILY[concept] || 'stack');
export const ERROR_TYPES = { notRemembered: 'Not remembered', notApplied: 'Not applied', misconception: 'Misconception', slip: 'Careless slip' };

// Placement items by difficulty (1 easy → 3 hard) across chapters (UC-02).
export const PLACEMENT = [
  { ch: 'c1', d: 1, q: 'Accessing arr[i] in an array takes…', options: ['O(1)', 'O(n)', 'O(log n)', 'O(i)'], answer: 0 },
  { ch: 'c1', d: 2, q: 'Binary search requires the array to be…', options: ['Sorted', 'Of even length', 'Unique values only', 'Stored backwards'], answer: 0 },
  { ch: 'c1', d: 3, q: 'Doubling a dynamic array when full gives push an amortised cost of…', options: ['O(1)', 'O(n)', 'O(log n)', 'O(n²)'], answer: 0 },
  { ch: 'c2', d: 1, q: 'Which structure is LIFO?', options: ['Queue', 'Stack', 'Array', 'Tree'], answer: 1 },
  { ch: 'c2', d: 2, q: 'Which operation returns the top item without removing it?', options: ['push()', 'pop()', 'peek()', 'isEmpty()'], answer: 2 },
  { ch: 'c2', d: 3, q: 'In a circular queue of capacity 5 with rear = 4, enqueue sets rear to…', options: ['5', '0', '1', '4'], answer: 1 },
  { ch: 'c3', d: 1, q: 'Each node of a singly linked list stores data and…', options: ['a next reference', 'an index', 'its size', 'two parents'], answer: 0 },
  { ch: 'c3', d: 2, q: 'Inserting at the head of a singly linked list costs…', options: ['O(1)', 'O(n)', 'O(log n)', 'O(n²)'], answer: 0 },
  { ch: 'c3', d: 3, q: 'A doubly linked list lets you delete a given node in O(1) because each node has…', options: ['a prev reference', 'an index', 'a hash', 'a sorted key'], answer: 0 },
  { ch: 'c4', d: 1, q: 'In a binary tree each node has at most…', options: ['1 child', '2 children', '3 children', 'unlimited children'], answer: 1 },
  { ch: 'c4', d: 2, q: 'In-order traversal of a BST visits keys in…', options: ['sorted order', 'reverse insertion order', 'level order', 'random order'], answer: 0 },
];

// Villagers present recommended missions as story quests (FR10.10). Lines are short NPC lines (FR10.9).
export const QUEST_LINES = {
  restore: (c) => `The ${c} crystal is fading! Help me bring its light back before it goes dark.`,
  main: (c) => `Our ${c} crystal needs a steady hand. Will you take this task?`,
  side: (c) => `A small favour, traveller — I'm stuck on ${c}. Try it another way with me?`,
};
export const MISSION_NAMES = { duel: 'Crystal Duel', sequence: 'Sequence Builder', spot: 'Spot the Error', predict: 'Predict the Outcome', match: 'Match and Connect', dialogue: 'NPC Dialogue', boss: 'Boss challenge', restore: 'Restore' };

// Course library: shelf material added by Admin and validated by Instructor (FR11.8–11.9)
export const COURSE_SHELF = {
  ds201: [
    { ch: 'c2', title: 'Chapter 2 slides — Stacks & Queues', pages: 34, by: 'Admin · approved by Dr. Omar Basri' },
    { ch: 'c2', title: 'Worked examples — circular queues', pages: 8, by: 'Admin · approved by Dr. Omar Basri' },
    { ch: 'c1', title: 'Big-O cheat sheet', pages: 2, by: 'Admin · approved by Dr. Reem Alghamdi' },
  ],
};

// Social mock data
export const PLAYERS = [
  { id: 'joury', name: 'Joury', major: 'se', level: 14, status: 'online', friend: true, mastery: 71 },
  { id: 'enas', name: 'Enas', major: 'se', level: 12, status: 'in-mission', friend: true, mastery: 66 },
  { id: 'rahaf', name: 'Rahaf', major: 'ai', level: 9, status: 'online', friend: true, mastery: 58 },
  { id: 'lama', name: 'Lama', major: 'ds', level: 17, status: 'offline', friend: true, mastery: 79 },
  { id: 'nouf', name: 'Nouf', major: 'cs', level: 11, status: 'online', friend: false, mastery: 63 },
  { id: 'sara', name: 'Sara', major: 'cy', level: 6, status: 'offline', friend: false, mastery: 41 },
  { id: 'hessa', name: 'Hessa', major: 'se', level: 13, status: 'online', friend: false, mastery: 69 },
];
export const QUICK_MESSAGES = ['Got it!', 'I need help with this door', 'Check your clue', 'Nice one!', 'Wait for me', 'Try the other lever'];

// House: badges and unlockable items (FR12.3–12.4)
export const BADGES = [
  { id: 'first', name: 'First light', desc: 'Restored your first crystal', got: true },
  { id: 'duel', name: 'Duelist', desc: 'Won 10 Crystal Duels', got: true },
  { id: 'boss1', name: 'Gatebreaker', desc: 'Passed a boss challenge', got: true },
  { id: 'streak', name: 'Steady steps', desc: 'Met 5 daily targets', got: false },
  { id: 'coop', name: 'Two keys', desc: 'Escaped a Co-op room', got: false },
];
export const DECOR = [
  { id: 'rug', name: 'Woven rug', lvl: 2 }, { id: 'plant', name: 'Potted fern', lvl: 3 }, { id: 'lamp', name: 'Crystal lamp', lvl: 5 },
  { id: 'shelf', name: 'Bookshelf', lvl: 6 }, { id: 'globe', name: 'College globe', lvl: 8 }, { id: 'trophy', name: 'Boss trophy', lvl: 10 },
  { id: 'banner', name: 'Major banner', lvl: 12 }, { id: 'telescope', name: 'Telescope', lvl: 15 },
];
export const CHAR_ITEMS = [{ id: 'scarf', name: 'Explorer scarf', lvl: 1 }, { id: 'cape', name: 'Crystal cape', lvl: 10 }, { id: 'hat', name: 'Scholar hat', lvl: 14 }];

// Escape room (FR13.6–13.7): each door is a puzzle; in Co-op each player holds part of the clues.
export const ESCAPE_ROOM = {
  name: 'The Sunken Archive',
  doors: [
    { q: 'Door 1: Enter the value printed: push(1), push(2), push(3), pop(), peek()', answer: '2', concept: 'peek', clueYou: 'The stack starts empty.', clueMate: 'peek() does not remove the top.' },
    { q: 'Door 2: Circular queue, capacity 4, rear = 3. Enqueue twice. Enter the final rear.', answer: '1', concept: 'cqueue', clueYou: 'rear = (rear + 1) % capacity', clueMate: 'Each enqueue moves rear once.' },
    { q: 'Door 3: Binary search over 64 sorted items — enter the maximum number of comparisons.', answer: '7', concept: 'bsearch', clueYou: 'Each look halves the range.', clueMate: 'log2(64) = 6, plus the final check.' },
  ],
};

/* generated mock items for every other course (see generic-items.js) */
const GEN = buildGeneric(CHAPTERS, Object.keys(GENERIC));
for (const t of Object.keys(ITEMS)) ITEMS[t].forEach((i) => { i.course ??= 'ds201'; });
for (const [t, list] of Object.entries(GEN.items)) ITEMS[t].push(...list);
PLACEMENT.forEach((p) => { p.course ??= 'ds201'; });
PLACEMENT.push(...GEN.placement);
export const courseOfConcept = (cid) => { for (const [course, chs] of Object.entries(CHAPTERS)) for (const ch of chs) if (ch.concepts.some((c) => c.id === cid)) return course; return null; };
const _genHelp = {};
export const helpForAny = (cid) => {
  const course = courseOfConcept(cid);
  if (!course || course === 'ds201') return null;
  if (!_genHelp[cid]) { const ch = CHAPTERS[course].find((c) => c.concepts.some((x) => x.id === cid)); _genHelp[cid] = genericHelp(conceptById(cid), ch.concepts); }
  return _genHelp[cid];
};
