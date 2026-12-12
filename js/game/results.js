// What a game came to, in numbers and in words. Everything here is worked out
// from plain data (hand records, events, the lines kept of past games), with
// no page and no opponent engine, so the tests can ask it directly.
import { HERO } from './hand.js';
import { DEFAULT_SCHEDULE } from './schedule.js';

/** Opponents are called by short names, so they can be talked about. The hero is "You". */
export const NAMES = ['Ana', 'Ben', 'Cal', 'Dee', 'Eli', 'Fay', 'Gus', 'Hal', 'Ida', 'Jon', 'Kit', 'Lou', 'Max', 'Nia', 'Oli', 'Pia', 'Ray', 'Sam', 'Tess', 'Uma'];

/** The tables on offer, as the set-up names them. */
export const TABLES = [
  { value: 'home', label: 'Like a home game' },
  { value: 'callers', label: 'Mostly callers' },
  { value: 'mix', label: 'A mix' },
  { value: 'tough', label: 'Tough' },
  { value: 'competent', label: 'All good players' },
  { value: 'random', label: 'Surprise me' },
];
export const tableName = (preset) => (TABLES.find((t) => t.value === preset) || TABLES[0]).label;

// ---- Numbers as the app prints them

/** Chips: a whole number with thousands separators. */
export const chips = (n) => Math.round(n).toLocaleString('en-US');
/** A result in chips: +340, −120, 0. */
export const signed = (n) => (n > 0 ? `+${chips(n)}` : n < 0 ? `−${chips(-n)}` : '0');
export function ordinal(n) {
  const tail = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return `${n}${tail}`;
}
/** A date as "7 Dec". */
export const dayWords = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// ---- The set-up

// Small blinds people use, each with a big blind of twice as much.
const NATURAL = [];
for (let ten = 1; ten <= 1000000; ten *= 10) for (const x of [1, 1.5, 2, 2.5, 3, 4, 5, 7.5]) if (Number.isInteger(x * ten)) NATURAL.push(x * ten);

/**
 * The blinds for a game: null when they do not rise, or DEFAULT_SCHEDULE scaled
 * so that it starts at the blinds chosen, moving up every `every` hands. After
 * the first level every small blind is one of the natural amounts (10, 15, 25,
 * 50, 75, 100, 150, 200, 300, 400, 500 ...) and the big blind twice it.
 */
export function scaleSchedule(sb, bb, every) {
  if (!every) return null;
  const sb0 = DEFAULT_SCHEDULE.levels[0][0];
  const levels = [[sb, bb]];
  for (let k = 1; k < DEFAULT_SCHEDULE.levels.length; k++) {
    const [lastSmall, lastBig] = levels[k - 1];
    const target = DEFAULT_SCHEDULE.levels[k][0] * sb / sb0;
    // the natural amount nearest the target (as a ratio) that still moves the blinds up
    const rising = NATURAL.filter((x) => x > lastSmall && 2 * x > lastBig);
    const small = rising.reduce((best, x) => (Math.abs(Math.log(x / target)) < Math.abs(Math.log(best / target)) ? x : best), rising[0]);
    levels.push([small, 2 * small]);
  }
  return { everyHands: every, levels };
}

/** What createGame takes, from the set-up form's choices. */
export function gameOptions(setup, seed) {
  const schedule = scaleSchedule(setup.sb, setup.bb, setup.rise);
  // playOut is left off: after the hero is out the page finishes the game in slices (game.playOutSome)
  return { seed, players: setup.players, preset: setup.preset, startStack: setup.stack, sb: setup.sb, bb: setup.bb, schedule };
}

export const DEFAULT_SETUP = { players: 6, preset: 'home', stack: 200, sb: 1, bb: 2, rise: 10 };
/** The amounts the game began with before 200 chips and a big blind of 2 became the basis. */
export const OLD_AMOUNTS = { stack: 1500, sb: 10, bb: 20 };

/** A set-up that can be dealt, or the reason it cannot, in words. */
export function checkSetup(setup) {
  const whole = (x) => Number.isInteger(x) && x > 0;
  if (!whole(setup.sb) || !whole(setup.bb)) return 'The blinds are whole numbers of chips.';
  if (setup.bb < setup.sb) return 'The big blind is at least the small blind.';
  if (!whole(setup.stack)) return 'Chips each is a whole number.';
  if (setup.stack < 10 * setup.bb) return `Start with at least ${chips(10 * setup.bb)} chips: ten big blinds.`;
  if (setup.stack > 1000000) return 'Start with a million chips at most.';
  return null;
}

/** How many hands until the blinds next go up, counting from hand `hand`: 1 = the next hand. Null when they stay. */
export function handsToRise(schedule, hand) {
  if (!schedule) return null;
  const level = Math.floor((hand - 1) / schedule.everyHands);
  if (level >= schedule.levels.length - 1) return null;
  return (level + 1) * schedule.everyHands + 1 - hand;
}

// ---- A hand record

const heroAt = (record) => record.players.findIndex((p) => p.id === HERO);

/** Two cards with the higher first, as a hand is said: ['Kc', 'Th']. */
export const highFirst = (cards) => [...cards].sort((a, b) => '23456789TJQKA'.indexOf(b[0]) - '23456789TJQKA'.indexOf(a[0]));

/** The hero's two cards in a recorded hand, ['Kc', 'Th'], higher first; null when the hero was not dealt in. */
export function heroCards(record) {
  const i = heroAt(record);
  return i < 0 ? null : highFirst(record.holes[i].match(/../g));
}
/** The hero's result in a recorded hand, in chips. A blind folded shows as what it cost. */
export const heroNet = (record) => record.net[heroAt(record)] || 0;

/** Whether the hero put chips in by choice: called, bet or raised. A blind posted and a free check do not count. */
export function playedHand(record) {
  const i = heroAt(record);
  return record.actions.some(([who, code]) => who === i && (code === 'c' || code === 'b' || code === 'r'));
}

/**
 * The list of a game's hands for its page: [{ n, cards, net, played, best, worst }].
 * `best` and `worst` mark the one biggest win and the one biggest loss.
 */
export function handLines(records) {
  const lines = records.filter((r) => heroAt(r) >= 0).map((r) => ({ n: r.hand, cards: heroCards(r), net: heroNet(r), played: playedHand(r), best: false, worst: false }));
  let best = null, worst = null;
  for (const line of lines) {
    if (line.net > 0 && (!best || line.net > best.net)) best = line;
    if (line.net < 0 && (!worst || line.net < worst.net)) worst = line;
  }
  if (best) best.best = true;
  if (worst) worst.worst = true;
  return lines;
}

/** The hero's chips after each hand, starting with the stack before the first: the line the game's chart draws. */
export function chipLine(records, startStack) {
  const line = [startStack];
  for (const r of records) if (heroAt(r) >= 0) line.push(line[line.length - 1] + heroNet(r));
  return line;
}

// ---- A game, and the games played

/** "You won" / "You finished 2nd of 6" / "Abandoned after 14 hands". */
export function finishWords(game) {
  if (game.abandoned) return `Abandoned after ${game.hands} ${game.hands === 1 ? 'hand' : 'hands'}`;
  return game.place === 1 ? 'You won' : `You finished ${ordinal(game.place)} of ${game.players}`;
}
/** The same, short, for a list: "Won" / "2nd of 6" / "Abandoned". */
export function finishShort(game) {
  if (game.abandoned) return 'Abandoned';
  return game.place === 1 ? 'Won' : `${ordinal(game.place)} of ${game.players}`;
}

/** How a game's chips went, for the list and the game's own page: "9,000 chips" / "ended with 0" / "had 1,240 of 1,500". */
export function chipsShort(game) {
  const ended = game.ended ?? game.stack + game.chips;
  if (game.abandoned) return game.ended == null ? '' : `had ${chips(ended)} of ${chips(game.stack)}`;
  return game.place === 1 ? `${chips(ended)} chips` : `ended with ${chips(ended)}`;
}

/** Over the games finished (abandoned ones left out): { games, wins, average }; average is null with none. */
export function totals(lines) {
  const done = lines.filter((g) => !g.abandoned);
  const wins = done.filter((g) => g.place === 1).length;
  return { games: done.length, wins, average: done.length ? done.reduce((sum, g) => sum + g.place, 0) / done.length : null };
}

// ---- Words for what happens at the table

const who = (id, names) => (id === HERO ? 'You' : names[id] || id);

/** One event as a sentence: "Ben raises to 150." Null for events that say nothing by themselves. */
export function sayEvent(e, names) {
  if (e.type === 'action') {
    const name = who(e.id, names);
    const you = e.id === HERO;
    const verb = (third, second) => (you ? second : third);
    const allIn = e.allIn ? ', all-in' : '';
    if (e.action === 'fold') return `${name} ${verb('folds', 'fold')}.`;
    if (e.action === 'check') return `${name} ${verb('checks', 'check')}.`;
    if (e.action === 'call') return `${name} ${verb('calls', 'call')} ${chips(e.paid)}${allIn}.`;
    if (e.action === 'bet') return `${name} ${verb('bets', 'bet')} ${chips(e.to)}${allIn}.`;
    return `${name} ${verb('raises', 'raise')} to ${chips(e.to)}${allIn}.`;
  }
  if (e.type === 'street') return `The ${e.street}.`;
  if (e.type === 'showdown') return e.early ? 'All-in: the cards are turned up.' : 'Showdown.';
  if (e.type === 'deal') return 'The cards are dealt.';
  return null;
}

/** What a seat's chip says: "Call 50", "Raise to 150", "All-in 720", "SB 10". Null for nothing to show. */
export function chipWords(player) {
  const { did, bet, allIn } = player;
  if (did === 'fold') return 'Fold';
  if (did === 'check') return 'Check';
  if (!bet) return null;
  if (allIn) return `All-in ${chips(bet)}`;
  if (did === 'sb' || did === 'bb') return `${did.toUpperCase()} ${chips(bet)}`;
  if (did === 'call') return `Call ${chips(bet)}`;
  if (did === 'bet') return `Bet ${chips(bet)}`;
  if (did === 'raise') return `Raise to ${chips(bet)}`;
  return chips(bet);
}

/** What each winner took in a hand: [{ id, amount }], biggest first, the pots added together. */
export function winnersOf(end) {
  const won = {};
  for (const pot of end.pots) for (const w of pot.winners) won[w.id] = (won[w.id] || 0) + w.amount;
  return Object.keys(won).map((id) => ({ id, amount: won[id] })).sort((a, b) => b.amount - a.amount);
}

const listOf = (words) => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`);
/** A hand's name as it reads after "with": "a pair of kings", "two pair, aces and fours", "a flush, king-high". */
export function withArticle(made) {
  const text = made.toLowerCase();
  return /^(pair|flush|straight|full house|royal flush)/.test(text) ? `a ${text}` : text;
}

/**
 * The end of a hand in words: { headline, lines }. The headline is the hero's
 * result ("You won 340"); the lines say who took what, with which hand when
 * it was shown, and who went out. `folded` says the hero folded: a fold that
 * cost nothing is "You folded", chips back after playing on is a split pot.
 */
export function endWords(end, names, players, folded = false) {
  const net = end.net[HERO];
  const headline = net === undefined ? 'Hand over' : net > 0 ? `You won ${chips(net)}` : net < 0 ? `You lost ${chips(-net)}` : folded ? 'You folded' : 'You got your chips back';
  const lines = [];
  const madeBy = (id) => (end.made[id] ? withArticle(end.made[id]) : '');
  const pots = end.pots.filter((p) => p.winners.length);
  const one = pots.length > 0 && pots.every((p) => p.winners.length === 1 && p.winners[0].id === pots[0].winners[0].id);
  if (one) {
    // every pot to the same player: one pot to anyone watching
    const id = pots[0].winners[0].id;
    const total = pots.reduce((sum, p) => sum + p.amount, 0);
    lines.push(`${who(id, names)} ${id === HERO ? 'take' : 'takes'} the pot of ${chips(total)}${madeBy(id) ? ` with ${madeBy(id)}` : ''}.`);
  } else {
    pots.forEach((pot, k) => {
      const which = pots.length === 1 ? 'the pot' : k === 0 ? 'the main pot' : 'a side pot';
      const ids = [...pot.winners].sort((a, b) => (b.id === HERO) - (a.id === HERO)).map((w) => w.id);
      if (ids.length === 1) {
        lines.push(`${who(ids[0], names)} ${ids[0] === HERO ? 'take' : 'takes'} ${which} of ${chips(pot.amount)}${madeBy(ids[0]) ? ` with ${madeBy(ids[0])}` : ''}.`);
        return;
      }
      const amounts = pot.winners.map((w) => w.amount);
      const even = amounts.every((x) => x === amounts[0]);
      const shares = even ? `${chips(amounts[0])} each` : ids.map((id) => `${who(id, names)} ${chips(pot.winners.find((w) => w.id === id).amount)}`).join(', ');
      const same = madeBy(ids[0]) && ids.every((id) => end.made[id] === end.made[ids[0]]);
      lines.push(`${listOf(ids.map((id) => who(id, names)))} split ${which} of ${chips(pot.amount)}: ${shares}${same ? `, ${ids.length === 2 ? 'both' : 'all'} with ${madeBy(ids[0])}` : ''}.`);
    });
  }
  // the hero's own hand, when it went to a showdown and took nothing
  if (end.heroMade && !pots.some((p) => p.winners.some((w) => w.id === HERO))) lines.push(`You had ${withArticle(end.heroMade)}.`);
  for (const o of end.out) {
    lines.push(o.id === HERO ? `You are out, in ${ordinal(o.place)} place.` : `${who(o.id, names)} is out, in ${ordinal(o.place)} place${players ? ` of ${players}` : ''}.`);
  }
  return { headline, lines };
}

// ---- Beats: the events shown together

/**
 * Whether the page should take the next event at once, with the one just
 * shown, rather than give it a moment of its own. `shown` is the event just
 * taken, `next` the kind of the one waiting (or null).
 *   the blinds go in with the deal; the hero is asked as soon as it is their
 *   turn; a fold that ends the hand, and a showdown on the river, bring the
 *   result with them. A new street, and the result after an all-in has run
 *   out, get their own moment. The end of the game always waits for a tap.
 */
export function together(shown, next) {
  if (!next || next === 'gameEnd' || next === 'deal') return false;
  if (next === 'needHero' || next === 'post') return true;
  if (shown.type === 'action') return next === 'handEnd' || next === 'showdown';
  if (shown.type === 'showdown') return next === 'handEnd';
  return false;
}

/**
 * Where the raise row starts, and what its "3x" means: before the flop three
 * big blinds and one more for each player who has only called, or three times
 * a raise already made; after the flop half the pot. Inside the legal bounds.
 * `view` is the table (view.js), `size` the bet or raise of view.legal.
 */
export function usualRaise(view, size) {
  const fit = (to) => Math.max(size.min, Math.min(size.max, Math.round(to)));
  if (view.street !== 0) return size.presets.find((p) => p.name === 'half').amount;
  const bet = Math.max(0, ...view.players.map((p) => p.bet));
  if (bet > view.bb) return fit(3 * bet);
  const limpers = view.players.filter((p) => p.did === 'call' && p.bet === view.bb).length;
  return fit((3 + limpers) * view.bb);
}

/**
 * The raise row's − and +: the next amount down (`dir` -1) or up (+1) from
 * `amount`, in steps of half a big blind, so that every size the lessons
 * teach (8.5bb, 10.5bb, 13.5bb ...) can be made. The steps stand on the half
 * big blinds counted from nothing, whatever the amount it starts from. Where
 * half a big blind is not a whole chip (an odd big blind) it is rounded up to
 * one, and the advisor judges a size against the same rounding. Inside the
 * legal bounds.
 */
export function stepRaise(amount, dir, { bb, min, max }) {
  const half = bb / 2;
  const at = amount / half;
  let k = dir > 0 ? Math.floor(at + 1e-9) + 1 : Math.ceil(at - 1e-9) - 1;
  // a rounded half that did not move: go one further
  if (Math.round(k * half) === amount) k += dir;
  return Math.max(min, Math.min(max, Math.round(k * half)));
}
