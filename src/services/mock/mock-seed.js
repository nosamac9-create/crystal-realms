import { seedCurriculum } from './mock-seed-curriculum.js';

/* The sample rows the pretend database starts with: the three demo accounts,
   the demo player's progress, some course material and reports. */

const ADMIN = { userId: 'user-admin', name: 'Dr. Hana Alzahrani' };
const INSTRUCTOR = { userId: 'user-instructor', name: 'Dr. Omar Basri' };

const users = () => [
  { userId: 'user-sam', name: 'Sam Alharbi', email: 'sam@uj.edu.sa', password: 'crystal1', role: 'player', active: true },
  { userId: ADMIN.userId, name: ADMIN.name, email: 'admin@uj.edu.sa', password: 'admin123', role: 'admin', active: true },
  { userId: INSTRUCTOR.userId, name: INSTRUCTOR.name, email: 'instructor@uj.edu.sa', password: 'teach123', role: 'instructor', active: true },
];

/** A new player-learner's choices before the first-login setup. */
export const blankPlayer = (user) => ({
  userId: user.userId, displayName: user.name.split(' ')[0], characterType: 'male', language: 'en', majorId: 'se',
  setupDone: false, look: { skinTone: null, hairStyle: null, hairColour: null }, voiceChatWithNonFriends: false,
});

/** A new player-learner's game progress: the learner model, the house and the social lists. */
export const blankProgress = (userId) => ({
  userId, mastery: {}, xp: 0, level: 1, courses: {}, avoided: {}, fails: {}, missionsPlayed: 0, uploads: [],
  house: { placed: {}, equipped: [] }, friends: [], blocked: [], leaderboard: { optIn: false }, events: [], placementProgress: {},
});

// the demo player's mastery: a few Data Structures concepts are known, three have not been practised for days
function demoMastery(concepts) {
  const known = { bigo: 82, arr: 91, bsearch: 74, resize: 68, lifo: 85, push: 78, pop: 58, peek: 66, fifo: 49, cqueue: 31, sll: 52, insert: 44, dll: 38, trav: 61 };
  const daysSincePractice = { pop: 9, fifo: 8, trav: 7 };
  return Object.fromEntries(concepts.map(({ conceptId }) => [conceptId,
    { m: known[conceptId] ?? 0, last: daysSincePractice[conceptId] ?? 2, seen: known[conceptId] != null }]));
}

// the demo exam is always a little ahead, so the exam planner has days to plan
const dateInDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

function demoProgress(concepts) {
  return {
    ...blankProgress('user-sam'),
    mastery: demoMastery(concepts), xp: 5400, level: 12, missionsPlayed: 14,
    courses: { ds201: { placementDone: true, unlocked: ['c1', 'c2', 'c3'], bossPassed: ['c1'], examDate: dateInDays(12), current: 'c2', levelCorrected: false } },
    uploads: [{ id: 'u1', name: 'My stack notes.pdf', pages: 6, course: 'ds201', missions: [{ type: 'duel', concept: 'push', title: 'Personal: push & pop from my notes' }] }],
    house: { placed: { s1: 'rug', s2: 'plant', s3: 'lamp' }, equipped: ['scarf'] },
    friends: ['joury', 'enas', 'rahaf', 'lama'],
  };
}

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

const material = (materialId, fileName, sizeBytes, chapterId, use, status, extra = {}) => ({
  materialId, fileName, sizeBytes, courseId: 'ds201', chapterId, use, status, comment: null, previousComment: null,
  uploadedBy: ADMIN, reviewedBy: status === 'pending' ? null : INSTRUCTOR, uploadedAt: daysAgo(3), ...extra,
});

const materials = () => [
  material('m1', 'Ch2_Stacks_Queues.pdf', 2400000, 'c2', 'course', 'approved', { uploadedAt: daysAgo(12) }),
  material('m2', 'Stack_lab_sheet.pdf', 380000, 'c2', 'course', 'pending', { uploadedAt: daysAgo(1) }),
  material('m3', 'Queue_examples_old.pdf', 910000, 'c2', 'course', 'rejected', { comment: 'Uses an older queue definition than the course slides (page 4).' }),
  material('m4', 'Worked_examples_circular_queues.pdf', 650000, 'c2', 'shelf', 'pending'),
  material('m5', 'Ch3_Linked_Lists.pdf', 3100000, 'c3', 'course', 'approved'),
  material('m6', 'Data_Structures_syllabus.pdf', 210000, null, 'shelf', 'approved', { uploadedAt: daysAgo(20) }),
];

const reports = () => [
  { reportId: 'r1', targetType: 'item', target: 'After push(4), push(7), pop(), push(9) — what does peek() return?', concept: 'Peek', source: 'reported', reason: 'Reported by 4 player-learners: “Two answers look right”', status: 'open' },
  { reportId: 'r2', targetType: 'item', target: 'Order the steps of enqueue() in a circular queue.', concept: 'Circular queue', source: 'flagged', reason: 'Assessment Agent: 91% answer wrongly, even at high mastery', status: 'open' },
  { reportId: 'r3', targetType: 'item', target: 'My 1,000 maps are sorted by name… how many looks?', concept: 'Binary search', source: 'flagged', reason: 'Assessment Agent: answered in under 2 s by 60%', status: 'open' },
  { reportId: 'r4', targetType: 'player', reportedBy: 'Hessa', target: 'Nouf', reason: 'Rude messages in a Versus room', isBlock: false, status: 'open' },
  { reportId: 'r5', targetType: 'player', reportedBy: 'Rahaf', target: 'Sara', reason: 'Blocked after repeated challenges', isBlock: true, status: 'open' },
];

export function seedTables() {
  const curriculum = seedCurriculum();
  return {
    users: users(),
    players: [{ ...blankPlayer({ userId: 'user-sam', name: 'Sam' }), setupDone: true }],
    progress: [demoProgress(curriculum.concepts)],
    ...curriculum,
    materials: materials(),
    notices: [{ noticeId: 'n1', materialId: 'm3', text: 'Dr. Omar Basri rejected Queue_examples_old.pdf.', read: false }],
    accountLog: [{ text: 'Dr. Hana Alzahrani created the account of Dr. Omar Basri (Instructor)', date: '2026-12-01' }],
    reports: reports(),
    settings: { aiUsageLimit: 120 },
    session: { userId: null },
    passwordReset: { email: null, used: false },
    device: { lastCharacter: null },
  };
}
