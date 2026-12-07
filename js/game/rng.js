// The game's random numbers: seeded, and with a state that can be saved and put
// back, so a game interrupted mid-hand carries on exactly as it would have.
// (holdem-core's seeded generator keeps its state private, so this is the same
// generator, xoshiro128**, written out with the state in reach.)
//
// The opponent engine (opp/) takes any object with int, float and normal.

const rotl = (x, k) => (x << k) | (x >>> (32 - k));

// Four 32-bit words from any seed (a number or a string), well mixed.
function hashSeed(seed) {
  const text = String(seed);
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = rotl(h, 13);
  }
  const word = () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
  return [word(), word(), word(), word()];
}

/**
 * A generator from a seed, or from a state saved earlier with `.state()`.
 *   int(n)    a whole number 0..n-1
 *   float()   a number strictly between 0 and 1
 *   normal()  a standard normal draw
 *   state()   plain data to hand back to makeRng later
 *   set(s)    puts the generator at a saved state, for everyone who holds it
 */
export function makeRng(seedOrState) {
  const saved = seedOrState && typeof seedOrState === 'object' ? seedOrState : null;
  let [a, b, c, d] = saved ? saved.s : hashSeed(seedOrState);
  let spare = saved ? saved.spare : null; // normals come in pairs: the second waits here
  if ((a | b | c | d) === 0) a = 1;

  const next = () => {
    const result = Math.imul(rotl(Math.imul(b, 5), 7), 9) >>> 0;
    const t = b << 9;
    c ^= a; d ^= b; b ^= c; a ^= d; c ^= t;
    d = rotl(d, 11);
    return result;
  };
  const int = (n) => {
    // reject the top sliver so every value is equally likely
    const limit = 4294967296 - (4294967296 % n);
    let x = next();
    while (x >= limit) x = next();
    return x % n;
  };
  const float = () => (int(1073741824) + 0.5) / 1073741824;
  const normal = () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    const radius = Math.sqrt(-2 * Math.log(float()));
    const angle = 2 * Math.PI * float();
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
  const set = (state) => { [a, b, c, d] = state.s; spare = state.spare; };
  return { int, float, normal, state: () => ({ s: [a, b, c, d], spare }), set };
}

/** A seed nobody chose: for a new game when none is given. */
export const freshSeed = () => Math.floor(Math.random() * 2147483647) + 1;
