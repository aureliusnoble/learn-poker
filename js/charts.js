// Charts whose hands fall into named categories: value and bluff 3-bets,
// gap-concept and weaker calls, and so on. Shared by every tutorial that
// teaches a chart.
import { expand, combosOf, edgeDistancesBy, TOTAL_COMBOS, ALL_HANDS } from './ranges.js';

// The colour language is the same everywhere: blue raises or 3-bets for value,
// green calls, orange bluffs, grey folds. Optional hands are not a colour: they
// carry one pattern (`is-optional`, a hatch) over the colour of their action.
export const CATEGORY_CLASS = {
  value: 'is-c-value',
  value3bet: 'is-c-value',
  merged: 'is-c-value is-optional',
  optional: 'is-c-value is-optional',
  bluff: 'is-c-bluff',
  gap: 'is-c-call',
  weaker: 'is-c-call2',
};

/**
 * def: { id, name, title, blurb, note?, categories: [{ id, label, tokens, action? }], optional?: tokens }
 * A hand listed under two categories belongs to the first.
 */
export function makeChart(def) {
  const owner = new Map();
  const categories = def.categories.map((c) => {
    const hands = new Set();
    for (const hand of c.tokens.flatMap(expand)) {
      if (!owner.has(hand)) {
        owner.set(hand, c.id);
        hands.add(hand);
      }
    }
    let combos = 0;
    for (const hand of hands) combos += combosOf(hand);
    // The legend lists only the hands this category ended up with: a token an
    // earlier category has claimed is left out, and one it has claimed part of
    // is spelled out hand by hand.
    const shown = c.tokens.flatMap((token) => {
      const all = expand(token);
      const kept = all.filter((hand) => hands.has(hand));
      return kept.length === all.length ? [token] : kept;
    });
    return {
      ...c,
      cls: c.cls || CATEGORY_CLASS[c.id] || 'is-in',
      hands,
      combos,
      pct: (combos / TOTAL_COMBOS) * 100,
      shorthand: [...new Set(shown)].join(', '),
    };
  });
  const hands = new Set(owner.keys());
  // A name to find the chart again by, when a saved round is picked back up.
  const key = `${def.id || ''}|${def.title || def.name || ''}`;
  const categoryOf = (hand) => owner.get(hand) || null;
  let combos = 0;
  for (const hand of hands) combos += combosOf(hand);
  const chart = {
    ...def,
    key,
    categories,
    hands,
    combos,
    pct: (combos / TOTAL_COMBOS) * 100,
    optional: new Set((def.optional || []).flatMap(expand)),
    categoryOf,
    category: (id) => categories.find((c) => c.id === id) || null,
    classOf: (hand) => {
      const cat = categories.find((c) => c.hands.has(hand));
      return cat ? cat.cls : '';
    },
    // Distance to the nearest hand in a different category, so the borders
    // between categories count as edges too.
    dist: edgeDistancesBy(categoryOf),
  };
  REGISTRY.set(key, chart);
  return chart;
}

const REGISTRY = new Map();
/** The chart made under this key, if there is one. */
export const chartByKey = (key) => REGISTRY.get(key) || null;

/** Every hand of one category (or of none, for null), for sampling questions. */
export function handsIn(chart, categoryId) {
  return ALL_HANDS.filter((hand) => chart.categoryOf(hand) === categoryId);
}
