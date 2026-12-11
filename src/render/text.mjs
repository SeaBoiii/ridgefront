// Text drawn on the battlefield scales with the field, so on a phone a 10 px label would show at
// 6 or 7 px. The renderer sets the smallest world size that still reads at 12 screen px, and
// every label asks for at least that.
export const TEXT_MIN = { px: 0 };
export const tpx = (n) => Math.max(n, TEXT_MIN.px);
