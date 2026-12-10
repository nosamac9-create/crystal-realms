import * as St from '../state.js';
import * as authService from '../services/auth-service.js';
import { el, esc, toast, ui, anyModal } from './dom.js';
import { REALMS, realmById, applyRealmTheme } from '../data/realms.js';
import { emblem } from './realm-ui.js';
import { changeMajor } from './major-change.js';
import { profileDesign, SKIN_TONES, HAIR_STYLES, HAIR_COLOURS } from '../art/human.js';

/* The profile editor, shown in the house while the player stands at the mirror.
   Two side panels hold the choices, a summary card sits under the floating
   crystal, and the character in the middle changes as soon as a choice does.
   Nothing is saved until the player presses Save, which goes to authService.
   A change of major is the one exception: it is confirmed and saved on its own (major-change.js). */

const LANGUAGES = [{ id: 'en', name: 'English' }, { id: 'ar', name: 'العربية' }];
const BODIES = [{ id: 'm', name: 'Male' }, { id: 'f', name: 'Female' }];
const MAJORS = REALMS.map((realm) => ({ id: realm.id, name: `${realm.major} · ${realm.name}` }));

// One radio button drawn as a chip, or as a colour swatch when it has a colour.
function pick(group, option, chosen) {
  const checked = option.id === chosen ? 'checked' : '';
  const face = option.swatch
    ? `<span class="swatch" style="--swatch:${option.swatch}" title="${esc(option.name)}"><span class="sr-only">${esc(option.name)}</span></span>`
    : `<span>${esc(option.name)}</span>`;
  return `<label class="option-pill"><input type="radio" name="${group}" value="${option.id}" ${checked}>${face}</label>`;
}

const picks = (group, options, chosen) => options.map((option) => pick(group, option, chosen)).join('');

function choiceGroup(title, group, options, chosen) {
  return `<fieldset class="choice" data-group="${group}"><legend>${title}</legend><div class="option-pills">${picks(group, options, chosen)}</div></fieldset>`;
}

// Average mastery over the courses the player has started.
function overallMastery() {
  const started = Object.keys(St.state().courses);
  if (!started.length) return 0;
  return Math.round(started.reduce((sum, courseId) => sum + St.overall(courseId), 0) / started.length);
}

function summaryCard(name, realm, level) {
  return `${emblem(realm)}<b class="card-name">${esc(name) || '&nbsp;'}</b><span class="card-realm">${esc(realm.name)}</span>
    <span class="card-stats"><span>Level <b>${level}</b></span><span>Mastery <b>${overallMastery()}%</b></span></span>`;
}

/**
 * @param {object} options
 * @param {object} options.stage  the house stage: openProfile(card, roomBeside), closeProfile(), setLook(design)
 * @param {() => void} options.onClose  called after Save or Cancel
 */
export function openProfileEditor({ stage, onClose }) {
  const gameState = St.state(), profile = gameState.profile;
  let realm = realmById(profile.major);
  const levelProgress = St.levelProgress();
  const savedLook = profileDesign(profile);
  const draft = { displayName: profile.displayName, lang: profile.lang || 'en', body: savedLook.sex, skin: savedLook.skin, hair: savedLook.hair, hairColor: savedLook.hairColor };

  const root = el(`<form class="profile-editor" novalidate aria-label="Edit profile">
    <aside class="profile-card panel" aria-live="polite"></aside>
    <section class="profile-side panel left">
      <h2>Your profile</h2>
      <div class="field"><label for="profile-name">Display name</label><input id="profile-name" class="input" name="displayName" maxlength="20" autocomplete="off" value="${esc(draft.displayName)}"></div>
      ${choiceGroup('Hint language', 'lang', LANGUAGES, draft.lang)}
      ${choiceGroup('Major / Realm', 'major', MAJORS, profile.major)}
      <dl class="profile-facts">
        <dt>Email</dt><dd>${esc(profile.email || 'Not signed in')}</dd>
        <dt>Level and XP</dt><dd>Level ${gameState.level} · ${levelProgress.cur} / ${levelProgress.need} XP</dd>
      </dl>
    </section>
    <section class="profile-side panel right">
      <h2>Your character</h2>
      ${choiceGroup('Body type', 'body', BODIES, draft.body)}
      ${choiceGroup('Skin tone', 'skin', SKIN_TONES, draft.skin)}
      ${choiceGroup('Hair', 'hair', HAIR_STYLES[draft.body], draft.hair)}
      ${choiceGroup('Hair colour', 'hairColor', HAIR_COLOURS, draft.hairColor)}
    </section>
    <div class="profile-actions">
      <span class="ferr" role="alert"></span>
      <button type="button" class="btn paper" data-cancel>Cancel</button>
      <button type="submit" class="btn gold">Save</button>
    </div>
  </form>`);
  ui().appendChild(root);
  const card = root.querySelector('.profile-card');
  const nameInput = root.querySelector('#profile-name');
  const error = root.querySelector('.ferr');
  const showCard = () => { card.innerHTML = summaryCard(draft.displayName.trim(), realm, gameState.level); };
  const showLook = () => stage.setLook(profileDesign({ ...draft, major: St.state().profile.major }));
  const majorInput = (majorId) => root.querySelector(`input[name="major"][value="${majorId}"]`);

  // The new realm shows at once: colours, uniform, companion, crystal and the summary badge.
  async function pickMajor(newMajor) {
    const answer = await changeMajor(realmById(newMajor), realm);
    if (!answer.player) {
      majorInput(realm.id).checked = true;
      if (answer.errors) error.textContent = answer.errors.majorId;
      return;
    }
    St.usePlayer(answer.player);
    realm = applyRealmTheme(realmById(newMajor));
    stage.setRealm(newMajor);
    showLook();
    showCard();
    toast(`Welcome to ${realm.name}!`);
  }

  // Each body type has its own hair styles, so the hair row is drawn again.
  function changeBody() {
    draft.hair = HAIR_STYLES[draft.body][0].id;
    root.querySelector('[data-group="hair"] .option-pills').innerHTML = picks('hair', HAIR_STYLES[draft.body], draft.hair);
  }

  root.addEventListener('change', (event) => {
    const { name, value } = event.target;
    if (name === 'major') return pickMajor(value);
    if (!(name in draft) || name === 'displayName') return;
    draft[name] = value;
    if (name === 'body') changeBody();
    if (name !== 'lang') showLook();
  });
  nameInput.addEventListener('input', () => { draft.displayName = nameInput.value; error.textContent = ''; showCard(); });

  function close() {
    document.removeEventListener('keydown', onKey, true);
    stage.closeProfile();
    root.remove();
    onClose();
  }
  async function save() {
    const answer = await authService.updateProfile({
      displayName: draft.displayName, language: draft.lang, characterType: draft.body === 'f' ? 'female' : 'male',
      look: { skinTone: draft.skin, hairStyle: draft.hair, hairColour: draft.hairColor },
    });
    if (answer.errors) { error.textContent = answer.errors.displayName; nameInput.focus(); return; }
    St.usePlayer(answer.user);
    toast('Profile saved.');
    close();
  }
  function cancel() {
    // the saved look, in the uniform of the major the player has now
    stage.setLook(profileDesign(St.state().profile));
    close();
  }
  function onKey(event) {
    // a question on top of the editor answers Esc itself
    if (anyModal()) return;
    if (event.key === 'Escape') { event.preventDefault(); cancel(); }
    // keep the walking keys away from the game while the player is typing
    event.stopPropagation();
  }

  root.addEventListener('submit', (event) => { event.preventDefault(); save(); });
  root.querySelector('[data-cancel]').onclick = cancel;
  document.addEventListener('keydown', onKey, true);
  showCard();
  // the crystal floats in the free space between the character and the right panel
  const rightPanel = root.querySelector('.profile-side.right');
  stage.openProfile(card, () => rightPanel.getBoundingClientRect().left - innerWidth / 2);
  nameInput.focus();
  nameInput.select();
}
