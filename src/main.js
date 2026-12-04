import './styles.css';
import { initAuth, onAuth, me, signOut, DEMO, inRecovery } from './lib/data.js';
import { h, icons, logo, dayBadge } from './lib/ui.js';

const routes = {
  '': () => import('./views/home.js'),
  placement: () => import('./views/placement.js'),
  strips: () => import('./views/strips.js'),
  twelve: () => import('./views/twelve.js'),
  cards: () => import('./views/flashcards.js'),
  leaderboard: () => import('./views/leaderboard.js'),
  credits: () => import('./views/credits.js'),
  guide: () => import('./views/guide.js'),
  reset: () => import('./views/reset.js'),
};
const NAV = [
  ['', 'Home', icons.home], ['placement', 'Placement', icons.body], ['strips', 'Rhythm strips', icons.strip],
  ['twelve', '12-lead', icons.twelve], ['cards', 'Flashcards', icons.cards], ['leaderboard', 'Leaderboard', icons.trophy],
];

const app = document.getElementById('app');
let cleanup = null;

function current() { return (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]) || ''; }

function shell(route) {
  const p = me();
  const link = (r, label, icon, cls) => h('a', { class: cls, href: `#/${r}`, 'aria-current': r === route ? 'page' : null, html: `${icon}<span>${label}</span>` });
  const rail = h('nav', { class: 'rail', 'aria-label': 'Main' },
    h('a', { class: 'brand', href: '#/', html: `${logo}<span>EKG Study</span>` }),
    NAV.map(([r, l, i]) => link(r, l, i, 'nav-link')),
    link('guide', 'Placement guide', icons.guide, 'nav-link'),
    link('credits', 'Sources', icons.info, 'nav-link'),
    h('div', { class: 'rail-foot' },
      h('div', { class: 'who' }, h('strong', {}, p.display_name), dayBadge(p.class_day)),
      DEMO ? h('div', { class: 'note', style: 'margin-bottom:8px' }, 'Demo mode: progress stays in this browser.') : null,
      h('button', { onclick: () => signOut() }, 'Sign out')));
  const tabbar = h('nav', { class: 'tabbar', 'aria-label': 'Main' }, NAV.map(([r, l, i]) => link(r, l.split(' ')[0], i, '')));
  const main = h('main', { id: 'main' });
  return { root: h('div', { class: 'shell' }, rail, h('div', {}, main, tabbar)), main };
}

let gen = 0;
async function render() {
  const my = ++gen;
  if (cleanup) { try { cleanup(); } catch { /* ignore */ } cleanup = null; }
  const route = current();
  app.replaceChildren();
  if (route === 'reset' || inRecovery()) { const v = await routes.reset(); if (my !== gen) return; cleanup = await v.default(app) || null; return; }
  if (!me()) { const v = await import('./views/auth.js'); if (my !== gen) return; cleanup = await v.default(app) || null; return; }
  const { root, main } = shell(route);
  app.append(root);
  const load = routes[route] || routes[''];
  try { const v = await load(); if (my !== gen) return; cleanup = await v.default(main) || null; }
  catch (err) { console.error(err); main.append(h('div', { class: 'page' }, h('div', { class: 'msg-error' }, `This page didn't load: ${err.message}. Refresh to try again.`))); }
  main.focus?.();
}

window.addEventListener('hashchange', render);
onAuth(() => render());
initAuth().catch((err) => { app.append(h('div', { class: 'msg-error', style: 'margin:24px' }, `Can't reach the account server: ${err.message}`)); });
