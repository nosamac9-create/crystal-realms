import { table, saveTables, copyOf } from './mock-database.js';
import { sessionUserId } from './records.js';

/* The mock version of progress-service.js, used with VITE_USE_MOCK=true.
   The logged-in player-learner's game progress: the learner model (mastery
   per concept), XP and level, course progress, the house and the friend
   lists. Sprint 1 only loads and saves it as one record; later sprints give
   the learner model, the house and friendships their own services. */

const progressRow = () => table('progress').find((row) => row.userId === sessionUserId());

export async function loadProgress() {
  return copyOf(progressRow());
}

export async function saveProgress(progress) {
  // a save can arrive just after the player logged out
  if (!progressRow()) return { saved: false };
  Object.assign(progressRow(), copyOf(progress), { userId: sessionUserId() });
  saveTables();
  return { saved: true };
}
