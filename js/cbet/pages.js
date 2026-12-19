// Continuation betting: its two drills and the chapter's progress page.
// Both drills run on the board picture (js/table.js) through js/spotdrill.js.
import { shuffle } from '../dom.js';
import { chapterOf } from '../chapters.js';
import { spotDrill } from '../spotdrill.js';
import { topicProgress } from '../topicprogress.js';
import { TOPIC, BUCKETS, logFor, nextBetSpot, nextHandSpot, itemsOf, spotAt } from '../cbet.js';
import { players } from '../players.js';

const BACK = 'ch-cbet';
// A drill's page carries the title it has on the chapter page: both read it from the chapter list.
const drillOf = (bucket) => chapterOf('cbet').drills.find((d) => d.log === logFor(bucket));

function drill(root, bucket, next, total, more = {}) {
  return spotDrill(root, {
    title: drillOf(bucket).title,
    // A spot from the other drill (a side round carried over a reload) is logged where it belongs.
    log: (spot) => [logFor(spot.bucket || bucket)],
    back: BACK,
    topic: TOPIC,
    bucket,
    total,
    next,
    ...more,
  });
}

/** Ten flops as the player who raised: bet or check. */
export const betDrill = (root) => drill(root, 'bet', (round) => nextBetSpot(round, players()), 10);
/** Six hands, each from the flop on. A hand is long, so a missed one is not dealt again in the same round. */
export const handDrill = (root) => drill(root, 'hand', (round) => nextHandSpot(round, players()), 6, { retry: false, summary: () => ({ unit: 'hands' }) });

/** The spots named in `params.only`, from either drill, on fresh cards each time. */
export function missedDrill(root, params = {}) {
  const keys = (params.only || []).filter((key) => spotAt(key));
  if (!keys.length) return betDrill(root);
  let queue = [];
  return spotDrill(root, {
    title: 'Spots you missed',
    back: 'c-progress',
    topic: TOPIC,
    bucket: 'bet',
    total: Math.min(10, Math.max(keys.length, 4)),
    retry: false,
    // Each answer is recorded where the spot's own drill records it.
    log: (spot) => [logFor(spot.bucket)],
    next: () => {
      if (!queue.length) queue = shuffle(keys);
      return spotAt(queue.shift());
    },
  });
}

export function progressCbet(root) {
  topicProgress(root, {
    back: BACK,
    topic: TOPIC,
    name: 'continuation betting',
    practice: { route: 'c-missed' },
    buckets: [...BUCKETS, 'facts'],
    decks: BUCKETS.map((bucket) => ({ label: drillOf(bucket).title, bucket, spots: itemsOf(bucket) })),
  });
}
