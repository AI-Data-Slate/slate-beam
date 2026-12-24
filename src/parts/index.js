// The parts library. A part is one file; adding it here is all it takes to make it usable. See docs/NEW_PART.md.
import bars from './bars.js';
import curve from './curve.js';
import descent from './descent.js';
import flow from './flow.js';
import line from './line.js';
import number from './number.js';
import portrait from './portrait.js';
import rank from './rank.js';
import scatter from './scatter.js';
import timeline from './timeline.js';
import transformer from './transformer.js';

export const PARTS = { bars, line, scatter, number, timeline, flow, descent, transformer, curve, rank, portrait };
