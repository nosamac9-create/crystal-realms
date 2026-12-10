import * as mock from './mock/player-service.js';
import { api, USE_MOCK } from './api-client.js';
import { currentUser } from './auth-service.js';
import { readStored, writeStored, withBrowserSettings } from './browser-store.js';

/* The logged-in player-learner (class PlayerLearner): their character,
   display name, hint language and major (realm) (FR2.1, FR2.2). Each function asks
   the backend, or the mock data with VITE_USE_MOCK=true. */

const playerAnswer = (answer) => (answer.player ? { player: withBrowserSettings(answer.player) } : answer);

/** The logged-in player-learner, or null when the session is not a player's. */
export async function getPlayer() {
  if (USE_MOCK) return mock.getPlayer();
  return playerAnswer(await api.get('/player')).player || null;
}

/** FR2.1: the first-login choices. Answers { player } or { errors }. */
export async function chooseCharacter({ characterType, displayName, language, majorId }) {
  if (USE_MOCK) return mock.chooseCharacter({ characterType, displayName, language, majorId });
  return playerAnswer(await api.post('/player/character', { characterType, displayName, language, majorId }));
}

/** FR2.2: English or Arabic for hints and explanations, at any time. */
export async function switchLanguage(language) {
  if (USE_MOCK) return mock.switchLanguage(language);
  return playerAnswer(await api.put('/player/language', { language }));
}

/** A change of major from Edit profile: the player moves to that major's realm. */
export async function changeMajor(majorId) {
  if (USE_MOCK) return mock.changeMajor(majorId);
  return playerAnswer(await api.put('/player/major', { majorId }));
}

/** The Settings switch for voice chat with players who are not friends. Kept in this browser for now. */
export async function setVoiceChatWithNonFriends(allowed) {
  if (USE_MOCK) return mock.setVoiceChatWithNonFriends(allowed);
  const user = await currentUser();
  writeStored(`voice-${user.userId}`, !!allowed);
  return { player: await getPlayer() };
}

/** The character of the last player who logged out on this device, for the title screen. */
export async function lastCharacterOnThisDevice() {
  if (USE_MOCK) return mock.lastCharacterOnThisDevice();
  return readStored('last-character');
}
