/* What is kept in this browser only, because the Sprint 1 database has no
   table for it yet: each player's game progress, the voice chat switch and
   the last character shown on the title screen. */

const PREFIX = 'crystal-realms-';

export function readStored(name, fallback = null) {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + name)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeStored(name, value) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(value));
  } catch {
    // storage is full or blocked: the game keeps going with the data in memory
  }
}

/** A player from the server, plus the settings this browser keeps for them. */
export const withBrowserSettings = (player) => ({ ...player, voiceChatWithNonFriends: readStored(`voice-${player.userId}`, false) });

/** Forgets everything the game saved in this browser, the login too (the ?reset address flag). */
export function clearStored() {
  Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)).forEach((key) => localStorage.removeItem(key));
}
