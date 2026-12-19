// The game's pages other than the table: the set-up (with the game in
// progress and the past games), a finished game, and the review of one hand.
import { h, fill, shuffle } from '../dom.js';
import { shell, segmented, cardRow, ICON } from '../components.js';
import { go } from '../nav.js';
import { loadData, createGame, restoreGame, replay, newView, applyEvent, trueChances } from './session.js';
import { HERO } from './hand.js';
import { freshSeed } from './rng.js';
import { drawTable } from './tableview.js';
import { tablePage, gameToFile, fileBroken } from './tablepage.js';
import * as saved from './saved.js';
import { winningCards } from './winning.js';
import { currentDecision, decisionsOf, gameCounts, accuracy, goodCounts } from './advisor.js';
import { advisorLine, whyPanel, mistakeHead, countsLine, countsRest, accuracyText } from './advisorview.js';
import { chosenPlayers } from '../players.js';
import {
  NAMES, TABLES, tableName, DEFAULT_SETUP, OLD_AMOUNTS, checkSetup, gameOptions, chips, signed, dayWords, ordinal,
  finishWords, finishShort, chipsShort, totals, handLines, chipLine, sayEvent, endWords, winnersOf, together,
} from './results.js';

export { tablePage };

const plural = (n, one, many = `${one}s`) => `${chips(n)} ${n === 1 ? one : many}`;
const SUIT_WORD = { s: 'spades', h: 'hearts', d: 'diamonds', c: 'clubs' };
const smallCards = (cards) => cardRow(cards, { cls: 'gmini', label: cards.map((c) => `${c[0]} of ${SUIT_WORD[c[1]]}`).join(', ') });

// ---- Set-up

// The form as it stands, kept while the app is open so that a redraw loses nothing.
let draft = null;
const STACKS = [100, 200, 400];

/** Starts a game with these settings and opens the table. */
async function deal(setup) {
  try {
    await loadData();
  } catch {
    throw new Error('The game could not be loaded. Check your connection and try again.');
  }
  const seed = freshSeed();
  const game = createGame(gameOptions(setup, seed));
  const ids = game.summary().opponents.map((o) => o.id);
  const picked = shuffle(NAMES);
  const names = Object.fromEntries(ids.map((id, k) => [id, picked[k]]));
  saved.saveSetup(setup);
  const kept = saved.saveCurrent({ id: Date.now().toString(36), started: Date.now(), setup, names, hand: 0, chips: setup.stack, save: game.save() });
  if (!kept) throw new Error('This browser has no room left to keep a game. Delete past games (at the bottom of this page) and try again.');
  go('game-table');
}

let deleting = false;

// The advisor's count of a past game: the one saved on its line when it was filed. A game
// filed before the advisor has none, and is not judged here: that would be paid on every opening.
const countsOf = (line) => goodCounts(line.adv);
// A finished game judged from its hands, once a visit: the game-over page comes back after each hand reviewed.
const judgedGames = new Map();

const TREND_GAMES = 30;
// One small line chart of the trend: a value for each game, oldest on the left.
function trendChart({ values, max, base, baseLabel, topLabel, label, say }) {
  const W = 328, H = 92, left = 4, right = 30, top = 14, bottom = 8;
  const x = (k) => left + (W - left - right) * (values.length > 1 ? k / (values.length - 1) : 0.5);
  const y = (v) => top + (H - top - bottom) * (1 - v / max);
  const points = values.map((v, k) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = values[values.length - 1];
  const dots = values.map((v, k) => `<circle class="${k === values.length - 1 ? 'gchart__dot' : 'gtrend__dot'}" cx="${x(k).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${k === values.length - 1 ? 4 : 2.5}"><title>${say(v, k)}</title></circle>`).join('');
  return h('div', { class: 'gtrend__chart', html: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">
    <line class="gchart__zero" x1="${left}" x2="${W - right}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}"/>
    ${base == null ? '' : `<line class="gchart__base" x1="${left}" x2="${W - right}" y1="${y(base).toFixed(1)}" y2="${y(base).toFixed(1)}"/>`}
    ${topLabel ? `<line class="gchart__top" x1="${left}" x2="${W - right}" y1="${y(max).toFixed(1)}" y2="${y(max).toFixed(1)}"/>` : ''}
    <polyline class="gchart__line" points="${points}"/>${dots}
    ${topLabel ? `<text class="gchart__label" x="${left}" y="10">${topLabel}</text>` : ''}
    ${baseLabel ? `<text class="gchart__label" x="${W - right + 4}" y="${(y(base) + 4).toFixed(1)}">${baseLabel}</text>` : ''}
    <text class="gchart__label gtrend__last" x="${W - right + 4}" y="${Math.max(10, Math.min(H - 2, y(last) + 4)).toFixed(1)}">${base != null && Math.abs(y(last) - y(base)) < 11 ? '' : say(last, values.length - 1, true)}</text></svg>` });
}

// How the games went, one after another: the share of moves by the book, and the chips at the end.
function trend(lines) {
  const games = lines.map((g) => ({ g, counts: countsOf(g) })).filter((x) => accuracy(x.counts) != null).slice(0, TREND_GAMES).reverse();
  if (games.length < 2) return null;
  const share = games.map((x) => Math.round(accuracy(x.counts) * 100));
  // chips at the end, in starting stacks: games of different sizes share one scale
  const ended = games.map((x) => (x.g.ended ?? x.g.stack + x.g.chips) / x.g.stack);
  const times = (v) => `${Number(v.toFixed(1))}x`;
  const n = games.length;
  return h('figure', { class: 'gtrend' },
    h('h3', { class: 'gtrend__title' }, 'By the book'),
    trendChart({ values: share, max: 100, base: null, topLabel: '100%', label: `Moves by the book in your last ${n} games, oldest first: ${share.map((v) => `${v}%`).join(', ')}`,
      say: (v, k, short) => (short ? `${v}%` : `Game ${k + 1} of ${n}: ${v}% by the book`) }),
    h('h3', { class: 'gtrend__title' }, 'Chips at the end'),
    trendChart({ values: ended, max: Math.max(...ended, 1), base: 1, baseLabel: 'start', topLabel: Math.max(...ended) >= 1.5 ? `${times(Math.max(...ended))} your chips` : '', label: `Your chips at the end of the same ${n} games, in starting stacks, oldest first: ${ended.map(times).join(', ')}`,
      say: (v, k, short) => (short ? times(v) : `Game ${k + 1} of ${n}: ended with ${times(v)} the starting chips`) }),
    h('figcaption', { class: 'hint' }, `Your last ${n} games, oldest on the left. Dashed line: the chips you started with.`));
}

function pastGames(redraw) {
  const lines = saved.games();
  if (!lines.length) return null;
  const t = totals(lines);
  const sum = t.games
    ? `${plural(t.games, 'game')} finished · ${plural(t.wins, 'win')} · average finish ${t.average.toFixed(1)}`
    : 'No game finished yet.';
  const row = (g) => {
    const text = [
      h('span', { class: 'menu__text' },
        h('span', { class: 'menu__title' }, [finishShort(g), chipsShort(g)].filter(Boolean).join(' · ')),
        h('span', { class: 'menu__sub' }, `${dayWords(g.date)} · ${plural(g.hands, 'hand')} · ${tableName(g.preset)}`,
          accuracy(countsOf(g)) != null ? h('span', { class: 'gpast__adv' }, `${accuracyText(countsOf(g))} by the book`) : null)),
      h('span', { class: 'menu__stat gpast__peak' }, g.peak && !g.abandoned ? `most ${chips(g.peak)}` : ''),
    ];
    return g.full
      ? h('a', { class: 'menu__item', href: `#game-over/${g.id}` }, text, h('span', { class: 'menu__go', html: ICON.go }))
      : h('div', { class: 'menu__item' }, text);
  };
  return h('section', { class: 'block' },
    h('h2', { class: 'h2' }, 'Past games'),
    h('p', { class: 'hint' }, sum),
    trend(lines),
    h('nav', { class: 'menu', 'aria-label': 'Past games' }, lines.map(row)),
    deleting
      ? h('div', { class: 'confirm' },
        h('p', null, `Delete all ${lines.length === 1 ? 'of this game' : `${lines.length} past games`}? Their hands cannot be brought back. Your lesson progress is not touched.`),
        h('div', { class: 'actions' },
          h('button', { type: 'button', class: 'btn btn--quiet', onclick: () => { deleting = false; redraw(); } }, 'Keep them'),
          h('button', { type: 'button', class: 'btn btn--danger', onclick: () => { saved.deleteGames(); deleting = false; redraw(); } }, 'Delete')))
      : h('button', { type: 'button', class: 'linkbtn gpast__delete', onclick: () => { deleting = true; redraw(); } }, 'Delete past games'));
}

let prefilled = null;

export function setupPage(root) {
  const main = shell(root, { title: 'Play a full game', back: 'home' });
  const fresh = !draft;
  if (!draft) {
    draft = { ...DEFAULT_SETUP, ...saved.lastSetup() };
    // A set-up left on the old amounts moves to the new ones; one the player chose stays.
    if (['stack', 'sb', 'bb'].every((k) => draft[k] === OLD_AMOUNTS[k])) Object.assign(draft, { stack: DEFAULT_SETUP.stack, sb: DEFAULT_SETUP.sb, bb: DEFAULT_SETUP.bb });
  }
  // Players starts from the count you learn for (js/players.js) when the game offers it, 4 to 6;
  // otherwise from the last game. Changing it here leaves the setting alone.
  const chosen = chosenPlayers();
  if (chosen >= 4 && (fresh || chosen !== prefilled)) draft.players = chosen;
  prefilled = chosen;
  let confirming = false;
  let dealing = false;
  let otherStack = !STACKS.includes(draft.stack);
  let failed = ''; // why the last Deal did not start a game
  const notice = saved.takeNotice();
  deleting = false;
  // the game's code and tables start loading now, so that Deal does not wait for them
  loadData().catch(() => { /* Deal tries again and says so */ });

  function inProgress(kept) {
    const abandon = () => {
      // The game is put back together to say who the others were, then filed as abandoned.
      loadData().then(() => {
        try {
          const { line, rest } = gameToFile(kept, restoreGame(kept.save), { abandoned: true });
          saved.fileGame(line, rest);
          saved.clearCurrent();
        } catch {
          fileBroken(kept); // a save this version cannot play back: filed with what is known
          saved.takeNotice();
        }
        confirming = false;
        draw();
      }, () => { failed = 'The game could not be loaded. Check your connection and try again.'; confirming = false; draw(); });
    };
    return h('section', { class: 'hero' },
      h('p', { class: 'eyebrow' }, 'Game in progress'),
      h('h2', { class: 'hero__title' }, !kept.hand ? 'About to start' : kept.chips > 0 ? `Hand ${kept.hand}, ${chips(kept.chips)} chips` : `Hand ${kept.hand}: you are out`),
      h('p', { class: 'hero__text' }, `${kept.setup.players} players · ${tableName(kept.setup.preset)}`),
      h('a', { class: 'btn btn--primary btn--wide', href: '#game-table' }, kept.hand && !kept.chips ? 'See how you finished' : 'Resume'),
      failed ? h('p', { class: 'gform__problem', role: 'alert' }, failed) : null,
      confirming
        ? h('div', { class: 'confirm' },
          h('p', null, 'Abandon this game? It is kept in your past games, marked abandoned.'),
          h('div', { class: 'actions' },
            h('button', { type: 'button', class: 'btn btn--quiet', onclick: () => { confirming = false; draw(); } }, 'Keep playing'),
            h('button', { type: 'button', class: 'btn btn--danger', onclick: abandon }, 'Abandon')))
        : h('button', { type: 'button', class: 'linkbtn', onclick: () => { confirming = true; draw(); } }, 'Abandon game'));
  }

  function form() {
    const set = (name, value) => { draft[name] = value; draw(); };
    const number = (name, label, onInput) => h('label', { class: 'gfield' },
      h('span', null, label),
      h('input', { type: 'number', inputmode: 'numeric', min: '1', step: '1', value: String(draft[name] || ''), 'aria-label': label,
        // once the keyboard is up, the message and Deal are brought above it
        onfocus: () => setTimeout(() => { if (go_.isConnected) go_.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, 350),
        oninput: (e) => { draft[name] = Math.round(Number(e.target.value)) || 0; if (onInput) onInput(); check(); } }));
    const problem = h('p', { class: 'gform__problem', role: 'alert' });
    const go_ = h('button', { type: 'button', class: 'btn btn--primary btn--wide', disabled: dealing, onclick: () => {
      if (checkSetup(draft)) return;
      dealing = true;
      failed = '';
      draw();
      deal({ ...draft }).catch((err) => { dealing = false; failed = (err && err.message) || 'The game could not be started.'; draw(); });
    } }, dealing ? 'Dealing…' : 'Deal');
    const check = () => {
      const why = checkSetup(draft) || failed;
      problem.textContent = why || '';
      problem.hidden = !why;
      go_.disabled = dealing || !!checkSetup(draft);
    };
    const big = number('bb', 'Big blind');
    // The big blind follows the small one at twice its size.
    const small = number('sb', 'Small blind', () => { draft.bb = draft.sb * 2; big.querySelector('input').value = String(draft.bb || ''); });
    const group = (label, control, note) => h('div', { class: 'gform__row' }, h('p', { class: 'gform__label' }, label), control, note ? h('p', { class: 'hint' }, note) : null);
    const node = h('section', { class: 'gform' },
      group('Players', segmented([4, 5, 6].map((n) => ({ value: n, label: String(n) })), draft.players, (v) => set('players', v), 'Players'), 'Counting you.'),
      group('Table',
        h('select', { class: 'gselect', 'aria-label': 'Table', onchange: (e) => set('preset', e.target.value) },
          TABLES.map((t) => h('option', { value: t.value, selected: t.value === draft.preset }, t.label))),
        'Who sits where stays secret until the game ends.'),
      group('Chips each',
        [segmented([...STACKS.map((n) => ({ value: n, label: chips(n) })), { value: 0, label: 'Other' }], otherStack ? 0 : draft.stack,
          (v) => { otherStack = v === 0; if (v) draft.stack = v; draw(); }, 'Chips each'),
        otherStack ? number('stack', 'Chips each') : null]),
      group('Blinds', h('div', { class: 'gform__pair' }, small, big)),
      group('Blinds rise',
        segmented([{ value: 0, label: 'Off' }, { value: 10, label: 'Every 10 hands' }, { value: 20, label: 'Every 20 hands' }], draft.rise, (v) => set('rise', v), 'Blinds rise'),
        draft.rise ? null : 'With blinds fixed a game can run to several hundred hands.'),
      h('p', { class: 'hint' }, 'Everyone starts with the same chips. No re-buy: when your chips are gone, you are out.'),
      problem,
      go_,
      // With the advisor on: the table its charts are made for, in one tap. The form's own choices stay as they are.
      saved.options().advisor && !checkSetup(draft) && !(draft.stack === 100 * draft.bb && !draft.rise) ? h('div', { class: 'gform__full' },
        h('p', { class: 'hint' }, 'The advisor is on. The lessons assume full stacks: 100 big blinds each.'),
        h('button', { type: 'button', class: 'btn btn--quiet btn--wide', disabled: dealing, onclick: () => {
          dealing = true;
          failed = '';
          draw();
          deal({ ...draft, stack: 100 * draft.bb, rise: 0 }).catch((err) => { dealing = false; failed = (err && err.message) || 'The game could not be started.'; draw(); });
        } }, `Deal full stacks: ${chips(100 * draft.bb)} each, blinds fixed`)) : null);
    check();
    return node;
  }

  function draw() {
    const kept = saved.current();
    fill(main,
      notice ? h('p', { class: 'note', role: 'status' }, notice) : null,
      kept ? null : h('p', { class: 'lede' }, 'A whole game against computer players: real hands, from the first deal until one player has all the chips.'),
      kept ? inProgress(kept) : form(),
      pastGames(draw));
  }
  draw();
}

// ---- A finished game

// The hero's chips hand by hand, as a small line chart.
function chipChart(line, start) {
  const W = 328, H = 136, left = 4, right = 4, top = 18, bottom = 24;
  const max = Math.max(...line, start);
  const x = (k) => left + (W - left - right) * (line.length > 1 ? k / (line.length - 1) : 0);
  const y = (v) => top + (H - top - bottom) * (1 - v / max);
  const points = line.map((v, k) => `${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const last = line[line.length - 1];
  return h('figure', { class: 'gchart' },
    h('div', { html: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Your chips after each hand: from ${chips(start)} to ${chips(last)}, at most ${chips(max)}">
      <line class="gchart__base" x1="${left}" x2="${W - right}" y1="${y(start).toFixed(1)}" y2="${y(start).toFixed(1)}"/>
      <line class="gchart__top" x1="${left}" x2="${W - right}" y1="${y(max).toFixed(1)}" y2="${y(max).toFixed(1)}"/>
      <line class="gchart__zero" x1="${left}" x2="${W - right}" y1="${y(0).toFixed(1)}" y2="${y(0).toFixed(1)}"/>
      <polyline class="gchart__line" points="${points}"/>
      <circle class="gchart__dot" cx="${x(line.length - 1).toFixed(1)}" cy="${y(last).toFixed(1)}" r="4"/>
      <text class="gchart__label" x="${left}" y="11">${chips(max)}</text>
      <text class="gchart__label" x="${left}" y="${H - 6}">Hand 1</text>
      ${line.length > 2 ? `<text class="gchart__label" x="${W - right}" y="${H - 6}" text-anchor="end">Hand ${line.length - 1}</text>` : ''}</svg>` }),
    h('figcaption', { class: 'hint' }, `Your chips after each hand. Started with ${chips(start)} (dashed line), most held ${chips(max)}, ended with ${chips(last)}.`));
}

let handFilter = 'played';

export function overPage(root, params) {
  const id = String(params.filter || '');
  const game = saved.fullGame(id);
  const main = shell(root, { title: 'Game over', back: 'game' });
  if (!game) {
    fill(main, h('p', { class: 'lede' }, 'This game is no longer kept in full. Only the most recent games can be opened.'),
      h('div', { class: 'actions' }, h('a', { class: 'btn btn--primary', href: '#game' }, 'Back to games')));
    return;
  }
  const lines = handLines(game.records);
  // The advisor's count and the mistakes, worked out from the hands as they were played.
  let judged = judgedGames.get(id) || { counts: goodCounts(game.adv) || [0, 0, 0, 0, 0], mistakes: [] };
  if (!judgedGames.has(id)) {
    try { judged = gameCounts(game.records); judgedGames.set(id, judged); } catch { /* the page goes without the list */ }
  }
  const advisor = () => {
    const head = countsLine(judged.counts);
    const none = judged.counts[2] + judged.counts[3] + judged.counts[4];
    if (!head && !none) return null;
    const row = (d) => {
      const dealt = lines.find((l) => l.n === d.n);
      return h('a', { class: 'gmiss', href: `#game-hand/${id}.${d.n}.${d.k}` },
        h('span', { class: 'ghand__n' }, `Hand ${d.n}`),
        dealt ? smallCards(dealt.cards) : h('span', null, d.hand),
        h('span', { class: 'gmiss__what' }, mistakeHead(d)),
        h('span', { class: 'menu__go', html: ICON.go }));
    };
    return h('section', { class: 'block gadvsum' },
      h('h2', { class: 'h2' }, 'Advisor'),
      h('p', { class: 'gadvsum__line' }, head ? `${head} (${accuracyText(judged.counts)}).` : 'No move the lessons have a firm rule for.'),
      h('p', { class: 'hint' }, countsRest(judged.counts)),
      judged.mistakes.length
        ? [h('h3', { class: 'gadvsum__sub' }, judged.mistakes.length === 1 ? 'The mistake' : `The ${judged.mistakes.length} mistakes`),
          h('nav', { class: 'ghands', 'aria-label': 'Mistakes' }, judged.mistakes.map(row))]
        : head ? h('p', { class: 'note' }, 'No mistakes before the flop.') : null);
  };
  // The same settings again, unless a game is already waiting: then that one is shown.
  const again = () => {
    if (saved.current()) return go('game');
    draft = { ...game.setup };
    return deal({ ...game.setup });
  };

  function hands() {
    const shown = handFilter === 'played' ? lines.filter((l) => l.played) : lines;
    const row = (l) => h('a', { class: 'ghand', href: `#game-hand/${id}.${l.n}` },
      h('span', { class: 'ghand__n' }, `Hand ${l.n}`),
      smallCards(l.cards),
      h('span', { class: 'ghand__net' }, signed(l.net), l.best ? h('small', null, 'Biggest win') : l.worst ? h('small', null, 'Biggest loss') : null),
      h('span', { class: 'menu__go', html: ICON.go }));
    return h('section', { class: 'block' },
      h('h2', { class: 'h2' }, 'Every hand'),
      segmented([{ value: 'played', label: 'Hands I played' }, { value: 'all', label: 'All' }], handFilter, (v) => { handFilter = v; draw(); }, 'Which hands'),
      h('p', { class: 'hint' }, handFilter === 'played'
        ? `${plural(shown.length, 'hand')} of ${lines.length} where you put chips in by choice. Tap one to review it.`
        : 'Every hand you were dealt. A blind you folded shows as what it cost. Tap a hand to review it.'),
      shown.length ? h('nav', { class: 'ghands', 'aria-label': 'Hands' }, shown.map(row)) : h('p', { class: 'note' }, 'You did not put chips in by choice in any hand.'));
  }

  function draw() {
    fill(main,
      h('section', { class: 'hero' },
        h('p', { class: 'eyebrow' }, `${dayWords(game.date)} · ${tableName(game.preset)}`),
        h('h2', { class: 'hero__title' }, finishWords(game)),
        h('p', { class: 'hero__text' }, game.abandoned
          ? `You had ${chips(chipLine(game.records, game.stack).pop())} chips of the ${chips(game.stack)} you started with.`
          : `${plural(game.hands, 'hand')}. ${game.place === 1 ? `You ended with all ${chips(game.stack * game.players)} chips.` : `You ended with 0 chips; the most you held was ${chips(Math.max(...chipLine(game.records, game.stack)))}.`}`)),
      game.records.length ? chipChart(chipLine(game.records, game.stack), game.stack) : null,
      !game.opponents.length ? null : h('section', { class: 'block' },
        h('h2', { class: 'h2' }, 'Who you were playing'),
        !game.abandoned && game.place > 2 ? h('p', { class: 'hint gover__after' }, 'After you went out, the others played on without you. That is how their places were decided.') : null,
        h('ul', { class: 'gwho' }, [...game.opponents].sort((a, b) => (a.place || 99) - (b.place || 99)).map((o) => h('li', null,
          h('span', { class: 'gwho__name' }, o.name),
          h('span', { class: 'gwho__place' }, o.place ? (o.place === 1 ? 'Won' : `Finished ${ordinal(o.place)}`) : 'Still in'),
          h('span', { class: 'gwho__what' }, `${o.description.charAt(0).toUpperCase()}${o.description.slice(1)}.`))))),
      lines.length ? advisor() : null,
      lines.length ? hands() : null,
      h('div', { class: 'actions gover__actions' },
        h('button', { type: 'button', class: 'btn btn--primary', onclick: again }, 'Play again'),
        h('a', { class: 'btn btn--quiet', href: '#game' }, 'New game')));
  }
  draw();
  // Back from reviewing a hand: the list is where it was left, at that hand.
  if (reviewed && reviewed.id === id) {
    const href = `#game-hand/${id}.${reviewed.n}`;
    reviewed = null;
    setTimeout(() => {
      const row = [...main.querySelectorAll('a.ghand')].find((a) => a.getAttribute('href') === href);
      if (row) row.scrollIntoView({ block: 'center' });
    }, 0);
  }
}

// ---- One hand, replayed

// The events of a hand cut into the beats the table shows them in.
function beatsOf(events) {
  const ends = [];
  for (let k = 0; k < events.length; k++) {
    const next = events[k + 1] ? events[k + 1].type : null;
    if (!together(events[k], next)) ends.push(k + 1);
  }
  return ends;
}

let faceUp = true;
// The hand last reviewed, { id, n }: the game's page scrolls back to it.
let reviewed = null;

export function handPage(root, params) {
  // #game-hand/<game>.<hand>, or <game>.<hand>.<k> to open at the hero's k-th move before the flop
  const [id, n, moveAt] = String(params.filter || '').split('.');
  const game = saved.fullGame(id);
  const record = game && game.records.find((r) => r.hand === Number(n));
  const missing = (words) => {
    const main = shell(root, { title: 'Hand review', back: 'game' });
    fill(main, h('p', { class: 'lede' }, words), h('div', { class: 'actions' }, h('a', { class: 'btn btn--primary', href: game ? `#game-over/${id}` : '#game' }, game ? 'Back to the game' : 'Back to games')));
  };
  if (!record) return missing('This hand is no longer kept.');
  const names = game.names;
  const dealt = game.records.map((r) => r.hand);
  const at = dealt.indexOf(record.hand);
  // The same events twice: with everyone's cards in the deal, and as the hero saw them.
  const strip = (events) => events.filter((e) => e.type !== 'needHero');
  let open;
  let closed;
  try {
    open = strip(replay(record, { reveal: true }));
    closed = strip(replay(record));
  } catch {
    return missing('This hand was kept by an older version of the app and can no longer be replayed.');
  }
  reviewed = { id, n: record.hand };
  const ends = beatsOf(open);
  let step = 0;
  const chances = {};
  if (moveAt != null) {
    // open on the moment that move has just been made
    try {
      const d = decisionsOf(open)[Number(moveAt)];
      if (d) step = Math.max(0, ends.findIndex((end) => end > d.at));
    } catch { /* from the deal */ }
  }
  let why = null; // the decision whose why is open

  const stage = h('div', { class: 'gplay__stage' });
  const advice = h('div', { class: 'gplay__adv' });
  const layer = h('div', { class: 'gsheet', hidden: true });
  const said = h('p', { class: 'gplay__line', 'aria-live': 'polite' });
  const controls = h('div', { class: 'gplay__controls' });
  const title = h('div', { class: 'gplay__title' }, h('b', null, `Hand ${record.hand} · ${chips(record.sb)}/${chips(record.bb)}`), h('span', null, 'Review'));
  root.replaceChildren(h('div', { class: 'frame round gplay gplay--review' },
    h('header', { class: 'round__top' },
      h('a', { class: 'round__close', href: `#game-over/${id}`, 'aria-label': 'Back to the game', html: ICON.close }),
      title,
      h('label', { class: 'gplay__faces' },
        h('input', { type: 'checkbox', checked: faceUp, onchange: (e) => { faceUp = e.target.checked; draw(); } }), 'Cards up')),
    stage,
    // the advisor's line has no row of its own here: it stands in the foot's free space, so the table keeps its height
    h('div', { class: 'gplay__foot' }, advice, said, controls),
    layer));

  // The why is a sheet, as at the table: it takes a step of history, so the phone's back button closes it.
  function openWhy(d) {
    if (why) return;
    why = d;
    try { history.pushState({ sheet: true }, ''); } catch { /* it still opens and closes by its buttons */ }
    drawWhy();
    const panel = layer.querySelector('.gsheet__panel');
    if (panel) panel.focus();
  }
  function closeWhy() {
    if (!why) return;
    if (history.state && history.state.sheet) history.back(); // comes round to whyGone
    else whyGone();
  }
  function whyGone() {
    if (!why) return;
    why = null;
    drawWhy();
    const back = advice.querySelector('.gadv__line--open');
    if (back) back.focus();
  }
  function drawWhy() {
    layer.hidden = !why;
    fill(layer, why ? [h('div', { class: 'gsheet__back', onclick: closeWhy }), whyPanel(why, { onClose: closeWhy })] : null);
  }
  const onKey = (e) => { if (e.key === 'Escape' && why) closeWhy(); };
  window.addEventListener('popstate', whyGone);
  document.addEventListener('keydown', onKey);

  // Each remaining player's true chance, once per street and set of players.
  function chanceNow(view) {
    const live = view.players.filter((p) => p.inHand && !p.folded);
    if (view.result || live.length < 2) return {};
    const key = `${view.board.length}:${live.map((p) => p.id).join('+')}`;
    if (!chances[key]) {
      const shares = trueChances(Object.fromEntries(live.map((p) => [p.id, p.cards])), view.board, `${id}:${record.hand}:${key}`);
      chances[key] = Object.fromEntries(Object.entries(shares).map(([who, x]) => [who, `${Math.round(x * 100)}%`]));
    }
    return chances[key];
  }

  function draw() {
    const events = faceUp ? open : closed;
    const end = ends[step];
    const view = newView();
    for (let k = 0; k < end; k++) applyEvent(view, events[k]);
    const shown = open.slice(0, end);
    const lastSaid = [...shown].reverse().map((e) => sayEvent(e, names)).find(Boolean);
    const upcoming = open[end];
    const won = {};
    if (view.result) for (const w of winnersOf(view.result)) won[w.id] = w.amount;
    let chance = {};
    const cards = {};
    if (faceUp) {
      // the percentages need everyone's cards: read them from the open view
      const full = newView();
      for (let k = 0; k < end; k++) applyEvent(full, open[k]);
      chance = chanceNow(full);
      for (const p of full.players) if (!p.hero && p.cards) cards[p.id] = p.cards;
    }
    fill(stage, drawTable(view, { names, players: game.players, cards, chance, chanceNote: 'chance to win', toAct: upcoming && upcoming.type === 'action' ? upcoming.id : null, won, mark: view.result ? winningCards(view) : [] }));
    // The advisor on the hero's latest move before the flop, worked out again from the hand as it was played.
    let decision = null;
    try { decision = currentDecision(shown); } catch { decision = null; }
    // As at the table: gone once the hero is asked to act after the flop. And the result needs the room.
    if (view.result || (upcoming && upcoming.type === 'action' && upcoming.id === HERO && upcoming.street > 0)) decision = null;
    advice.hidden = !decision;
    fill(advice, decision ? advisorLine(decision, { onWhy: () => openWhy(decision) }) : null);
    const me = view.players.find((p) => p.hero);
    const result = view.result ? endWords(view.result, names, game.players, !!(me && me.folded)) : null;
    said.textContent = result ? '' : lastSaid || '';
    const link = (label, k) => (k >= 0 && k < dealt.length
      ? h('a', { class: 'btn btn--quiet gplay__hop', href: `#game-hand/${id}.${dealt[k]}` }, label)
      : h('span', { class: 'btn btn--quiet gplay__hop', 'aria-disabled': 'true' }, label));
    fill(controls,
      result ? h('div', { class: 'gresult', tabindex: '0' }, h('p', { class: 'gresult__head' }, result.headline), result.lines.map((text) => h('p', { class: 'gresult__line' }, text))) : null,
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'btn btn--quiet', disabled: step === 0, onclick: () => { step -= 1; draw(); } }, 'Back'),
        h('button', { type: 'button', class: 'btn btn--primary', disabled: step >= ends.length - 1, onclick: () => { step += 1; draw(); } }, 'Next')),
      h('div', { class: 'actions gplay__hops' }, link('Previous hand', at - 1), link('Next hand', at + 1)));
  }
  draw();
  return () => {
    window.removeEventListener('popstate', whyGone);
    document.removeEventListener('keydown', onKey);
  };
}
