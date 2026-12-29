export function clahe(rgb: Uint8Array, w: number, h: number): Uint8Array;
export function degrader(
  rgb: Uint8Array,
  w: number,
  h: number,
  d: number,
  brume: number,
): Uint8Array;
export function tenseur(
  rgb: Uint8Array,
  w: number,
  h: number,
): { data: Float32Array; x0: number; y0: number };
