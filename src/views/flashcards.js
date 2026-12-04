import { h, shuffle } from '../lib/ui.js';
import { content, loadCardState, saveCardState, saveScore } from '../lib/data.js';

// Anki-style spaced repetition (SM-2 family): Again / Hard / Good / Easy.
const DAY = 86400000;
function schedule(st, grade) {
  let { ease = 2.5, interval_days: iv = 0, reps = 0, lapses = 0 } = st || {};
  let dueMs;
  if (grade === 0) { lapses++; reps = 0; iv = 0; ease = Math.max(1.3, ease - 0.2); dueMs = 60 * 1000; }
  else {
    if (reps === 0) iv = grade === 3 ? 4 : 1;
    else if (reps === 1) iv = grade === 1 ? 2 : grade === 3 ? 7 : 3;
    else iv = Math.round(iv * (grade === 1 ? 1.2 : grade === 3 ? ease * 1.3 : ease));
    ease = Math.max(1.3, ease + (grade === 1 ? -0.15 : grade === 3 ? 0.15 : 0)); reps++; dueMs = iv * DAY;
  }
  return { ease: +ease.toFixed(2), interval_days: iv, reps, lapses, due_at: new Date(Date.now() + dueMs).toISOString() };
}
const label = (st, g) => { const n = schedule(st, g); return g === 0 ? '< 1 min' : n.interval_days === 1 ? '1 day' : `${n.interval_days} days`; };

export default async function (root) {
  const [{ cards }, state] = await Promise.all([content('data/flashcards.json'), loadCardState().catch(() => ({}))]);
  const decks = ['All decks', ...new Set(cards.map((c) => c.deck))];
  let deck = 'All decks'; let queue = []; let cur = null; let reviewed = 0, correct = 0; let flipped = false;
  const page = h('div', { class: 'page' }); root.append(page);
  const deckList = h('div', { class: 'decks' }); const area = h('div', { style: 'margin-top:20px;max-width:760px' });
  page.append(h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, 'Flashcards'), h('p', {}, 'Cards you miss come back sooner; cards you know wait longer. Space: flip. 1-4: grade.'))), deckList, area);

  const dueIn = (d) => cards.filter((c) => (d === 'All decks' || c.deck === d) && (!state[c.id] || new Date(state[c.id].due_at) <= new Date()));
  function renderDecks() {
    deckList.replaceChildren(...decks.map((d) => { const due = dueIn(d).length; const total = d === 'All decks' ? cards.length : cards.filter((c) => c.deck === d).length;
      return h('button', { class: 'deck-row', 'aria-pressed': String(d === deck), onclick: () => { deck = d; build(); } }, d, h('small', {}, `${due} due · ${total}`)); }));
  }
  function build() {
    const due = dueIn(deck);
    const fresh = shuffle(due.filter((c) => !state[c.id])).slice(0, 20); const old = due.filter((c) => state[c.id]).sort((a, b) => new Date(state[a.id].due_at) - new Date(state[b.id].due_at));
    queue = [...old, ...fresh]; renderDecks(); next();
  }
  function next() {
    cur = queue.shift(); flipped = false;
    if (!cur) return finish();
    const front = h('div', { class: 'fface' }, h('div', { class: 'deck' }, cur.deck), h('div', { class: 'q' }, cur.front), h('div', { class: 'deck' }, 'Tap to flip'));
    const back = h('div', { class: 'fface back' }, h('div', { class: 'deck' }, cur.front), h('div', { class: 'a' }, cur.back));
    const card = h('div', { class: 'fcard', role: 'button', tabindex: '0', 'aria-label': `Flashcard: ${cur.front}. Press space to flip.`, onclick: flip }, front, back);
    const grades = h('div', { class: 'grades', hidden: true }, ['Again', 'Hard', 'Good', 'Easy'].map((g, k) => h('button', { class: k === 0 ? 'again' : '', onclick: () => grade(k) }, g, h('small', {}, label(state[cur.id], k)))));
    area.replaceChildren(h('div', { class: 'scoreline', style: 'margin-bottom:10px' }, h('span', {}, `${queue.length + 1} left in this session`), h('span', {}, `${reviewed} reviewed`)), h('div', { class: 'card-stage' }, card), grades);
    function flip() { flipped = !flipped; card.classList.toggle('flipped', flipped); grades.hidden = !flipped; }
    area._flip = flip;
  }
  async function grade(g) {
    const st = schedule(state[cur.id], g); state[cur.id] = st; reviewed++; if (g >= 2) correct++;
    if (g === 0) queue.splice(Math.min(3, queue.length), 0, cur);
    saveCardState(cur.id, st).catch(() => {});
    renderDecks(); next();
  }
  async function finish() {
    const msg = h('div', { role: 'status' });
    area.replaceChildren(h('div', { class: 'panel' }, h('h2', {}, reviewed ? 'Session done' : 'Nothing due in this deck'), h('p', {}, reviewed ? `${reviewed} reviews, ${correct} marked Good or Easy. Cards come back when they’re due.` : 'Pick another deck, or come back later when cards are due.'), msg,
      h('button', { class: 'btn secondary', onclick: () => { const all = cards.filter((c) => deck === 'All decks' || c.deck === deck); queue = shuffle(all).slice(0, 20); reviewed = 0; correct = 0; next(); } }, 'Cram 20 cards anyway')));
    if (reviewed) {
      const pts = Math.min(100, correct * 2);
      try { await saveScore({ activity: 'flashcards', points: pts, correct, total: reviewed }); msg.className = 'msg-good'; msg.textContent = `${pts} points added to your total.`; }
      catch (err) { msg.className = 'msg-error'; msg.textContent = `Your score didn’t save: ${err.message}`; }
      reviewed = 0; correct = 0;
    }
  }
  const onKey = (e) => {
    if (!cur || e.target.closest('input,textarea')) return;
    if (e.code === 'Space') { e.preventDefault(); area._flip?.(); }
    else if (['1', '2', '3', '4'].includes(e.key) && area.querySelector('.grades:not([hidden])')) grade(Number(e.key) - 1);
  };
  document.addEventListener('keydown', onKey);
  build();
  return () => document.removeEventListener('keydown', onKey);
}
