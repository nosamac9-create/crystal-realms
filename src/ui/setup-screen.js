import { el, ui, esc } from './dom.js';
import * as St from '../state.js';
import * as playerService from '../services/player-service.js';
import { REALMS, realmById, applyRealmTheme } from '../data/realms.js';
import { realmCard } from './realm-ui.js';

/* The first-login setup (FR2.1): a male or female character, a display name,
   English or Arabic for hints, and the player's realm. It is shown once; the
   choices can be changed later in the profile editor and in Settings. */

const CHARACTER_TYPES = [['male', 'Male'], ['female', 'Female']];
const LANGUAGES = [['en', 'English'], ['ar', 'العربية']];

const choiceButtons = (attribute, options, chosen) => options
  .map(([value, label]) => `<button type="button" ${attribute}="${value}" aria-pressed="${value === chosen}">${label}</button>`).join('');

function setupHtml(choice) {
  return `<div class="setup"><div></div><div class="panel stack setup-panel">
    <div><h2>Create your explorer</h2><p class="muted">You choose these once, on your first visit. You can change them later from your profile and Settings.</p></div>
    <div class="field"><label>Character</label><div class="pick">${choiceButtons('data-character-type', CHARACTER_TYPES, choice.characterType)}</div>
      <span class="small muted">Drag the character to turn them around.</span></div>
    <div class="field"><label for="setup-name">Display name</label><input id="setup-name" class="input" value="${esc(choice.displayName)}" maxlength="20" aria-describedby="setup-name-error">
      <span class="ferr" id="setup-name-error" role="alert"></span></div>
    <div class="field"><label>Hints and explanations in</label><div class="seg" role="group">${choiceButtons('data-language', LANGUAGES, choice.language)}</div>
      <span class="small muted">Missions stay in English, the language of your exams. Technical terms stay in English in Arabic hints.</span></div>
    <div class="field"><label id="realm-label">Your realm — choose your house</label>
      <div class="realm-grid" role="group" aria-labelledby="realm-label">${REALMS.map((realm) => realmCard(realm, { selected: choice.majorId === realm.id, attr: 'data-major' })).join('')}</div>
      <p class="small muted realm-note"></p></div>
    <button class="btn gold" id="setup-start">Start exploring</button>
  </div></div>`;
}

// Dragging on the left half of the screen turns the character. Returns a function that stops it.
function letPlayerTurnCharacter(studio) {
  const canvas = document.getElementById('game');
  let lastX = null;
  const press = (event) => { if (event.clientX < innerWidth * 0.55) lastX = event.clientX; };
  const move = (event) => { if (lastX != null) { studio.rotate(event.clientX - lastX); lastX = event.clientX; } };
  const release = () => { lastX = null; };
  canvas.addEventListener('pointerdown', press); addEventListener('pointermove', move); addEventListener('pointerup', release);
  return () => { canvas.removeEventListener('pointerdown', press); removeEventListener('pointermove', move); removeEventListener('pointerup', release); };
}

function markChosen(root, attribute, chosenButton) {
  root.querySelectorAll(`[${attribute}]`).forEach((button) => button.setAttribute('aria-pressed', button === chosenButton));
}

// the interface and the character take on the chosen realm at once, so the choice is felt
function showRealm(root, studio, majorId) {
  const realm = realmById(majorId);
  applyRealmTheme(realm);
  studio.setRealm?.(majorId);
  root.querySelector('.realm-note').textContent = `${realm.world.name} · ${realm.world.style.join(' · ')} — ${realm.pillars.join(', ')}`;
}

export function openSetupScreen({ studio, onDone }) {
  const profile = St.state().profile;
  const choice = { characterType: profile.body === 'f' ? 'female' : 'male', displayName: profile.displayName || '', language: profile.lang || 'en', majorId: profile.major || 'se' };
  const root = el(setupHtml(choice));
  ui().appendChild(root);
  const stopTurning = letPlayerTurnCharacter(studio);
  const nameInput = root.querySelector('#setup-name');

  async function start() {
    const answer = await playerService.chooseCharacter({ ...choice, displayName: nameInput.value });
    if (answer.errors) {
      root.querySelector('#setup-name-error').textContent = answer.errors.displayName;
      nameInput.classList.add('err');
      return;
    }
    St.usePlayer(answer.player);
    studio.cheer();
    stopTurning();
    setTimeout(onDone, 700);
  }

  root.addEventListener('click', (event) => {
    const characterButton = event.target.closest('[data-character-type]');
    const languageButton = event.target.closest('[data-language]');
    const realmButton = event.target.closest('[data-major]');
    if (characterButton) {
      choice.characterType = characterButton.dataset.characterType;
      markChosen(root, 'data-character-type', characterButton);
      studio.setBody(choice.characterType === 'female' ? 'f' : 'm');
    }
    if (languageButton) {
      choice.language = languageButton.dataset.language;
      markChosen(root, 'data-language', languageButton);
    }
    if (realmButton) {
      choice.majorId = realmButton.dataset.major;
      markChosen(root, 'data-major', realmButton);
      showRealm(root, studio, choice.majorId);
    }
    if (event.target.id === 'setup-start') start();
  });
}
