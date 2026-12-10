import * as playerService from '../services/player-service.js';
import { modal, esc } from './dom.js';
import { emblem } from './realm-ui.js';

/* A change of major from Edit profile: the player moves to another realm.
   The player is asked first, then the new major is saved through playerService. */

function askFirst(newRealm, currentRealm) {
  return new Promise((resolve) => {
    let agreed = false;
    const box = modal(`<div class="head major-change-head">${emblem(newRealm)}<h2>Move to ${esc(newRealm.name)}?</h2></div>
      <p>Your major becomes <b>${esc(newRealm.major)}</b>. Your uniform, companion, badge and the game's colours change to ${esc(newRealm.name)}, and its courses open to you.</p>
      <p class="small muted">This is saved straight away. You can change your major again later.</p>
      <div class="row major-change-actions"><button type="button" class="btn paper" data-keep>Stay in ${esc(currentRealm.name)}</button>
        <button type="button" class="btn gold" data-move>Change major</button></div>`, { cls: 'narrow', onClose: () => resolve(agreed) });
    box.el.querySelector('[data-keep]').onclick = () => box.close();
    box.el.querySelector('[data-move]').onclick = () => { agreed = true; box.close(); };
  });
}

/** Answers { player } once saved, { errors } when the save failed, or { kept: true } when the player said no. */
export async function changeMajor(newRealm, currentRealm) {
  if (!(await askFirst(newRealm, currentRealm))) return { kept: true };
  return playerService.changeMajor(newRealm.id);
}
