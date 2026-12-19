// Raise or fold: one seat, one hand, one decision.
// The same page runs the round of missed hands that "Your misses" starts.
// Both run on the shared spot drill, so they look and behave like every other drill.
import { h, fill } from '../dom.js';
import { shell } from '../components.js';
import { spotDrill } from '../spotdrill.js';
import { ROUND } from '../drill.js';
import { openSpotAt } from '../play.js';
import { dealAt, optionsAt } from '../players.js';
import { nextSteps } from '../chapters.js';
import { TOPIC, pickHand, weakDeck, weakest, fromKeys, SEAT_OPTIONS, seatsFor, isSeatFilter } from './model.js';

const LOG = 'open/drill';
let seatFilter = 'ALL';

/** The round of missed hands. Opened by itself, it takes them from the record. */
export const weakDrill = (root, params = {}) => openDrill(root, { ...params, weak: true });

/** The seat missed most in a round, for the cheat sheet to open on. */
function worstSeat(round) {
  const n = {};
  for (const m of round.misses) {
    const seat = String(m.key).split(':')[0];
    n[seat] = (n[seat] || 0) + 1;
  }
  const rows = Object.entries(n).sort((a, b) => b[1] - a[1]);
  return rows.length ? rows[0][0] : null;
}

export function openDrill(root, params = {}) {
  if (isSeatFilter(params.filter)) seatFilter = params.filter;
  const chosen = fromKeys(params.only);
  const weak = chosen.length ? chosen : params.weak ? weakest(8) : null;

  if (weak && !weak.length) {
    const main = shell(root, { title: 'Raise or fold', back: 'open-progress' });
    fill(main,
      h('p', { class: 'note' }, 'Nothing to practise here yet. A hand you miss in a drill is kept on "Your misses" until you get it right again on a later day.'),
      h('div', { class: 'actions' }, h('a', { class: 'btn btn--primary btn--wide', href: '#open-drill' }, 'Raise or fold')));
    return null;
  }

  if (weak) {
    // The misses round is those hands once each, with the hand next to each that goes the other way.
    const deck = weakDeck(weak);
    return spotDrill(root, {
      title: 'Raise or fold',
      back: 'open-progress',
      topic: TOPIC,
      bucket: 'hands',
      key: 'weak',
      total: deck.length,
      banner: `Only ${weak.length === 1 ? 'the hand you missed' : `the ${weak.length} hands you missed`}, each with the hand next to it that goes the other way.`,
      next: (round) => {
        // A second round goes through the same hands again.
        if (!round.queue || !round.queue.length) round.queue = deck.map((d) => ({ ...d }));
        const { seat, hand } = round.queue.shift();
        return openSpotAt(seat, hand);
      },
      // Hands already missed do not go into the history a second time.
      steps: () => [
        { route: 'open-progress', title: 'Your misses', text: 'See what is left to practise' },
        { route: 'open-drill', title: 'Raise or fold', text: 'A full round of new hands' },
      ],
    });
  }

  return spotDrill(root, {
    title: 'Raise or fold',
    back: 'ch-open',
    topic: TOPIC,
    bucket: 'hands',
    total: ROUND,
    log: LOG,
    filter: { label: 'Practise', options: optionsAt('open', SEAT_OPTIONS, seatFilter), get: () => seatFilter, set: (v) => { seatFilter = v; } },
    next: (round) => {
      // One obvious hand in a round: the rest sit next to a lowest hand.
      const easy = !round.easy && Math.random() < 0.12;
      if (easy) round.easy = 1;
      round.asked = round.asked || [];
      // At your table, the seats that sit there (js/players.js).
      const { n, seats } = dealAt('open', seatsFor(seatFilter));
      const { seat, hand } = pickHand(seats, round.asked, { easy });
      round.asked.push(`${seat}:${hand}`);
      return openSpotAt(seat, hand, n);
    },
    // The cheat sheet opens on the seat with the most misses.
    steps: (round) => {
      const seat = worstSeat(round);
      return nextSteps(LOG, { missed: round.misses.length > 0 })
        .map((s) => (s.route === 'open-learn' && seat ? { ...s, params: { seat } } : s));
    },
  });
}
