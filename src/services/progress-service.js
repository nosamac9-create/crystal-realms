import * as mock from './mock/progress-service.js';
import { blankProgress } from './mock/mock-seed.js';
import { USE_MOCK } from './api-client.js';
import { currentUser } from './auth-service.js';
import { readStored, writeStored } from './browser-store.js';

/* The logged-in player-learner's game progress: the learner model (mastery
   per concept), XP and level, course progress, the house and the friend
   lists. The Sprint 1 backend has no tables for it, so it is kept in this
   browser, one record for each player. Later sprints move it to the server. */

export async function loadProgress() {
  if (USE_MOCK) return mock.loadProgress();
  const user = await currentUser();
  return readStored(`progress-${user.userId}`) || blankProgress(user.userId);
}

export async function saveProgress(progress) {
  if (USE_MOCK) return mock.saveProgress(progress);
  const user = await currentUser();
  // a save can arrive just after the player logged out
  if (!user) return { saved: false };
  writeStored(`progress-${user.userId}`, { ...progress, userId: user.userId });
  return { saved: true };
}
