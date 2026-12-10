import { table, copyOf } from './mock-database.js';

/* How a User and a PlayerLearner look when a service hands them back. The
   names follow the class diagram, so the backend can return the same JSON. */

/** A User as the screens see it. The password never leaves the server. */
export const userRecord = ({ userId, name, email, role, active }) => ({ userId, name, email, role, active });

/** A PlayerLearner: the User fields, the player's choices, and their level and XP. */
export function playerRecord(userId) {
  const user = table('users').find((row) => row.userId === userId);
  const player = table('players').find((row) => row.userId === userId);
  const { level, xp } = table('progress').find((row) => row.userId === userId);
  return { ...userRecord(user), ...copyOf(player), level, xp };
}

export const sessionUserId = () => table('session').userId;
