// src/errors.ts
var HoldemError = class extends Error {
  constructor(code, message) {
    super(message);
    this.name = "HoldemError";
    this.code = code;
  }
};

// src/card.ts
var RANKS = "23456789TJQKA";
var SUITS = "cdhs";
var RANK_NAMES = ["Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Jack", "Queen", "King", "Ace"];
var RANK_PLURALS = ["Twos", "Threes", "Fours", "Fives", "Sixes", "Sevens", "Eights", "Nines", "Tens", "Jacks", "Queens", "Kings", "Aces"];
var SUIT_ALIASES = {
  c: 0,
  d: 1,
  h: 2,
  s: 3,
  "\u2663": 0,
  "\u2666": 1,
  "\u2665": 2,
  "\u2660": 3,
  "\u2667": 0,
  "\u2662": 1,
  "\u2661": 2,
  "\u2664": 3
};
var CARD_TOKEN = /(10|[2-9tjqka])([cdhs♣♦♥♠♧♢♡♤])/giy;
var SEPARATOR = /[\s,;|/]+/y;
function makeCard(rank, suit) {
  if (!Number.isInteger(rank) || rank < 0 || rank > 12 || !Number.isInteger(suit) || suit < 0 || suit > 3) {
    throw new HoldemError("INVALID_CARD", `Invalid rank/suit: ${rank}/${suit}`);
  }
  return rank * 4 + suit;
}
function rankOf(card) {
  return card >> 2;
}
function suitOf(card) {
  return card & 3;
}
function isCard(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 52;
}
function rankFromChar(ch) {
  return ch === "10" ? 8 : RANKS.indexOf(ch.toUpperCase());
}
function parseCard(text) {
  CARD_TOKEN.lastIndex = 0;
  const trimmed = text.trim();
  const m = CARD_TOKEN.exec(trimmed);
  if (!m || CARD_TOKEN.lastIndex !== trimmed.length) {
    throw new HoldemError("INVALID_CARD", `Invalid card: "${text}"`);
  }
  return rankFromChar(m[1]) * 4 + SUIT_ALIASES[m[2].toLowerCase()];
}
function parseCards(input) {
  if (typeof input !== "string") return input.map(parseCard);
  const text = input.trim();
  const cards = [];
  let pos = 0;
  while (pos < text.length) {
    SEPARATOR.lastIndex = pos;
    if (SEPARATOR.exec(text)) {
      pos = SEPARATOR.lastIndex;
      continue;
    }
    CARD_TOKEN.lastIndex = pos;
    const m = CARD_TOKEN.exec(text);
    if (!m) throw new HoldemError("INVALID_CARD", `Invalid card at position ${pos} in "${input}"`);
    cards.push(rankFromChar(m[1]) * 4 + SUIT_ALIASES[m[2].toLowerCase()]);
    pos = CARD_TOKEN.lastIndex;
  }
  return cards;
}
function formatCard(card) {
  if (!isCard(card)) throw new HoldemError("INVALID_CARD", `Invalid card value: ${String(card)}`);
  return RANKS[card >> 2] + SUITS[card & 3];
}
function formatCards(cards, separator = " ") {
  return cards.map(formatCard).join(separator);
}
function rankName(rank, plural = false) {
  const name = (plural ? RANK_PLURALS : RANK_NAMES)[rank];
  if (name === void 0) throw new HoldemError("INVALID_ARGUMENT", `Invalid rank: ${rank}`);
  return name;
}
function assertDistinctCards(...groups) {
  let seen = 0n;
  for (const group of groups) {
    for (const card of group) {
      if (!isCard(card)) throw new HoldemError("INVALID_CARD", `Invalid card value: ${String(card)}`);
      const bit2 = 1n << BigInt(card);
      if (seen & bit2) throw new HoldemError("DUPLICATE_CARD", `Card ${formatCard(card)} is used more than once`);
      seen |= bit2;
    }
  }
}
function assertShortDeckCards(...groups) {
  for (const group of groups) {
    for (const card of group) {
      if (isCard(card) && card >> 2 < 4) {
        throw new HoldemError("CARD_NOT_IN_DECK", `${formatCard(card)} is not in the short deck (it has no 2s, 3s, 4s or 5s)`);
      }
    }
  }
  assertDistinctCards(...groups);
}

// src/random.ts
var TWO_32 = 4294967296;
function checkBound(maxExclusive) {
  if (!Number.isInteger(maxExclusive) || maxExclusive < 1 || maxExclusive > TWO_32) {
    throw new HoldemError("INVALID_ARGUMENT", `maxExclusive must be an integer in 1..2^32, got ${maxExclusive}`);
  }
}
function uniform(nextUint32, n) {
  if (n === TWO_32) return nextUint32();
  const limit = TWO_32 - TWO_32 % n;
  let x = nextUint32();
  while (x >= limit) x = nextUint32();
  return x % n;
}
function createSecureRandom() {
  const buffer = new Uint32Array(256);
  let index = buffer.length;
  const next = () => {
    if (index === buffer.length) {
      const c = globalThis.crypto;
      if (!c?.getRandomValues) {
        throw new HoldemError("NO_SECURE_RANDOM", "crypto.getRandomValues is not available in this environment");
      }
      c.getRandomValues(buffer);
      index = 0;
    }
    return buffer[index++];
  };
  return {
    int(maxExclusive) {
      checkBound(maxExclusive);
      return uniform(next, maxExclusive);
    }
  };
}
var secureRandom = createSecureRandom();
function hashSeed(seed) {
  const str = typeof seed === "number" ? `n:${seed}` : `s:${seed}`;
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ h1 >>> 18, 597399067);
  h2 = Math.imul(h4 ^ h2 >>> 22, 2869860233);
  h3 = Math.imul(h1 ^ h3 >>> 17, 951274213);
  h4 = Math.imul(h2 ^ h4 >>> 19, 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}
function createSeededRandom(seed) {
  let [a, b, c, d] = hashSeed(seed);
  if ((a | b | c | d) === 0) a = 1;
  const next = () => {
    const result = Math.imul(rotl(Math.imul(b, 5), 7), 9) >>> 0;
    const t = b << 9;
    c ^= a;
    d ^= b;
    b ^= c;
    a ^= d;
    c ^= t;
    d = rotl(d, 11);
    return result;
  };
  return {
    int(maxExclusive) {
      checkBound(maxExclusive);
      return uniform(next, maxExclusive);
    }
  };
}
function rotl(x, k) {
  return x << k | x >>> 32 - k;
}

// src/deck.ts
function readGame(game) {
  if (game === void 0) return "holdem";
  if (game === "holdem" || game === "short-deck" || game === "omaha") return game;
  throw new HoldemError("INVALID_ARGUMENT", `Unknown game "${String(game)}"; expected "holdem", "short-deck" or "omaha"`);
}
function createDeck() {
  return Array.from({ length: 52 }, (_, i) => i);
}
function createShortDeck() {
  return Array.from({ length: 36 }, (_, i) => 16 + i);
}
var LOW_CARDS = Array.from({ length: 16 }, (_, i) => i);
function shuffle(items, random = secureRandom) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = random.int(i + 1);
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}
function shuffled(items, random = secureRandom) {
  return shuffle(items.slice(), random);
}
var Deck = class {
  /**
   * @param random  randomness for the shuffle (defaults to {@link secureRandom})
   * @param exclude cards to leave out, e.g. known hole cards in a simulation
   */
  constructor(random = secureRandom, exclude = []) {
    assertDistinctCards(exclude);
    const excluded = new Set(exclude);
    this.cards = shuffle(createDeck().filter((c) => !excluded.has(c)), random);
  }
  /** Number of cards left. */
  get remaining() {
    return this.cards.length;
  }
  /**
   * Deals `count` cards from the top.
   * @throws {HoldemError} `NOT_ENOUGH_CARDS`
   */
  deal(count = 1) {
    if (!Number.isInteger(count) || count < 0) {
      throw new HoldemError("INVALID_ARGUMENT", `count must be a non-negative integer, got ${count}`);
    }
    if (count > this.cards.length) {
      throw new HoldemError("NOT_ENOUGH_CARDS", `Cannot deal ${count} cards, only ${this.cards.length} left`);
    }
    return this.cards.splice(this.cards.length - count, count).reverse();
  }
};
var ShortDeck = class extends Deck {
  /**
   * @param random  randomness for the shuffle (defaults to {@link secureRandom})
   * @param exclude cards to leave out, e.g. known hole cards in a simulation; each must be a six or higher
   * @throws {HoldemError} `CARD_NOT_IN_DECK` | `INVALID_CARD` | `DUPLICATE_CARD`
   */
  constructor(random = secureRandom, exclude = []) {
    assertShortDeckCards(exclude);
    super(random, [...LOW_CARDS, ...exclude]);
  }
};

// src/evaluate.ts
var HandCategory = {
  HighCard: 0,
  Pair: 1,
  TwoPair: 2,
  ThreeOfAKind: 3,
  Straight: 4,
  Flush: 5,
  FullHouse: 6,
  FourOfAKind: 7,
  StraightFlush: 8
};
var CATEGORY_NAMES = [
  "High Card",
  "Pair",
  "Two Pair",
  "Three of a Kind",
  "Straight",
  "Flush",
  "Full House",
  "Four of a Kind",
  "Straight Flush"
];
var MASKS = 1 << 13;
var HIGH_BIT = new Int8Array(MASKS);
var BIT_COUNT = new Uint8Array(MASKS);
var STRAIGHT_HIGH = new Int8Array(MASKS);
var WHEEL = 1 << 12 | 15;
HIGH_BIT[0] = -1;
for (let m = 1; m < MASKS; m++) {
  HIGH_BIT[m] = 31 - Math.clz32(m);
  BIT_COUNT[m] = BIT_COUNT[m >> 1] + (m & 1);
}
for (let m = 0; m < MASKS; m++) {
  let high = -1;
  for (let top = 12; top >= 4; top--) {
    const run = 31 << top - 4;
    if ((m & run) === run) {
      high = top;
      break;
    }
  }
  if (high < 0 && (m & WHEEL) === WHEEL) high = 3;
  STRAIGHT_HIGH[m] = high;
}
var SHORT_STRAIGHT_HIGH = new Int8Array(MASKS);
var SHORT_WHEEL = 1 << 12 | 15 << 4;
var LOW_RANKS = 15;
for (let m = 0; m < MASKS; m++) {
  let high = -1;
  for (let top = 12; top >= 8; top--) {
    const run = 31 << top - 4;
    if ((m & run) === run) {
      high = top;
      break;
    }
  }
  if (high < 0 && (m & SHORT_WHEEL) === SHORT_WHEEL) high = 7;
  SHORT_STRAIGHT_HIGH[m] = high;
}
var tier = (strength, category) => strength << 24 | category << 20;
var SD_HIGH_CARD = tier(1, HandCategory.HighCard);
var SD_PAIR = tier(2, HandCategory.Pair);
var SD_TWO_PAIR = tier(3, HandCategory.TwoPair);
var SD_TRIPS = tier(4, HandCategory.ThreeOfAKind);
var SD_STRAIGHT = tier(5, HandCategory.Straight);
var SD_FULL_HOUSE = tier(6, HandCategory.FullHouse);
var SD_FLUSH = tier(7, HandCategory.Flush);
var SD_QUADS = tier(8, HandCategory.FourOfAKind);
var SD_STRAIGHT_FLUSH = tier(9, HandCategory.StraightFlush);
var SHORT_DECK_SCORES = 1 << 24;
function kickers(mask, n, shift) {
  let value = 0;
  for (let i = 0; i < n && mask; i++) {
    const r = HIGH_BIT[mask];
    value |= r << shift;
    shift -= 4;
    mask &= ~(1 << r);
  }
  return value;
}
function scoreMasks(c, d, h, s) {
  const flush = BIT_COUNT[c] >= 5 ? c : BIT_COUNT[d] >= 5 ? d : BIT_COUNT[h] >= 5 ? h : BIT_COUNT[s] >= 5 ? s : 0;
  if (flush) {
    const sf = STRAIGHT_HIGH[flush];
    if (sf >= 0) return 8 << 20 | sf << 16;
  }
  const m1 = c | d | h | s;
  const m4 = c & d & h & s;
  const m3 = c & d & (h | s) | h & s & (c | d);
  const m2 = c & d | c & h | c & s | d & h | d & s | h & s;
  if (m4) {
    const q = HIGH_BIT[m4];
    return 7 << 20 | q << 16 | kickers(m1 & ~(1 << q), 1, 12);
  }
  if (m3) {
    const t = HIGH_BIT[m3];
    const pairs = m2 & ~(1 << t);
    if (pairs) return 6 << 20 | t << 16 | HIGH_BIT[pairs] << 12;
  }
  if (flush) return 5 << 20 | kickers(flush, 5, 16);
  const straight = STRAIGHT_HIGH[m1];
  if (straight >= 0) return 4 << 20 | straight << 16;
  if (m3) {
    const t = HIGH_BIT[m3];
    return 3 << 20 | t << 16 | kickers(m1 & ~(1 << t), 2, 12);
  }
  if (BIT_COUNT[m2] >= 2) {
    const p1 = HIGH_BIT[m2];
    const p2 = HIGH_BIT[m2 & ~(1 << p1)];
    return 2 << 20 | p1 << 16 | p2 << 12 | kickers(m1 & ~(1 << p1) & ~(1 << p2), 1, 8);
  }
  if (m2) {
    const p = HIGH_BIT[m2];
    return 1 << 20 | p << 16 | kickers(m1 & ~(1 << p), 3, 12);
  }
  return kickers(m1, 5, 16);
}
function fiveRanks(m) {
  const r1 = HIGH_BIT[m];
  m ^= 1 << r1;
  const r2 = HIGH_BIT[m];
  m ^= 1 << r2;
  const r3 = HIGH_BIT[m];
  m ^= 1 << r3;
  const r4 = HIGH_BIT[m];
  return r1 << 16 | r2 << 12 | r3 << 8 | r4 << 4 | HIGH_BIT[m ^ 1 << r4];
}
function scoreFiveMasks(c, d, h, s) {
  const m1 = c | d | h | s;
  const odd = c ^ d ^ h ^ s;
  switch (BIT_COUNT[m1]) {
    case 5: {
      const straight = STRAIGHT_HIGH[m1];
      const flush = m1 === c || m1 === d || m1 === h || m1 === s;
      if (straight >= 0) return (flush ? 8 : 4) << 20 | straight << 16;
      return (flush ? 5 << 20 : 0) | fiveRanks(m1);
    }
    case 4: {
      const p = HIGH_BIT[m1 & ~odd];
      return 1 << 20 | p << 16 | kickers(odd, 3, 12);
    }
    case 3: {
      if (BIT_COUNT[odd] === 1) {
        const pairs = m1 & ~odd;
        const p1 = HIGH_BIT[pairs];
        return 2 << 20 | p1 << 16 | HIGH_BIT[pairs & ~(1 << p1)] << 12 | HIGH_BIT[odd] << 8;
      }
      const t = HIGH_BIT[c & d & (h | s) | h & s & (c | d)];
      return 3 << 20 | t << 16 | kickers(m1 & ~(1 << t), 2, 12);
    }
    default: {
      const quads = c & d & h & s;
      if (quads) return 7 << 20 | HIGH_BIT[quads] << 16 | HIGH_BIT[odd] << 12;
      return 6 << 20 | HIGH_BIT[odd] << 16 | HIGH_BIT[m1 & ~odd] << 12;
    }
  }
}
function scoreShortMasks(c, d, h, s) {
  const flush = BIT_COUNT[c] >= 5 ? c : BIT_COUNT[d] >= 5 ? d : BIT_COUNT[h] >= 5 ? h : BIT_COUNT[s] >= 5 ? s : 0;
  if (flush) {
    const sf = SHORT_STRAIGHT_HIGH[flush];
    if (sf >= 0) return SD_STRAIGHT_FLUSH | sf << 16;
  }
  const m1 = c | d | h | s;
  const m4 = c & d & h & s;
  const m3 = c & d & (h | s) | h & s & (c | d);
  const m2 = c & d | c & h | c & s | d & h | d & s | h & s;
  if (m4) {
    const q = HIGH_BIT[m4];
    return SD_QUADS | q << 16 | kickers(m1 & ~(1 << q), 1, 12);
  }
  if (flush) return SD_FLUSH | kickers(flush, 5, 16);
  if (m3) {
    const t = HIGH_BIT[m3];
    const pairs = m2 & ~(1 << t);
    if (pairs) return SD_FULL_HOUSE | t << 16 | HIGH_BIT[pairs] << 12;
  }
  const straight = SHORT_STRAIGHT_HIGH[m1];
  if (straight >= 0) return SD_STRAIGHT | straight << 16;
  if (m3) {
    const t = HIGH_BIT[m3];
    return SD_TRIPS | t << 16 | kickers(m1 & ~(1 << t), 2, 12);
  }
  if (BIT_COUNT[m2] >= 2) {
    const p1 = HIGH_BIT[m2];
    const p2 = HIGH_BIT[m2 & ~(1 << p1)];
    return SD_TWO_PAIR | p1 << 16 | p2 << 12 | kickers(m1 & ~(1 << p1) & ~(1 << p2), 1, 8);
  }
  if (m2) {
    const p = HIGH_BIT[m2];
    return SD_PAIR | p << 16 | kickers(m1 & ~(1 << p), 3, 12);
  }
  return SD_HIGH_CARD | kickers(m1, 5, 16);
}
function scoreHand(cards) {
  const n = cards.length;
  if (n < 5 || n > 7) throw new HoldemError("INVALID_HAND_SIZE", `Expected 5 to 7 cards, got ${n}`);
  let c = 0, d = 0, h = 0, s = 0;
  for (let i = 0; i < n; i++) {
    const card = cards[i];
    const bit2 = 1 << (card >> 2);
    switch (card & 3) {
      case 0:
        c |= bit2;
        break;
      case 1:
        d |= bit2;
        break;
      case 2:
        h |= bit2;
        break;
      default:
        s |= bit2;
    }
  }
  return scoreMasks(c, d, h, s);
}
function scoreShortDeckHand(cards) {
  const n = cards.length;
  if (n < 5 || n > 7) throw new HoldemError("INVALID_HAND_SIZE", `Expected 5 to 7 cards, got ${n}`);
  let c = 0, d = 0, h = 0, s = 0;
  for (let i = 0; i < n; i++) {
    const card = cards[i];
    const bit2 = 1 << (card >> 2);
    switch (card & 3) {
      case 0:
        c |= bit2;
        break;
      case 1:
        d |= bit2;
        break;
      case 2:
        h |= bit2;
        break;
      default:
        s |= bit2;
    }
  }
  if ((c | d | h | s) & LOW_RANKS) throw notInShortDeck(cards);
  return scoreShortMasks(c, d, h, s);
}
function notInShortDeck(cards) {
  const low = Array.from(cards).find((card) => card >> 2 < 4);
  return new HoldemError("CARD_NOT_IN_DECK", `${formatCard(low)} is not in the short deck (it has no 2s, 3s, 4s or 5s)`);
}
function categoryOf(score) {
  return score >> 20 & 15;
}
function compareScores(a, b) {
  return a - b;
}
function compareHands(a, b) {
  const d = scoreHand(a) - scoreHand(b);
  return d > 0 ? 1 : d < 0 ? -1 : 0;
}
function compareShortDeckHands(a, b) {
  const d = scoreShortDeckHand(a) - scoreShortDeckHand(b);
  return d > 0 ? 1 : d < 0 ? -1 : 0;
}
function winners(scores) {
  let best = -1;
  let result = [];
  scores.forEach((score, i) => {
    if (score > best) {
      best = score;
      result = [i];
    } else if (score === best) {
      result.push(i);
    }
  });
  return result;
}
function evaluateHand(cards) {
  const seen = /* @__PURE__ */ new Set();
  for (const card of cards) {
    if (!isCard(card)) throw new HoldemError("INVALID_CARD", `Invalid card value: ${String(card)}`);
    if (seen.has(card)) throw new HoldemError("DUPLICATE_CARD", `Card ${formatCard(card)} is used more than once`);
    seen.add(card);
  }
  return explain(cards, scoreHand(cards));
}
function evaluateShortDeckHand(cards) {
  assertShortDeckCards(cards);
  return explain(cards, scoreShortDeckHand(cards));
}
function explain(cards, score) {
  const category = categoryOf(score);
  const best = bestFive(cards, score, category);
  return { score, category, name: handName(score), description: describeScore(score), cards: best };
}
function scoreRanks(score) {
  const counts = [5, 4, 3, 3, 1, 5, 2, 2, 1][categoryOf(score)];
  const ranks = [];
  for (let i = 0; i < counts; i++) ranks.push(score >> 16 - 4 * i & 15);
  return ranks;
}
function handName(score) {
  const category = categoryOf(score);
  if (category === HandCategory.StraightFlush && (score >> 16 & 15) === 12) return "Royal Flush";
  return CATEGORY_NAMES[category];
}
function describeScore(score) {
  const [a = 0, b = 0] = scoreRanks(score);
  switch (categoryOf(score)) {
    case HandCategory.StraightFlush:
      return a === 12 ? "Royal Flush" : `Straight Flush, ${rankName(a)}-high`;
    case HandCategory.FourOfAKind:
      return `Four of a Kind, ${rankName(a, true)}`;
    case HandCategory.FullHouse:
      return `Full House, ${rankName(a, true)} full of ${rankName(b, true)}`;
    case HandCategory.Flush:
      return `Flush, ${rankName(a)}-high`;
    case HandCategory.Straight:
      return `Straight, ${rankName(a)}-high`;
    case HandCategory.ThreeOfAKind:
      return `Three of a Kind, ${rankName(a, true)}`;
    case HandCategory.TwoPair:
      return `Two Pair, ${rankName(a, true)} and ${rankName(b, true)}`;
    case HandCategory.Pair:
      return `Pair of ${rankName(a, true)}`;
    default:
      return `High Card, ${rankName(a)}`;
  }
}
function bestFive(cards, score, category) {
  const ranks = scoreRanks(score);
  const pool = cards.slice().sort((x, y) => y - x);
  const take = (rank, count, suit = -1) => {
    const out = [];
    for (let i = 0; i < pool.length && out.length < count; i++) {
      const card = pool[i];
      if (card >> 2 === rank && (suit < 0 || (card & 3) === suit)) {
        out.push(card);
        pool.splice(i--, 1);
      }
    }
    return out;
  };
  const straightRanks = (high) => high === 3 ? [3, 2, 1, 0, 12] : high === 7 && score >= SHORT_DECK_SCORES ? [7, 6, 5, 4, 12] : [high, high - 1, high - 2, high - 3, high - 4];
  let flushSuit = -1;
  if (category === HandCategory.Flush || category === HandCategory.StraightFlush) {
    const perSuit = [0, 0, 0, 0];
    for (const card of cards) perSuit[card & 3]++;
    flushSuit = perSuit.findIndex((n) => n >= 5);
  }
  switch (category) {
    case HandCategory.StraightFlush:
    case HandCategory.Straight:
      return straightRanks(ranks[0]).flatMap((r) => take(r, 1, flushSuit));
    case HandCategory.Flush:
      return ranks.flatMap((r) => take(r, 1, flushSuit));
    case HandCategory.FourOfAKind:
      return [...take(ranks[0], 4), ...take(ranks[1], 1)];
    case HandCategory.FullHouse:
      return [...take(ranks[0], 3), ...take(ranks[1], 2)];
    case HandCategory.ThreeOfAKind:
      return [...take(ranks[0], 3), ...take(ranks[1], 1), ...take(ranks[2], 1)];
    case HandCategory.TwoPair:
      return [...take(ranks[0], 2), ...take(ranks[1], 2), ...take(ranks[2], 1)];
    case HandCategory.Pair:
      return [...take(ranks[0], 2), ...ranks.slice(1).flatMap((r) => take(r, 1))];
    default:
      return ranks.flatMap((r) => take(r, 1));
  }
}

// src/omaha.ts
var PAIR_A = new Uint8Array(15);
var PAIR_B = new Uint8Array(15);
var TRIPLE_A = new Uint8Array(10);
var TRIPLE_B = new Uint8Array(10);
var TRIPLE_C = new Uint8Array(10);
var PAIRS = [0, 0, 1, 3, 6, 10, 15];
var TRIPLES = [0, 0, 0, 1, 4, 10];
for (let b = 1, k = 0; b < 6; b++) {
  for (let a = 0; a < b; a++, k++) {
    PAIR_A[k] = a;
    PAIR_B[k] = b;
  }
}
for (let c = 2, k = 0; c < 5; c++) {
  for (let b = 1; b < c; b++) {
    for (let a = 0; a < b; a++, k++) {
      TRIPLE_A[k] = a;
      TRIPLE_B[k] = b;
      TRIPLE_C[k] = c;
    }
  }
}
var TRIPLE_LO = new Int32Array(10);
var TRIPLE_HI = new Int32Array(10);
var triples = 0;
var bit = (card) => 1 << (card >> 2) + ((card & 1) << 4);
var lo = (card) => (card & 2) === 0 ? bit(card) : 0;
var hi = (card) => (card & 2) === 0 ? 0 : bit(card);
function loadOmahaBoard(cards, at, count) {
  triples = TRIPLES[count];
  for (let t = 0; t < triples; t++) {
    const x = cards[at + TRIPLE_A[t]];
    const y = cards[at + TRIPLE_B[t]];
    const z = cards[at + TRIPLE_C[t]];
    TRIPLE_LO[t] = lo(x) | lo(y) | lo(z);
    TRIPLE_HI[t] = hi(x) | hi(y) | hi(z);
  }
}
function bestOmahaScore(cards, at, count) {
  const pairs = PAIRS[count];
  let best = -1;
  for (let p = 0; p < pairs; p++) {
    const x = cards[at + PAIR_A[p]];
    const y = cards[at + PAIR_B[p]];
    const pairLo = lo(x) | lo(y);
    const pairHi = hi(x) | hi(y);
    for (let t = 0; t < triples; t++) {
      const l = pairLo | TRIPLE_LO[t];
      const h = pairHi | TRIPLE_HI[t];
      const s = scoreFiveMasks(l & 8191, l >>> 16, h & 8191, h >>> 16);
      if (s > best) best = s;
    }
  }
  return best;
}
function checkSizes(hole, board) {
  if (hole < 4 || hole > 6) throw new HoldemError("INVALID_HAND_SIZE", `Omaha needs 4 to 6 hole cards, got ${hole}`);
  if (board < 3 || board > 5) throw new HoldemError("INVALID_HAND_SIZE", `Omaha needs 3 to 5 board cards, got ${board}`);
}
function scoreOmahaHand(hole, board) {
  checkSizes(hole.length, board.length);
  loadOmahaBoard(board, 0, board.length);
  return bestOmahaScore(hole, 0, hole.length);
}
function compareOmahaHands(a, b, board) {
  const d = scoreOmahaHand(a, board) - scoreOmahaHand(b, board);
  return d > 0 ? 1 : d < 0 ? -1 : 0;
}
function evaluateOmahaHand(hole, board) {
  assertDistinctCards(hole, board);
  const score = scoreOmahaHand(hole, board);
  const pairs = PAIRS[hole.length];
  const boardTriples = TRIPLES[board.length];
  let used;
  for (let p = 0; p < pairs && !used; p++) {
    for (let t = 0; t < boardTriples && !used; t++) {
      const five = [
        hole[PAIR_A[p]],
        hole[PAIR_B[p]],
        board[TRIPLE_A[t]],
        board[TRIPLE_B[t]],
        board[TRIPLE_C[t]]
      ];
      if (scoreHand(five) === score) used = five;
    }
  }
  const result = explain(used, score);
  const fromHole = (card) => card === used[0] || card === used[1];
  return {
    ...result,
    holeCards: result.cards.filter(fromHole),
    boardCards: result.cards.filter((card) => !fromHole(card))
  };
}

// src/range.ts
var HAND_CLASS = /^([2-9tjqka])([2-9tjqka])([so]?)$/i;
var TOKEN_SEPARATOR = /[\s,;]+/;
function rankIndex(ch) {
  return RANKS.indexOf(ch.toUpperCase());
}
function parseClass(text, token, lowest) {
  const m = HAND_CLASS.exec(text);
  if (!m) throw new HoldemError("INVALID_RANGE", `Invalid hand "${text}" in range token "${token}"`);
  const a = rankIndex(m[1]);
  const b = rankIndex(m[2]);
  if (Math.min(a, b) < lowest) throw notInShortDeck2(text, token);
  const suited = m[3].toLowerCase();
  if (a === b && suited !== "") {
    throw new HoldemError("INVALID_RANGE", `A pair cannot be suited or offsuit: "${text}" in "${token}"`);
  }
  return { high: Math.max(a, b), low: Math.min(a, b), suited };
}
function notInShortDeck2(text, token) {
  const where = text === token ? `"${token}"` : `"${text}" in "${token}"`;
  return new HoldemError("INVALID_RANGE", `${where} needs a 2, 3, 4 or 5, which the short deck does not have`);
}
function classLabel(high, low, suited) {
  return RANKS[high] + RANKS[low] + suited;
}
function combosOf(high, low, suited, out) {
  for (let s1 = 3; s1 >= 0; s1--) {
    for (let s2 = 3; s2 >= 0; s2--) {
      if (high === low) {
        if (s2 >= s1) continue;
      } else if (suited === "s" && s1 !== s2 || suited === "o" && s1 === s2) {
        continue;
      }
      out.push([high * 4 + s1, low * 4 + s2]);
    }
  }
}
function expandToken(token, lowest, out) {
  const lower = token.toLowerCase();
  if (lower === "random" || lower === "any") {
    for (let high = 12; high >= lowest; high--) {
      for (let low = high; low >= lowest; low--) combosOf(high, low, "", out);
    }
    return;
  }
  const dash = token.split("-");
  if (dash.length > 2) throw new HoldemError("INVALID_RANGE", `Invalid range token "${token}"`);
  if (dash.length === 2) {
    const a = parseClass(dash[0], token, lowest);
    const b = parseClass(dash[1], token, lowest);
    const aPair = a.high === a.low;
    const bPair = b.high === b.low;
    if (aPair && bPair) {
      for (let r = Math.max(a.high, b.high); r >= Math.min(a.high, b.high); r--) combosOf(r, r, "", out);
      return;
    }
    if (aPair || bPair || a.suited !== b.suited) {
      throw new HoldemError("INVALID_RANGE", `Both ends of "${token}" must be the same kind of hand`);
    }
    if (a.high === b.high) {
      for (let k = Math.max(a.low, b.low); k >= Math.min(a.low, b.low); k--) combosOf(a.high, k, a.suited, out);
      return;
    }
    if (a.high - a.low === b.high - b.low) {
      const top = a.high > b.high ? a : b;
      const steps = Math.abs(a.high - b.high);
      for (let i = 0; i <= steps; i++) combosOf(top.high - i, top.low - i, a.suited, out);
      return;
    }
    throw new HoldemError(
      "INVALID_RANGE",
      `"${token}" must keep the same top card (e.g. KTs-K8s) or the same gap (e.g. T9s-65s)`
    );
  }
  if (token.endsWith("+")) {
    const c = parseClass(token.slice(0, -1), token, lowest);
    if (c.high === c.low) {
      for (let r = 12; r >= c.high; r--) combosOf(r, r, "", out);
    } else {
      for (let k = c.high - 1; k >= c.low; k--) combosOf(c.high, k, c.suited, out);
    }
    return;
  }
  if (HAND_CLASS.test(token)) {
    const c = parseClass(token, token, lowest);
    combosOf(c.high, c.low, c.suited, out);
    return;
  }
  let cards;
  try {
    cards = parseCards(token);
  } catch {
    throw new HoldemError("INVALID_RANGE", `Invalid range token "${token}"`);
  }
  if (cards.length !== 2) throw new HoldemError("INVALID_RANGE", `"${token}" must name exactly two cards`);
  try {
    assertDistinctCards(cards);
  } catch {
    throw new HoldemError("INVALID_RANGE", `"${token}" uses the same card twice`);
  }
  const [x, y] = cards;
  if (Math.min(x, y) >> 2 < lowest) throw notInShortDeck2(token, token);
  out.push(x > y ? [x, y] : [y, x]);
}
function parseRange(text, options = {}) {
  const game = readGame(options.game);
  if (game === "omaha") {
    throw new HoldemError("INVALID_ARGUMENT", "Range notation describes two-card hands; it is not available for Omaha");
  }
  const lowest = game === "short-deck" ? 4 : 0;
  const normalized = text.trim().replace(/\s*-\s*/g, "-");
  if (normalized === "") throw new HoldemError("INVALID_RANGE", "Range is empty");
  const all = [];
  for (const token of normalized.split(TOKEN_SEPARATOR)) expandToken(token, lowest, all);
  const seen = /* @__PURE__ */ new Set();
  return all.filter(([a, b]) => {
    const key = a * 52 + b;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
function comboClass(combo) {
  if (combo.length !== 2) throw new HoldemError("INVALID_HAND_SIZE", `A combo has exactly 2 cards, got ${combo.length}`);
  assertDistinctCards(combo);
  const [x, y] = combo;
  const high = Math.max(x >> 2, y >> 2);
  const low = Math.min(x >> 2, y >> 2);
  if (high === low) return classLabel(high, low, "");
  return classLabel(high, low, (x & 3) === (y & 3) ? "s" : "o");
}

// src/equity.ts
function binomial(n, k) {
  let r = 1;
  for (let i = 1; i <= k; i++) r = r * (n - k + i) / i;
  return Math.round(r);
}
function readOptions(players, options) {
  const settings = {
    game: readGame(options.game),
    board: options.board ?? [],
    dead: options.dead ?? [],
    exactLimit: options.exactLimit ?? 2e6,
    iterations: options.iterations ?? 2e5,
    random: options.random ?? secureRandom
  };
  if (players < 2 || players > 10) {
    throw new HoldemError("INVALID_ARGUMENT", `Expected 2 to 10 hands, got ${players}`);
  }
  if (settings.board.length > 5) {
    throw new HoldemError("INVALID_ARGUMENT", `Board can have at most 5 cards, got ${settings.board.length}`);
  }
  if (!Number.isInteger(settings.iterations) || settings.iterations < 1) {
    throw new HoldemError("INVALID_ARGUMENT", `iterations must be a positive integer, got ${settings.iterations}`);
  }
  return settings;
}
var Showdown = class {
  constructor(players, board, game, hole = 2) {
    this.players = players;
    this.hole = hole;
    /** Positions in the stub of the cards currently on the board (reused by every enumeration). */
    this.idx = new Int32Array(5);
    this.shortDeck = game === "short-deck";
    this.omaha = game === "omaha";
    this.slots = Array.from({ length: players }, () => {
      const cards = new Array(hole + 5);
      board.forEach((c, i) => cards[hole + i] = c);
      return cards;
    });
    this.first = hole + board.length;
    this.wins = new Float64Array(players);
    this.ties = new Float64Array(players);
    this.shares = new Float64Array(players);
    this.scores = new Int32Array(players);
  }
  /** Puts `card` in the `slot`-th missing board position for every player. */
  place(slot, card) {
    const at = this.first + slot;
    for (let p = 0; p < this.players; p++) this.slots[p][at] = card;
  }
  /** Scores the current cards of every player and credits the winners. */
  settle() {
    const { players, slots, scores, wins, ties, shares, shortDeck, omaha, hole } = this;
    let best = -1;
    let count = 0;
    if (omaha) loadOmahaBoard(slots[0], hole, 5);
    for (let p = 0; p < players; p++) {
      const s = omaha ? bestOmahaScore(slots[p], 0, hole) : shortDeck ? scoreShortDeckHand(slots[p]) : scoreHand(slots[p]);
      scores[p] = s;
      if (s > best) {
        best = s;
        count = 1;
      } else if (s === best) {
        count++;
      }
    }
    if (count === 1) {
      let p = 0;
      while (scores[p] !== best) p++;
      wins[p]++;
      shares[p]++;
      return;
    }
    for (let p = 0; p < players; p++) {
      if (scores[p] !== best) continue;
      ties[p]++;
      shares[p] += 1 / count;
    }
  }
  /** Every way to complete the board from `stub`, settled in turn; returns how many there were. */
  enumerate(stub, missing) {
    const { players, slots, first, idx } = this;
    for (let i = 0; i < missing; i++) idx[i] = i;
    let runouts = 0;
    for (; ; ) {
      for (let k2 = 0; k2 < missing; k2++) {
        const card = stub[idx[k2]];
        for (let p = 0; p < players; p++) slots[p][first + k2] = card;
      }
      this.settle();
      runouts++;
      let k = missing - 1;
      while (k >= 0 && idx[k] === stub.length - missing + k) k--;
      if (k < 0) return runouts;
      idx[k]++;
      for (let j = k + 1; j < missing; j++) idx[j] = idx[j - 1] + 1;
    }
  }
  /** Completes the board with a random draw from the first cards of `deck` (shuffled in place) and settles it. */
  sample(deck, length, missing, random) {
    for (let k = 0; k < missing; k++) {
      const j = k + random.int(length - k);
      const tmp = deck[k];
      deck[k] = deck[j];
      deck[j] = tmp;
      this.place(k, deck[k]);
    }
    this.settle();
  }
  result(runouts) {
    return Array.from({ length: this.players }, (_, p) => ({
      equity: this.shares[p] / runouts,
      win: this.wins[p] / runouts,
      tie: this.ties[p] / runouts
    }));
  }
};
var firstCard = (shortDeck) => shortDeck ? 16 : 0;
function calculateEquity(hands, options = {}) {
  const { game, board, dead, exactLimit, iterations, random } = readOptions(hands.length, options);
  const shortDeck = game === "short-deck";
  const hole = game === "omaha" ? omahaHoleCards(hands) : 2;
  hands.forEach((hand, i) => {
    if (hand.length !== hole) throw new HoldemError("INVALID_ARGUMENT", `Hand ${i} must have exactly ${hole} cards, got ${hand.length}`);
  });
  (shortDeck ? assertShortDeckCards : assertDistinctCards)(...hands, board, dead);
  const used = /* @__PURE__ */ new Set([...hands.flat(), ...board, ...dead]);
  const stub = [];
  for (let c = firstCard(shortDeck); c < 52; c++) if (!used.has(c)) stub.push(c);
  const missing = 5 - board.length;
  if (stub.length < missing) throw new HoldemError("NOT_ENOUGH_CARDS", "Not enough cards left to complete the board");
  const table = new Showdown(hands.length, board, game, hole);
  hands.forEach((hand, p) => {
    for (let k = 0; k < hole; k++) table.slots[p][k] = hand[k];
  });
  const exact = binomial(stub.length, missing) <= exactLimit;
  let runouts;
  if (exact) {
    runouts = table.enumerate(stub, missing);
  } else {
    const deck = stub.slice();
    for (let t = 0; t < iterations; t++) table.sample(deck, deck.length, missing, random);
    runouts = iterations;
  }
  return { players: table.result(runouts), runouts, exact };
}
function omahaHoleCards(hands) {
  const n = hands[0].length;
  if (n < 4 || n > 6) throw new HoldemError("INVALID_ARGUMENT", `Omaha hands have 4 to 6 hole cards; hand 0 has ${n}`);
  return n;
}
var MAX_REJECTIONS = 1e5;
function toCombos(range, index, shortDeck) {
  if (typeof range === "string") return parseRange(range, { game: shortDeck ? "short-deck" : "holdem" });
  const seen = /* @__PURE__ */ new Set();
  const combos = [];
  for (const hand of range) {
    if (hand.length !== 2) {
      throw new HoldemError("INVALID_HAND_SIZE", `Range ${index} has a hand with ${hand.length} cards; each needs exactly 2`);
    }
    (shortDeck ? assertShortDeckCards : assertDistinctCards)(hand);
    const combo = hand[0] > hand[1] ? [hand[0], hand[1]] : [hand[1], hand[0]];
    const key = combo[0] * 52 + combo[1];
    if (seen.has(key)) continue;
    seen.add(key);
    combos.push(combo);
  }
  return combos;
}
function calculateRangeEquity(ranges, options = {}) {
  const { game, board, dead, exactLimit, iterations, random } = readOptions(ranges.length, options);
  if (game === "omaha") {
    throw new HoldemError(
      "INVALID_ARGUMENT",
      "calculateRangeEquity does not support Omaha (range notation describes two-card hands); use calculateEquity with exact hands"
    );
  }
  const shortDeck = game === "short-deck";
  (shortDeck ? assertShortDeckCards : assertDistinctCards)(board, dead);
  const blocked = new Uint8Array(52);
  for (const c of board) blocked[c] = 1;
  for (const c of dead) blocked[c] = 1;
  const lists = ranges.map((range, i) => {
    const live = toCombos(range, i, shortDeck).filter(([a, b]) => !blocked[a] && !blocked[b]);
    if (live.length === 0) {
      throw new HoldemError("INVALID_RANGE", `Range ${i} has no hands left once the board and dead cards are removed`);
    }
    return live;
  });
  const players = lists.length;
  const base = [];
  for (let c = firstCard(shortDeck); c < 52; c++) if (!blocked[c]) base.push(c);
  const missing = 5 - board.length;
  const left = base.length - 2 * players;
  if (left < missing) throw new HoldemError("NOT_ENOUGH_CARDS", "Not enough cards left to complete the board");
  const perDeal = binomial(left, missing);
  const taken = new Uint8Array(52);
  const pick = new Int32Array(players);
  const walk = (p, visit) => {
    if (p === players) return visit();
    const list = lists[p];
    for (let i = 0; i < list.length; i++) {
      const [a, b] = list[i];
      if (taken[a] || taken[b]) continue;
      taken[a] = 1;
      taken[b] = 1;
      pick[p] = i;
      const more = walk(p + 1, visit);
      taken[a] = 0;
      taken[b] = 0;
      if (!more) return false;
    }
    return true;
  };
  const cap = perDeal <= exactLimit ? Math.floor(exactLimit / perDeal) : 0;
  let deals = 0;
  walk(0, () => ++deals <= cap);
  if (deals === 0) {
    throw new HoldemError("INVALID_RANGE", "These ranges can never be dealt together: every combination shares a card");
  }
  const exact = deals <= cap;
  const table = new Showdown(players, board, game);
  const seat = () => {
    for (let p = 0; p < players; p++) {
      const [a, b] = lists[p][pick[p]];
      table.slots[p][0] = a;
      table.slots[p][1] = b;
    }
  };
  const stub = new Array(left);
  const fillStub = () => {
    let n = 0;
    for (const c of base) if (!taken[c]) stub[n++] = c;
  };
  let runouts = 0;
  if (exact) {
    walk(0, () => {
      seat();
      fillStub();
      runouts += table.enumerate(stub, missing);
      return true;
    });
  } else {
    const release = (count) => {
      for (let q = 0; q < count; q++) {
        const [a, b] = lists[q][pick[q]];
        taken[a] = 0;
        taken[b] = 0;
      }
    };
    for (let t = 0; t < iterations; t++) {
      for (let failures = 0; ; ) {
        let p = 0;
        for (; p < players; p++) {
          const list = lists[p];
          const i = list.length === 1 ? 0 : random.int(list.length);
          const [a, b] = list[i];
          if (taken[a] || taken[b]) break;
          taken[a] = 1;
          taken[b] = 1;
          pick[p] = i;
        }
        if (p === players) break;
        release(p);
        if (++failures >= MAX_REJECTIONS) {
          throw new HoldemError("INVALID_RANGE", "These ranges overlap too much to sample: almost every deal shares a card");
        }
      }
      seat();
      fillStub();
      table.sample(stub, left, missing, random);
      release(players);
    }
    runouts = iterations;
  }
  return { players: table.result(runouts), runouts, exact, combos: lists.map((l) => l.length) };
}

// src/pots.ts
function validate(contributions) {
  const ids = /* @__PURE__ */ new Set();
  for (const c of contributions) {
    if (typeof c.id !== "string" || c.id === "") throw new HoldemError("INVALID_ARGUMENT", "Every contribution needs a non-empty id");
    if (ids.has(c.id)) throw new HoldemError("INVALID_ARGUMENT", `Duplicate player id "${c.id}"`);
    ids.add(c.id);
    if (!Number.isSafeInteger(c.amount) || c.amount < 0) {
      throw new HoldemError("INVALID_ARGUMENT", `Amount for "${c.id}" must be a non-negative integer, got ${c.amount}`);
    }
  }
  if (!contributions.some((c) => !c.folded)) {
    throw new HoldemError("INVALID_ARGUMENT", "At least one player must not have folded");
  }
}
function buildPots(contributions) {
  validate(contributions);
  const levels = [...new Set(contributions.map((c) => c.amount).filter((a) => a > 0))].sort((a, b) => a - b);
  const pots = [];
  let previous = 0;
  let carry = 0;
  for (const level of levels) {
    let amount = carry;
    for (const c of contributions) amount += Math.min(c.amount, level) - Math.min(c.amount, previous);
    const eligible = contributions.filter((c) => !c.folded && c.amount >= level).map((c) => c.id);
    previous = level;
    if (eligible.length === 0) {
      carry = amount;
      continue;
    }
    carry = 0;
    const last = pots[pots.length - 1];
    if (last && last.eligible.length === eligible.length && last.eligible.every((id, i) => id === eligible[i])) {
      last.amount += amount;
    } else {
      pots.push({ amount, eligible });
    }
  }
  if (carry > 0) {
    const last = pots[pots.length - 1];
    if (last) last.amount += carry;
    else pots.push({ amount: carry, eligible: contributions.filter((c) => !c.folded).map((c) => c.id) });
  }
  return pots;
}
function settlePots(contributions, options = {}) {
  const pots = buildPots(contributions);
  const order = options.oddChipOrder ?? contributions.map((c) => c.id);
  const position = /* @__PURE__ */ new Map();
  order.forEach((id, i) => position.set(id, i));
  contributions.forEach((c, i) => {
    if (!position.has(c.id)) position.set(c.id, order.length + i);
  });
  const scores = options.scores;
  const scoreOf = (id) => {
    const s = scores instanceof Map ? scores.get(id) : scores?.[id];
    if (typeof s !== "number" || Number.isNaN(s)) {
      throw new HoldemError("MISSING_SCORE", `No showdown score for "${id}"`);
    }
    return s;
  };
  const payouts = {};
  for (const c of contributions) payouts[c.id] = 0;
  const settled = pots.map((pot) => {
    let potWinners = pot.eligible;
    if (pot.eligible.length > 1) {
      let best = -Infinity;
      for (const id of pot.eligible) best = Math.max(best, scoreOf(id));
      potWinners = pot.eligible.filter((id) => scoreOf(id) === best);
    }
    potWinners = potWinners.slice().sort((x, y) => position.get(x) - position.get(y));
    const base = Math.floor(pot.amount / potWinners.length);
    let remainder = pot.amount - base * potWinners.length;
    const shares = {};
    for (const id of potWinners) {
      const share = base + (remainder > 0 ? 1 : 0);
      if (remainder > 0) remainder--;
      shares[id] = share;
      payouts[id] += share;
    }
    return { amount: pot.amount, eligible: pot.eligible, winners: potWinners, shares };
  });
  const net = {};
  for (const c of contributions) net[c.id] = payouts[c.id] - c.amount;
  return { pots: settled, payouts, net };
}

export { Deck, HandCategory, HoldemError, RANKS, SUITS, ShortDeck, assertDistinctCards, buildPots, calculateEquity, calculateRangeEquity, categoryOf, comboClass, compareHands, compareOmahaHands, compareScores, compareShortDeckHands, createDeck, createSecureRandom, createSeededRandom, createShortDeck, describeScore, evaluateHand, evaluateOmahaHand, evaluateShortDeckHand, formatCard, formatCards, handName, isCard, makeCard, parseCard, parseCards, parseRange, rankName, rankOf, scoreHand, scoreOmahaHand, scoreShortDeckHand, secureRandom, settlePots, shuffle, shuffled, suitOf, winners };
