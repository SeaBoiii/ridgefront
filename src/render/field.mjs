// Where things stand on the painted field, in its own units (600 from top to bottom).
import { GROUND_Y, LANE_DEPTH } from '../data.mjs';

export const HORIZON_Y = 452;   // the horizon of every backdrop is laid on this line
export const GROUND_TOP = 440;  // the far edge of the ground
export const FORT_BASE = 490;   // the foot of a citadel's walls

// The lane has depth: z = 0 is its far edge, 1 its near one. Nearer men stand lower and larger.
export const laneY = (z) => GROUND_Y - LANE_DEPTH / 2 + z * LANE_DEPTH;
export const depth = (z) => 0.87 + z * 0.25;

// Oil and embers burn; a sapper's stakes do not.
export const burns = (hazard) => hazard.kind !== 'stakes';
