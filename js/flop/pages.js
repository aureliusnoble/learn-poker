// Post-flop basics: the cheat sheet, the six drills and the chapter's progress page.
// The drills all run on the board picture (js/table.js) through js/spotdrill.js.
import { h, fill, shuffle } from '../dom.js';
import { shell } from '../components.js';
import { chapterOf } from '../chapters.js';
import { CHEAT } from '../data/flop.js';
import { cheatSheet } from '../feedback.js';
import { spotDrill } from '../spotdrill.js';
import { topicProgress } from '../topicprogress.js';
import {
  TOPIC, BUCKETS, logFor, nextTextureSpot, nextHandSpot, nextThreeSpot, nextRiverSpot, nextCommitSpot, nextFoldSpot, itemsOf, spotAt,
} from '../flop.js';

const BACK = 'ch-flop';
// A drill's page carries the title it has on the chapter page: both read it from the chapter list.
const drillOf = (bucket) => chapterOf('flop').drills.find((d) => d.log === logFor(bucket));

/** The base and the lists to look up, then the book's tables and words, each behind a tap. */
export function learnFlop(root) {
  const main = shell(root, { title: 'Cheat sheet', back: BACK, chip: true });
  fill(main, cheatSheet([...CHEAT.base, ...CHEAT.lookup]),
    CHEAT.folded.map((f) => h('details', { class: 'more more--row' }, h('summary', null, f.title), cheatSheet(f.blocks))));
}

/** One of the chapter's drills: a short round on the board picture. No filters and no banners. */
function drill(root, bucket, next, total) {
  return spotDrill(root, {
    title: drillOf(bucket).title,
    log: logFor(bucket),
    back: BACK,
    topic: TOPIC,
    bucket,
    total,
    next,
  });
}

export const textureDrill = (root) => drill(root, 'texture', nextTextureSpot, 10);
export const handDrill = (root) => drill(root, 'hand', nextHandSpot, 12);
export const threeDrill = (root) => drill(root, 'three', nextThreeSpot, 8);
export const riverDrill = (root) => drill(root, 'river', nextRiverSpot, 8);
export const commitDrill = (root) => drill(root, 'commit', nextCommitSpot, 8);
export const foldDrill = (root) => drill(root, 'bluff', nextFoldSpot, 7);

/** The spots named in `params.only`, from any of the six drills, on fresh cards each time. */
export function missedDrill(root, params = {}) {
  const keys = (params.only || []).filter((key) => spotAt(key));
  if (!keys.length) return handDrill(root);
  let queue = [];
  return spotDrill(root, {
    title: 'Spots you missed',
    back: 'f-progress',
    topic: TOPIC,
    bucket: 'hand',
    total: 12,
    // Each answer is recorded where the spot's own drill records it.
    log: (spot) => [logFor(spot.bucket)],
    next: () => {
      if (!queue.length) queue = shuffle(keys);
      return spotAt(queue.shift());
    },
  });
}

export function progressFlop(root) {
  topicProgress(root, {
    back: BACK,
    topic: TOPIC,
    name: 'post-flop basics',
    practice: { route: 'f-missed' },
    buckets: [...BUCKETS, 'facts'],
    decks: BUCKETS.map((bucket) => ({ label: drillOf(bucket).title, bucket, spots: itemsOf(bucket) })),
  });
}
