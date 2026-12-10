import './portal.css';
import { el, ui } from '../ui/dom.js';
import * as St from '../state.js';
import { portalStore, unreadNotices } from './portal-store.js';
import { icon } from './portal-ui.js';
import { curriculumPage } from './curriculum-page.js';
import { materialPage } from './material-page.js';
import { staffPage } from './staff-page.js';
import { reportsPage } from './reports-page.js';
import { monitoringPage } from './monitoring-page.js';
import { reviewPage } from './review-page.js';
import { addMaterialPage } from './add-material-page.js';
import { staffProfilePage } from './staff-profile-page.js';

/* The Admin and Instructor portal (FR15): the side menu and the page area.
   Each page is a function that draws itself into the page area. Mock data, no backend. */

const ADMIN_PAGES = [
  { id: 'curriculum', name: 'Curriculum', icon: 'book', draw: curriculumPage },
  { id: 'material', name: 'Course material', icon: 'upload', draw: materialPage },
  { id: 'staff', name: 'Staff accounts', icon: 'friends', draw: staffPage },
  { id: 'reports', name: 'Reports & flags', icon: 'flag', draw: reportsPage },
  { id: 'monitoring', name: 'Monitoring', icon: 'gear', draw: monitoringPage },
];
const INSTRUCTOR_PAGES = [
  { id: 'review', name: 'Review material', icon: 'quest', draw: reviewPage },
  { id: 'add', name: 'Add material', icon: 'upload', draw: addMaterialPage },
];
const PROFILE_PAGE = { id: 'profile', name: 'My profile', icon: 'person', draw: staffProfilePage };

// the small number shown next to a menu entry
const BADGE = {
  material: () => unreadNotices().length,
  review: () => portalStore().material.filter((m) => m.status === 'waiting').length,
};

function menuHtml(pages, current) {
  return pages.map((page) => {
    const count = BADGE[page.id]?.() || 0;
    return `<button type="button" data-page="${page.id}" title="${page.name}" ${page === current ? 'aria-current="page"' : ''}>${icon(page.icon, 20)}
      <span>${page.name}</span>${count ? `<b class="n" aria-label="${count} new">${count}</b>` : ''}</button>`;
  }).join('');
}

export function openPortal(role, { onSignOut }) {
  const pages = [...(role === 'admin' ? ADMIN_PAGES : INSTRUCTOR_PAGES), PROFILE_PAGE];
  let current = pages[0];
  const root = el(`<div class="portal">
    <aside class="p-side"><div class="p-brand"><i></i><span>Crystal Realms</span></div><div class="p-role"></div>
      <nav aria-label="Portal pages"></nav>
      <div class="foot"><button type="button" data-sign-out title="Sign out">${icon('door2')}<span>Sign out</span></button></div></aside>
    <main class="p-main"><p class="p-flash" role="status"></p><div class="p-page"></div></main></div>`);
  ui().appendChild(root);
  const flash = root.querySelector('.p-flash');

  // Draws the menu and the current page again. A message, when given, is shown above the page.
  function draw(message = '') {
    root.querySelector('.p-role').textContent = `${role === 'admin' ? 'Admin' : 'Instructor'} · ${St.account()?.name || ''}`;
    current.draw(root.querySelector('.p-page'), { refresh: draw });
    root.querySelector('nav').innerHTML = menuHtml(pages, current);
    flash.textContent = message;
  }

  root.querySelector('nav').addEventListener('click', (event) => {
    const button = event.target.closest('[data-page]');
    if (!button) return;
    current = pages.find((page) => page.id === button.dataset.page);
    root.querySelector('.p-main').scrollTop = 0;
    draw();
  });
  root.querySelector('[data-sign-out]').onclick = () => { root.remove(); onSignOut(); };
  draw();
}
