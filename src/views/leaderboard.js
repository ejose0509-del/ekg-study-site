import { h, dayBadge } from '../lib/ui.js';
import { leaderboard, me } from '../lib/data.js';

export default async function (root) {
  let period = 'week', filter = 'all';
  const page = h('div', { class: 'page' }); root.append(page);
  const periodSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Time period' });
  const filterSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Class' });
  const body = h('div', {});
  page.append(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Leaderboard'), h('p', {}, 'Points from every activity. The week resets Monday.')), h('div', { style: 'display:flex;gap:10px;flex-wrap:wrap' }, periodSeg, filterSeg)), body);
  async function render() {
    periodSeg.replaceChildren(...[['week', 'This week'], ['all', 'All time']].map(([k, l]) => h('button', { 'aria-pressed': String(k === period), onclick: () => { period = k; render(); } }, l)));
    filterSeg.replaceChildren(...[['all', 'Everyone'], ['yellow', 'Yellow Day'], ['blue', 'Blue Day']].map(([k, l]) => h('button', { 'aria-pressed': String(k === filter), onclick: () => { filter = k; render(); } }, l)));
    body.replaceChildren(h('div', { class: 'note' }, 'Loading…'));
    let rows;
    try { rows = await leaderboard(period); } catch (err) { body.replaceChildren(h('div', { class: 'msg-error' }, `The leaderboard didn’t load: ${err.message}`)); return; }
    const sum = (d) => rows.filter((r) => r.class_day === d).reduce((a, r) => a + Number(r.points), 0);
    const y = sum('yellow'), b = sum('blue'); const pct = y + b ? (y / (y + b)) * 100 : 50;
    const versus = h('div', { class: 'versus', style: 'margin-bottom:20px' },
      h('div', { class: 'side-y' }, h('div', {}, 'Yellow Day'), h('div', { class: 'big' }, y.toLocaleString())),
      h('div', { class: 'vs' }, 'vs'),
      h('div', { class: 'side-b' }, h('div', {}, 'Blue Day'), h('div', { class: 'big' }, b.toLocaleString())));
    const meter = h('div', { class: 'meter', role: 'img', 'aria-label': `Yellow Day has ${Math.round(pct)}% of the points` }, h('i', { style: `width:${pct}%` }));
    const list = rows.filter((r) => filter === 'all' || r.class_day === filter);
    const mine = me()?.id;
    const table = list.length ? h('table', { class: 'board' }, h('thead', {}, h('tr', {}, h('th', {}, 'Rank'), h('th', {}, 'Name'), h('th', {}, 'Class'), h('th', { style: 'text-align:right' }, 'Points'))),
      h('tbody', {}, list.map((r, k) => h('tr', { class: r.user_id === mine ? 'me' : '' }, h('td', { class: 'rank' }, k + 1), h('td', {}, r.display_name, r.user_id === mine ? ' (you)' : ''), h('td', {}, dayBadge(r.class_day)), h('td', { class: 'pts' }, Number(r.points).toLocaleString())))))
      : h('div', { class: 'note' }, 'No points yet this week. Finish any activity to get on the board.');
    body.replaceChildren(h('div', {}, versus, meter), h('div', { class: 'panel', style: 'margin-top:20px;padding:6px 10px' }, table));
  }
  render();
}
