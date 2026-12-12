// Walkthroughs: each concept shown at the table, one step at a time.
//
// The ideas come from the source book; the wording is this app's own, kept
// short and concrete. A step shows one thing and says one thing. Where a step
// names the right play, `expect` names the engine that must agree with it, and
// the tests hold the two together.
//
// Each chapter keeps its lessons in a file of its own under ./lessons/.
// See js/walkthrough.js for what a step may carry.
import table from './lessons/table.js';
import open from './lessons/open.js';
import threebet from './lessons/threebet.js';
import coldcall from './lessons/coldcall.js';
import limp from './lessons/limp.js';
import squeeze from './lessons/squeeze.js';
import blinds from './lessons/blinds.js';
import maths from './lessons/maths.js';
import flop from './lessons/flop.js';
import cbet from './lessons/cbet.js';

export const LESSONS = [...table, ...open, ...threebet, ...coldcall, ...limp, ...squeeze, ...blinds, ...maths, ...flop, ...cbet];

export const lessonsFor = (chapter) => LESSONS.filter((l) => l.chapter === chapter);
