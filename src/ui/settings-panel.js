import { modal, toast, icons } from './dom.js';
import * as St from '../state.js';
import * as playerService from '../services/player-service.js';
import { editProfile } from '../app.js';

/* The Settings window (FR1.3, FR1.5, FR2.2): the hint language, voice chat
   with non-friends, the credits, and the ways to the profile editor and to
   log out. It opens from the HUD and from both maps. */

const CREDITS = '3D characters, animations, village and nature kits by Quaternius (CC0). The companion wolf, stag, dragon, bee and spider are also by Quaternius (CC0), via Poly Pizza, re-shaded here as realm spirits. Cognara\'s owl is "Flying Owl" by Google Data Arts Team (CC BY 3.0), via Poly Pizza, modified and re-shaded the same way. Textures from BabylonJS Assets (CC BY 4.0), three.js examples (MIT) and Poly Haven (CC0). ez-tree demo assets by Daniel Greenheck (MIT). Fonts under the SIL Open Font License. Realm landmarks, the library furniture and the house wardrobe modelled by us in Blender, and the academy uniform recoloured from the CC0 outfit maps. The Tutor Guide and Hint Guide are built from the same Quaternius parts, with their robe, staff, capelet and lantern modelled by us in code — no AI-generated models or textures. Character designs, realms, worlds and game by Group 13, University of Jeddah.';

const LANGUAGE_SWITCHED = { ar: 'ستظهر التلميحات والشروحات بالعربية.', en: 'Hints and explanations are now in English.' };

const gearIcon = icons.gear().replace('<svg', '<svg width="34" height="34"');

// one row: what the setting is, then its two-button switch
const settingRow = (title, note, buttons) => `<div class="card spread"><div><b>${title}</b><br><span class="small muted">${note}</span></div><div class="seg">${buttons}</div></div>`;
const switchButton = (attribute, value, label, on) => `<button ${attribute}="${value}" aria-pressed="${on}">${label}</button>`;

function settingsHtml(profile) {
  return `<div class="head">${gearIcon}<h2>Settings</h2></div><div class="stack">
    ${settingRow('Hints and explanations', 'Switch at any time. Missions stay in English.',
      switchButton('data-language', 'en', 'English', profile.lang === 'en') + switchButton('data-language', 'ar', 'العربية', profile.lang === 'ar'))}
    ${settingRow('Voice chat with non-friends', 'Off by default. Voice is never recorded.',
      switchButton('data-voice', 'off', 'Off', !profile.voiceNonFriends) + switchButton('data-voice', 'allow', 'Allow', !!profile.voiceNonFriends))}
    <div class="card"><b>Play on any device</b><br><span class="small muted">Your progress is saved after every mission. Log in on a laptop or tablet to carry on where you stopped.</span></div>
    <details class="card"><summary><b>Credits</b></summary><p class="small muted" style="margin:8px 0 0">${CREDITS}</p></details>
    <div class="row" style="justify-content:space-between"><button class="btn paper" data-edit-profile>Edit profile</button><button class="btn coral" data-log-out>Log out</button></div></div>`;
}

// marks the pressed button of a two-button switch
function markPressed(buttons, chosen) {
  buttons.forEach((button) => button.setAttribute('aria-pressed', button === chosen));
}

export function showSettings({ onLogout }) {
  const dialog = modal(settingsHtml(St.state().profile), { cls: 'narrow' });
  const languageButtons = dialog.el.querySelectorAll('[data-language]');
  const voiceButtons = dialog.el.querySelectorAll('[data-voice]');
  languageButtons.forEach((button) => (button.onclick = async () => {
    const answer = await playerService.switchLanguage(button.dataset.language);
    St.usePlayer(answer.player);
    markPressed(languageButtons, button);
    toast(LANGUAGE_SWITCHED[button.dataset.language]);
  }));
  voiceButtons.forEach((button) => (button.onclick = async () => {
    const answer = await playerService.setVoiceChatWithNonFriends(button.dataset.voice === 'allow');
    St.usePlayer(answer.player);
    markPressed(voiceButtons, button);
  }));
  dialog.el.querySelector('[data-log-out]').onclick = () => { dialog.close(); onLogout(); };
  dialog.el.querySelector('[data-edit-profile]').onclick = () => { dialog.close(); editProfile(); };
}
