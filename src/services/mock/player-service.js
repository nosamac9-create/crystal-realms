import { table, saveTables, copyOf } from './mock-database.js';
import { playerRecord, sessionUserId } from './records.js';

/* The mock version of player-service.js, used with VITE_USE_MOCK=true.
   The logged-in player-learner (class PlayerLearner): their character,
   display name, hint language and major (realm) (FR2.1, FR2.2). */

const playerRow = () => table('players').find((row) => row.userId === sessionUserId());

/** The logged-in player-learner, or null when the session is not a player's. */
export async function getPlayer() {
  return playerRow() ? playerRecord(sessionUserId()) : null;
}

/** FR2.1: the first-login choices. Answers { player } or { errors }. */
export async function chooseCharacter({ characterType, displayName, language, majorId }) {
  if (!displayName?.trim()) return { errors: { displayName: 'Choose a display name.' } };
  Object.assign(playerRow(), { characterType, displayName: displayName.trim(), language, majorId, setupDone: true });
  saveTables();
  return { player: playerRecord(sessionUserId()) };
}

/** FR2.2: English or Arabic for hints and explanations, at any time. */
export async function switchLanguage(language) {
  if (!['en', 'ar'].includes(language)) return { errors: { language: 'Choose English or Arabic.' } };
  playerRow().language = language;
  saveTables();
  return { player: playerRecord(sessionUserId()) };
}

/** A change of major from Edit profile: the player moves to that major's realm. */
export async function changeMajor(majorId) {
  if (!table('majors').some((row) => row.majorId === majorId)) return { errors: { majorId: 'Choose one of the six majors.' } };
  playerRow().majorId = majorId;
  saveTables();
  return { player: playerRecord(sessionUserId()) };
}

/** The Settings switch for voice chat with players who are not friends. */
export async function setVoiceChatWithNonFriends(allowed) {
  playerRow().voiceChatWithNonFriends = !!allowed;
  saveTables();
  return { player: playerRecord(sessionUserId()) };
}

/** The character of the last player who logged out on this device, for the title screen. */
export async function lastCharacterOnThisDevice() {
  return copyOf(table('device').lastCharacter);
}
