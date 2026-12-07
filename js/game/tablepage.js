// The table: a game in progress, one screen tall. The game itself is
// session.js; this page takes its events a beat at a time, draws the table
// after each (tableview.js), offers the hero's actions, and keeps the game
// saved so that a reload carries on from the same moment.
//
// A beat is the events shown together (results.js, together): one opponent's
// action, a new street, the deal with its blinds. With pace "Auto" a beat
// follows the last by itself until it is the hero's turn; with "Step" each
// waits for Next. Nothing moves on past the end of a hand without a tap.
import { h, fill } from '../dom.js';
import { ICON, segmented } from '../components.js';
import { go } from '../nav.js';
import { loadData, restoreGame, HERO } from './session.js';
import { drawTable } from './tableview.js';
import * as saved from './saved.js';
import { chips, sayEvent, endWords, winnersOf, together, handsToRise, scaleSchedule, chipLine, usualRaise } from './results.js';

const BEAT_MS = 700;
// After Next or Next hand turns into other buttons, taps are ignored for this long:
// a second tap meant for Next must not fold, call or raise, nor skip past a result.
const GUARD_MS = 400;
// Hands the opponents play per slice once the hero is out, so the page never stands still.
const SLICE_HANDS = 3;
const MENU_ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>';

/** The line a finished or abandoned game leaves in the list, and the rest kept with it. */
/**
 * A game in progress that can no longer be put back together (its save is of
 * an older kind, or damaged): filed as abandoned with what is known of it.
 */
export function fileBroken(kept) {
  const setup = kept.setup || {};
  saved.fileGame(
    { id: kept.id, date: Date.now(), players: setup.players, preset: setup.preset, stack: setup.stack, hands: kept.hand || 0, place: null, abandoned: true, chips: 0, ended: kept.chips || 0, peak: 0 },
    { setup, names: kept.names || {}, opponents: [], records: [] });
  saved.clearCurrent();
  saved.setNotice('The game you were playing could not be opened after an update to the app. It is in your past games, marked abandoned.');
}

export function gameToFile(kept, game, { abandoned = false } = {}) {
  const summary = game.summary({ reveal: true });
  const line = {
    id: kept.id, date: Date.now(), players: kept.setup.players, preset: kept.setup.preset, stack: kept.setup.stack,
    hands: summary.hands, place: abandoned ? null : summary.place, abandoned, chips: abandoned ? 0 : summary.heroChips - kept.setup.stack,
    ended: summary.heroChips, peak: 0,
  };
  const rest = {
    setup: kept.setup, names: kept.names,
    opponents: summary.opponents.map((o) => ({ id: o.id, name: kept.names[o.id], kind: o.kind, description: o.description, place: o.place })),
    // the hands the hero was dealt; what the others played afterwards is not kept
    records: game.history.filter((r) => r.players.some((p) => p.id === HERO)),
  };
  line.peak = Math.max(...chipLine(rest.records, kept.setup.stack));
  return { line, rest };
}

export function tablePage(root) {
  const kept = saved.current();
  if (!kept) {
    // replaced, not added: the back button must not come back here to be sent on again
    location.replace('#game');
    return null;
  }
  const names = kept.names;
  const rises = scaleSchedule(kept.setup.sb, kept.setup.bb, kept.setup.rise);
  let game = null;
  let opts = saved.options();
  let line = kept.line || '';
  let raising = null; // { type, min, max, amount } while the raise row is open
  let sheet = false;
  let acted = null; // the seat whose action was just shown
  let timer = null;
  let gone = false;
  let unsaved = false; // the browser would not take the last save
  let finishing = false; // the opponents are playing on for the places
  let panel = ''; // what the controls last were: 'wait', 'act' (the hero's buttons) or 'result'
  let guardUntil = 0;

  const title = h('div', { class: 'gplay__title' });
  const stage = h('div', { class: 'gplay__stage' });
  const said = h('p', { class: 'gplay__line', 'aria-live': 'polite' });
  const controls = h('div', { class: 'gplay__controls' });
  const layer = h('div', { class: 'gsheet', hidden: true });
  const menu = h('button', { type: 'button', class: 'gplay__menu', 'aria-label': 'Options', html: MENU_ICON, onclick: () => openSheet() });
  root.replaceChildren(h('div', { class: 'frame round gplay' },
    h('header', { class: 'round__top' },
      h('a', { class: 'round__close', href: '#game', 'aria-label': 'Leave the table', html: ICON.close }),
      title,
      menu),
    stage,
    h('div', { class: 'gplay__foot' }, said, controls),
    layer));
  fill(title, h('b', null, 'Dealing…'));

  const view = () => game.view();
  // Opponents are acting, or the next hand is to be dealt: nothing is asked of the hero.
  const running = (v) => !v.heroToAct && !v.result && !v.over;

  function keep() {
    const v = view();
    const hero = v.players.find((p) => p.hero);
    unsaved = !saved.saveCurrent({ ...kept, hand: v.hand, chips: hero ? hero.stack : 0, line, save: game.save() });
  }

  // Takes the next beat of events.
  function take() {
    let e = game.next();
    acted = e.type === 'action' ? e.id : null;
    const say = (event) => {
      if (event.type === 'deal') line = '';
      else { const words = sayEvent(event, names); if (words) line = words; }
    };
    say(e);
    while (together(e, game.peek())) { e = game.next(); say(e); if (e.type === 'action') acted = e.id; }
  }
  function beat() {
    take();
    settle();
  }
  // Runs the action on to the hero's turn or the end of the hand, at once.
  function hurry() {
    while (running(view())) take();
    settle();
  }
  function settle() {
    keep();
    render();
  }
  function schedule() {
    clearTimeout(timer);
    if (gone || sheet || finishing || opts.pace !== 'auto' || !running(view())) return;
    timer = setTimeout(beat, BEAT_MS);
  }

  function act(action) {
    raising = null;
    game.act(action);
    beat();
  }

  // The game is over. If the hero went out with others still playing, they
  // play on for the places a few hands at a time; then the game is filed, once.
  function finish() {
    if (finishing) return;
    finishing = true;
    clearTimeout(timer);
    if (!game.over) { game.next(); keep(); } // the gameEnd event; a reload from here comes back to this
    render();
    const slice = () => {
      if (gone) return;
      let done = true;
      try { done = game.playOutSome(SLICE_HANDS); } catch { /* the places stay as far as they are known */ }
      if (!done) { timer = setTimeout(slice, 0); return; }
      const { line: listed, rest } = gameToFile(kept, game);
      saved.fileGame(listed, rest);
      saved.clearCurrent();
      gone = true;
      go(`game-over/${kept.id}`);
    };
    timer = setTimeout(slice, 30);
  }

  // ---- The options sheet. It takes a step of history, so the phone's back button closes it.

  function openSheet() {
    if (sheet) return;
    sheet = true;
    try { history.pushState({ sheet: true }, ''); } catch { /* it still opens and closes by its buttons */ }
    render();
    const first = layer.querySelector('input, button');
    if (first) first.focus();
  }
  function closeSheet() {
    if (!sheet) return;
    if (history.state && history.state.sheet) history.back(); // comes round to sheetGone
    else sheetGone();
  }
  function sheetGone() {
    if (!sheet) return;
    sheet = false;
    render();
    menu.focus();
  }
  const onKey = (e) => { if (e.key === 'Escape' && sheet) closeSheet(); };
  window.addEventListener('popstate', sheetGone);
  document.addEventListener('keydown', onKey);

  // ---- Drawing

  function topLine(v) {
    const rise = handsToRise(rises, v.hand);
    const note = unsaved ? 'This game is not being saved: storage is full'
      : saved.storageBlocked() ? 'This game is not being saved: this browser blocks storage'
        : v.blindsUp ? `Blinds are now ${chips(v.sb)}/${chips(v.bb)}`
          : rise !== null && rise <= 3 ? (rise === 1 ? 'Blinds go up next hand' : `Blinds up in ${rise} hands`) : '';
    const blinds = `${chips(v.sb)}/${chips(v.bb)}`;
    // long blinds drop the word, so the title stays on one line
    fill(title, h('b', null, `Hand ${v.hand} · ${blinds.length > 9 ? '' : 'Blinds '}${blinds}`), note ? h('span', null, note) : null);
  }

  function table(v) {
    const open = opts.cards ? game.view({ reveal: true }) : null;
    const cards = {};
    if (open) for (const p of open.players) if (!p.hero && p.cards) cards[p.id] = p.cards;
    const chance = {};
    let chanceNote = 'against random hands';
    if (opts.chance && !v.result) {
      // with their cards on the table the chance is the real one
      const real = opts.cards ? game.trueEquity() : null;
      const random = real ? null : game.heroEquity();
      if (real) { chance[HERO] = `${Math.round(real[HERO] * 100)}%`; chanceNote = 'against their cards'; }
      else if (random) chance[HERO] = `${Math.round(random.equity * 100)}%`;
    }
    const won = {};
    if (v.result) for (const w of winnersOf(v.result)) won[w.id] = w.amount;
    const el = drawTable(v, { names, players: kept.setup.players, cards, chance, chanceNote, toAct: v.result ? null : game.toAct(), won, acted });
    acted = null; // the chip pops in once, not on every redraw
    if (running(v) && v.hand > 0) {
      el.classList.add('gtable--running');
      el.addEventListener('click', hurry);
    }
    return el;
  }

  const button = (label, onclick, cls = 'btn--quiet') => h('button', { type: 'button', class: `btn ${cls}`, onclick }, label);
  // The hero's buttons: a tap too soon after Next became them does nothing.
  const guarded = (fn) => () => { if (Date.now() >= guardUntil) fn(); };
  const empty = (label) => h('button', { type: 'button', class: 'btn btn--quiet', disabled: true }, label);
  // Three places, always: Fold, Check or Call, Bet or Raise. A Next-type button takes the right-hand one.
  const slots = (...three) => h('div', { class: 'actions gslots' }, three);
  const gap = () => h('span', { class: 'gslots__gap', 'aria-hidden': 'true' });

  function heroControls(v) {
    const legal = v.legal;
    const find = (type) => legal.actions.find((a) => a.type === type);
    const size = find('bet') || find('raise');
    if (raising) {
      const set = (amount) => { raising.amount = Math.max(raising.min, Math.min(raising.max, amount)); render(); };
      const label = raising.amount === raising.max ? `All-in ${chips(raising.amount)}` : `${raising.type === 'bet' ? 'Bet' : 'Raise to'} ${chips(raising.amount)}`;
      const usual = usualRaise(v, size);
      const choice = (amount, text) => h('button', { type: 'button', class: amount === raising.amount ? 'gsize__preset is-on' : 'gsize__preset', onclick: () => set(amount) }, text);
      const preset = (name, text) => choice(size.presets.find((p) => p.name === name).amount, text);
      return [
        h('div', { class: 'gsize__presets', role: 'group', 'aria-label': 'Sizes' },
          preset('min', 'Min'), v.street === 0 ? choice(usual, '3x') : preset('half', '1/2 pot'), preset('pot', 'Pot'), preset('allin', 'All-in')),
        h('div', { class: 'gsize__row' },
          h('button', { type: 'button', class: 'btn btn--quiet gsize__back', onclick: () => { raising = null; render(); } }, 'Back'),
          h('button', { type: 'button', class: 'btn btn--quiet gsize__step', 'aria-label': `Less: ${chips(v.bb)} fewer`, disabled: raising.amount <= raising.min, onclick: () => set(raising.amount - v.bb) }, '−'),
          h('button', { type: 'button', class: 'btn btn--primary gsize__go', onclick: guarded(() => act({ type: raising.type, amount: raising.amount })) }, label),
          h('button', { type: 'button', class: 'btn btn--quiet gsize__step', 'aria-label': `More: ${chips(v.bb)} more`, disabled: raising.amount >= raising.max, onclick: () => set(raising.amount + v.bb) }, '+')),
      ];
    }
    const call = find('call');
    const openSize = guarded(() => {
      raising = { type: size.type, min: size.min, max: size.max, amount: usualRaise(v, size) };
      guardUntil = Date.now() + GUARD_MS; // the size row's buttons sit where Raise was
      render();
    });
    return slots(
      find('fold') ? button('Fold', guarded(() => act({ type: 'fold' }))) : empty('Fold'),
      call ? button(`Call ${chips(call.amount)}`, guarded(() => act({ type: 'call' })))
        : find('check') ? button('Check', guarded(() => act({ type: 'check' }))) : empty('Check'),
      size ? button(size.min === size.max ? `All-in ${chips(size.max)}` : size.type === 'bet' ? 'Bet' : 'Raise', openSize, 'btn--primary')
        : empty(call ? 'Raise' : 'Bet'));
  }

  function resultPanel(v) {
    const me = v.players.find((p) => p.hero);
    const { headline, lines } = endWords(v.result, names, kept.setup.players, !!(me && me.folded));
    const last = game.peek() === 'gameEnd' || game.over;
    return [
      h('div', { class: 'gresult', tabindex: '0' },
        h('p', { class: 'gresult__head' }, headline),
        lines.map((text) => h('p', { class: 'gresult__line' }, text))),
      finishing ? h('p', { class: 'gplay__hint', role: 'status' }, 'Working out the final places…')
        // the end of the game leads to no more buttons, so it may be wide; Next hand keeps to the right
        : last ? h('div', { class: 'actions' }, button('See how you finished', guarded(finish), 'btn--primary'))
          : slots(gap(), gap(), button('Next hand', guarded(beat), 'btn--primary')),
    ];
  }

  function waitingControls(v) {
    const hero = v.players.find((p) => p.hero);
    const folded = hero && hero.folded;
    if (opts.pace !== 'step' && !folded) return h('p', { class: 'gplay__hint' }, 'Tap the table to skip ahead.');
    // Skip leads only to the result, never to the hero's buttons
    return h('div', { class: 'actions gslots' },
      folded ? h('button', { type: 'button', class: 'btn btn--primary gslots__two', onclick: hurry }, 'Skip to the result') : [gap(), gap()],
      opts.pace === 'step' ? button('Next', beat, folded ? 'btn--quiet' : 'btn--primary') : gap());
  }

  function optionsSheet() {
    const set = (name, value) => { saved.setOption(name, value); opts = saved.options(); render(); };
    const check = (name, label, note) => h('label', { class: 'gopt' },
      h('input', { type: 'checkbox', checked: opts[name], onchange: (e) => set(name, e.target.checked) }),
      h('span', { class: 'gopt__text' }, h('b', null, label), note ? h('small', null, note) : null));
    return [
      h('div', { class: 'gsheet__back', onclick: closeSheet }),
      h('div', { class: 'gsheet__panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Options' },
        h('h2', { class: 'h2' }, 'Options'),
        check('chance', 'Show my chance to win', opts.cards ? 'Against their cards, beside yours.' : 'Against random hands, beside your cards.'),
        check('cards', 'Show their cards', 'The other players’ cards, face up.'),
        h('div', { class: 'gopt gopt--pace' },
          h('span', { class: 'gopt__text' }, h('b', null, 'Pace'), h('small', null, opts.pace === 'auto' ? 'The others act by themselves.' : 'Each action waits for Next.')),
          segmented([{ value: 'auto', label: 'Auto' }, { value: 'step', label: 'Step' }], opts.pace, (value) => set('pace', value), 'Pace')),
        h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn btn--primary', onclick: closeSheet }, 'Done')),
        h('a', { class: 'linkbtn', href: '#game' }, 'Leave the table (the game is kept)')),
    ];
  }

  function render() {
    if (gone) return;
    const v = view();
    if (!v.heroToAct) raising = null;
    topLine(v);
    fill(stage, table(v));
    // at the end of a hand the action that ended it stays in words above the result
    said.textContent = line || (v.heroToAct ? 'Your turn.' : '');
    // New buttons under the finger: a tap already on its way (the second of a double tap on Next) is not for them.
    const now = v.result ? 'result' : v.heroToAct ? 'act' : 'wait';
    if (now !== 'wait' && panel && panel !== now) guardUntil = Date.now() + GUARD_MS;
    panel = now;
    fill(controls, v.result ? resultPanel(v) : v.heroToAct ? heroControls(v) : waitingControls(v));
    layer.hidden = !sheet;
    fill(layer, sheet ? optionsSheet() : null);
    schedule();
  }

  // The game's code and tables are fetched; a failure says so and can be tried again.
  function start() {
    fill(controls, null);
    said.textContent = '';
    loadData().then(() => {
      if (gone) return;
      try {
        game = restoreGame(kept.save);
        game.view();
      } catch {
        // a save this version cannot play back: the game is filed, never left to block the page
        gone = true;
        fileBroken(kept);
        location.replace('#game');
        return;
      }
      // A game whose last event was taken but never filed (the page closed at that moment).
      if (game.over) { render(); finish(); return; }
      if (view().hand === 0) beat(); else render();
    }, () => {
      if (gone) return;
      fill(title, h('b', null, 'Play a full game'));
      said.textContent = 'The game could not be loaded. Check your connection.';
      fill(controls, h('div', { class: 'actions' }, button('Try again', start, 'btn--primary')));
    });
  }
  start();

  return () => {
    gone = true;
    clearTimeout(timer);
    window.removeEventListener('popstate', sheetGone);
    document.removeEventListener('keydown', onKey);
  };
}
