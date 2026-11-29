// The canonical strike order. These six strings are also the svg group ids in
// Phase 04 (#part-arm-left and so on), so the art and the logic cannot drift.

export const STRIKE_PARTS = [
  'head',
  'torso',
  'arm-left',
  'arm-right',
  'leg-left',
  'leg-right',
];

export const MAX_STRIKES = STRIKE_PARTS.length;
