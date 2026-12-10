import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTree, findNode, parentOf, majorNodeId, courseNodeId } from '../src/portal/curriculum-tree.js';

// The portal tree, checked with Node's own test runner: npm test

// The server sends majors sorted by name. One extra major has the same code as a course ("test").
const curriculum = {
  majors: [
    { majorId: 'ai', name: 'Artificial Intelligence' }, { majorId: 'cne', name: 'Computer and Network Engineering' },
    { majorId: 'cs', name: 'Computer Science' }, { majorId: 'cyber', name: 'Cyber Security' },
    { majorId: 'ds', name: 'Data Science' }, { majorId: 'se', name: 'Software Engineering' }, { majorId: 'test', name: 'test' },
  ],
  courses: [
    { courseId: 'test', majorId: 'se', code: 'CCSW 323', title: 'Software Testing' },
    { courseId: 'cn101', majorId: 'cne', code: 'CN 101', title: 'Networks' },
  ],
  chapters: [
    { courseId: 'cn101', chapterId: 'c2', title: 'Routing', order: 2 },
    { courseId: 'cn101', chapterId: 'c1', title: 'Links', order: 1 },
  ],
  concepts: [{ conceptId: 'cne', courseId: 'cn101', chapterId: 'c1', name: 'Frames', prerequisites: [] }],
};

const everyNode = (node) => (node.children || []).flatMap((child) => [child, ...everyNode(child)]);

test('the majors come in the game realm order, and a major without a realm comes last', () => {
  const tree = buildTree(curriculum);
  assert.deepEqual(tree.children.map((major) => major.majorId), ['ai', 'cyber', 'se', 'cs', 'ds', 'cne', 'test']);
});

test('every course sits inside its own major', () => {
  const tree = buildTree(curriculum);
  for (const course of everyNode(tree).filter((node) => node.kind === 'course')) {
    assert.equal(parentOf(tree, course.id).majorId, course.majorId);
  }
  assert.deepEqual(findNode(tree, majorNodeId('cne')).children.map((course) => course.courseId), ['cn101']);
});

test('a major and a course with the same code are two different entries', () => {
  const tree = buildTree(curriculum);
  const ids = everyNode(tree).map((node) => node.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(findNode(tree, majorNodeId('test')).kind, 'major');
  assert.equal(findNode(tree, courseNodeId('test')).title, 'Software Testing');
});

test('chapters keep their saved order', () => {
  const tree = buildTree(curriculum);
  assert.deepEqual(findNode(tree, courseNodeId('cn101')).children.map((chapter) => chapter.title), ['Links', 'Routing']);
});
