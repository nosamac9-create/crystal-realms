import { el, ui, icons, esc } from './dom.js';
import * as St from '../state.js';
import { courseById, MISSION_NAMES, conceptById } from '../data/content.js';
import { realmById } from '../data/realms.js';
import { emblem, scopeRealm } from './realm-ui.js';
import * as Panels from './panels.js';
import { G, realmMap, house, logout, enterLibrary, editProfile } from '../app.js';

// In-district HUD: player medallion + XP, compass with quest bearings, quest tracker, menu buttons, interaction prompt.
export class Hud {
  constructor({ courseId, ch, stage }) {
    this.stage = stage; this.courseId = courseId; this.ch = ch;
    const S = St.state();
    const btn = (id, ic, tip) => `<button class="hbtn" data-open="${id}" aria-label="${tip}">${icons[ic]()}<span class="tip">${tip}</span></button>`;
    this.root = el(`<div>
      <div class="hud-top">
        <button class="me" data-open="profile" aria-label="Profile">
          <span class="medal">${esc(S.profile.displayName[0] || 'S')}<small>Lv ${S.level}</small></span>
          <span style="text-align:start"><span class="nm">${esc(S.profile.displayName)}</span><span class="xp"><i style="width:0%"></i></span><span class="small muted xptxt"></span></span>
        </button>
        <div class="hud-realm" title="${esc(realmById(S.profile.major).major)}">
          ${emblem(realmById(S.profile.major), '', true)}
          <span><b>${esc(realmById(S.profile.major).name)}</b><i lang="ar" dir="rtl">${esc(realmById(S.profile.major).nameAr)}</i></span>
        </div>
        <div class="compass" aria-hidden="true"><div class="strip"></div><div class="needle"></div></div>
        <div class="hud-btns">
          ${btn('hub', 'quest', 'Mission hub')}${btn('knowledge', 'crystal', 'Knowledge map')}${btn('library', 'book', 'Course library')}${btn('planner', 'calendar', 'Exam planner')}
          ${btn('friends', 'friends', 'Friends')}${btn('leader', 'trophy', 'Leaderboards')}${btn('house', 'house', 'My house')}${btn('map', 'map', 'World map')}${btn('settings', 'gear', 'Settings')}
        </div>
      </div>
      <div class="place"><span class="small muted">${esc(courseById(courseId).code)} · ${esc(courseById(courseId).name)}</span><b>${esc(ch.name)} district</b></div>
      <div class="tracker" aria-label="Recommended missions"></div>
      <div class="prompt" style="display:none"></div>
      <div class="keyhelp">${G.input.isTouch ? 'Drag to look · Joystick to move' : 'WASD move · Shift run<span class="outdoors-only"> · Space jump</span> · Drag to look · E interact'}</div>
    </div>`);
    ui().appendChild(this.root);
    // when the district belongs to another realm, accent just the location plate
    const here = realmById(courseById(courseId).home);
    scopeRealm(this.root.querySelector('.place'), here);
    this.compass = this.root.querySelector('.compass .strip');
    this.promptEl = this.root.querySelector('.prompt');
    this.root.addEventListener('click', (e) => {
      const o = e.target.closest('[data-open]')?.dataset.open; if (!o) return;
      const map = {
        hub: () => Panels.hub(courseId, G.quests),
        knowledge: () => Panels.knowledge(courseId),
        library: () => enterLibrary(),
        planner: () => Panels.planner(courseId),
        friends: () => Panels.friends(),
        leader: () => Panels.leaderboards(courseId),
        house: () => house(),
        // the map button opens this course's realm; the College map is one step out from there
        map: () => realmMap(courseById(courseId).home),
        settings: () => Panels.settings({ onLogout: logout }),
        profile: () => editProfile(),
      };
      map[o]?.();
    });
    this.refresh(G.quests);
    this.raf = requestAnimationFrame(this.tick);
  }
  refresh(quests) {
    const S = St.state(), lp = St.levelProgress();
    this.root.querySelector('.xp i').style.width = Math.round((lp.cur / lp.need) * 100) + '%';
    this.root.querySelector('.xptxt').textContent = `${lp.cur} / ${lp.need} XP to level ${S.level + 1}`;
    this.root.querySelector('.medal').innerHTML = `${esc(S.profile.displayName[0] || 'S')}<small>Lv ${S.level}</small>`;
    this.root.querySelector('.tracker').innerHTML = (quests || []).map((q, i) => `
      <button class="tq ${q.kind}" data-q="${i}"><span class="bang">!</span><span><b>${q.restore ? 'Restore · ' : ''}${esc(conceptById(q.concept)?.name || '')}</b><span>${MISSION_NAMES[q.type]} · ${q.kind === 'main' ? 'Main mission' : 'Side mission'}</span></span></button>`).join('');
    this.root.querySelectorAll('.tq').forEach((b) => b.addEventListener('click', () => Panels.hub(this.courseId, G.quests)));
  }
  prompt(n) {
    if (!n) { this.promptEl.style.display = 'none'; return; }
    this.promptEl.style.display = '';
    const key = G.input.isTouch ? 'Use' : 'E';
    this.promptEl.innerHTML = `<kbd>${key}</kbd><span><span class="verb">${esc(n.verb)}</span> · ${esc(n.label)}</span>`;
    this.promptEl.onclick = () => n.action();
  }
  hide(h) { this.root.style.display = h ? 'none' : ''; }
  // Show another place name while the player is indoors; call with nothing to put the district back.
  setPlace(name, detail) {
    const plate = this.root.querySelector('.place');
    this.outsidePlace ??= plate.innerHTML;
    plate.innerHTML = name ? `<span class="small muted">${esc(detail)}</span><b>${esc(name)}</b>` : this.outsidePlace;
    this.root.classList.toggle('indoors', !!name);
  }
  tick = () => {
    if (!this.root.isConnected) return;
    const st = this.stage;
    if (st?.heading) {
      const hdg = st.heading();
      const px = 3.2; // pixels per degree
      let html = '';
      const marks = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
      for (let d = -90; d <= 90; d += 15) {
        const a = Math.round((hdg + d + 360) % 360);
        const off = d * px;
        html += marks[a] !== undefined ? `<span class="tick" style="left:${off}px">${marks[a]}</span>` : `<span class="tick minor" style="left:${off}px"></span>`;
      }
      for (const b of st.bearings()) {
        let rel = ((b.ang - hdg + 540) % 360) - 180;
        if (Math.abs(rel) > 88) rel = Math.sign(rel) * 88;
        html += `<span class="mk ${b.kind}" style="left:${rel * px}px">${b.kind === 'gate' ? '⚔' : '!'}</span>`;
      }
      this.compass.innerHTML = html;
    }
    this.raf = requestAnimationFrame(this.tick);
  };
}
