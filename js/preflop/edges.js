// Lowest hand: name the lowest hand a seat opens in one row of the chart.
// It runs on the shared spot drill, so it looks and behaves like every other drill.
import { spotDrill } from '../spotdrill.js';
import { dealAt, optionsAt } from '../players.js';
import { OPEN_CHARTS } from '../play.js';
import { TOPIC, pickRow, edgeSpot, SEAT_OPTIONS, seatsFor, isSeatFilter } from './model.js';

const ROUND = 12;
const LOG = 'open/edges';
let seatFilter = 'ALL';

/** The next row to ask about, as a spot. */
export const nextEdgeSpot = (filter = () => seatFilter) => (round) => {
  round.asked = round.asked || [];
  const it = pickRow(dealAt('open', seatsFor(filter())).seats, round.asked);
  round.asked.push(`${it.seat}:${it.row}`);
  return edgeSpot(it.seat, it.row, OPEN_CHARTS[it.seat]);
};

export function edgesDrill(root, params = {}) {
  if (isSeatFilter(params.filter)) seatFilter = params.filter;
  return spotDrill(root, {
    title: 'Lowest hand',
    back: 'ch-open',
    topic: TOPIC,
    bucket: 'edges',
    total: ROUND,
    log: LOG,
    filter: { label: 'Practise', options: optionsAt('open', SEAT_OPTIONS, seatFilter), get: () => seatFilter, set: (v) => { seatFilter = v; } },
    next: nextEdgeSpot(),
  });
}
