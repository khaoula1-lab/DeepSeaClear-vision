/**
 * Dégradation sous-marine simulée, identique à celle de l'évaluation du rapport
 * (tableau 23) : absorption, flou, perte de contraste puis voile.
 * Les images sont des tableaux RGB (3 valeurs par pixel).
 */
export const BETA = [0.7, 0.22, 0.08] as const;
const VOILE = [150, 205, 200] as const;

/** Paliers évalués dans le rapport : [profondeur d, intensité du voile h]. */
export const PALIERS = [
  { nom: "Eau claire", d: 0, h: 0 },
  { nom: "Palier 1", d: 0.8, h: 0.15 },
  { nom: "Palier 2", d: 1.6, h: 0.35 },
  { nom: "Palier 3", d: 2.4, h: 0.6 },
] as const;

/** Voile associé à une profondeur, interpolé entre les paliers. */
export function voilePour(d: number): number {
  for (let i = 1; i < PALIERS.length; i++) {
    const a = PALIERS[i - 1];
    const b = PALIERS[i];
    if (a && b && d <= b.d) return a.h + ((b.h - a.h) * (d - a.d)) / (b.d - a.d);
  }
  return 0.6;
}

/** Part de chaque couleur (R, V, B) conservée à la profondeur d. */
export function conservation(d: number): [number, number, number] {
  return [Math.exp(-BETA[0] * d), Math.exp(-BETA[1] * d), Math.exp(-BETA[2] * d)];
}

function miroir(i: number, n: number) {
  while (i < 0 || i >= n) i = i < 0 ? -i : 2 * n - 2 - i;
  return i;
}

export function degrader(
  rgb: Uint8Array,
  w: number,
  h: number,
  d: number,
  brume: number,
): Uint8Array {
  const N = w * h;
  const x = new Float32Array(3 * N);
  for (let i = 0; i < 3 * N; i++) x[i] = (rgb[i] ?? 0) * Math.exp(-(BETA[i % 3] ?? 0) * d);
  const s = 0.5 + 0.9 * d;
  const r = Math.floor(3 * s);
  const k: number[] = [];
  for (let i = -r; i <= r; i++) k.push(Math.exp(-(i * i) / (2 * s * s)));
  const tot = k.reduce((p, q) => p + q, 0);
  const passe = (src: Float32Array, horizontal: boolean) => {
    const dst = new Float32Array(3 * N);
    for (let y = 0; y < h; y++)
      for (let px = 0; px < w; px++) {
        let v0 = 0;
        let v1 = 0;
        let v2 = 0;
        for (let j = -r; j <= r; j++) {
          const q = 3 * (horizontal ? y * w + miroir(px + j, w) : miroir(y + j, h) * w + px);
          const g = k[j + r] ?? 0;
          v0 += g * (src[q] ?? 0);
          v1 += g * (src[q + 1] ?? 0);
          v2 += g * (src[q + 2] ?? 0);
        }
        const o = 3 * (y * w + px);
        dst[o] = v0 / tot;
        dst[o + 1] = v1 / tot;
        dst[o + 2] = v2 / tot;
      }
    return dst;
  };
  const flou = passe(passe(x, true), false);
  let mu = 0;
  for (let i = 0; i < 3 * N; i++) mu += flou[i] ?? 0;
  mu /= 3 * N;
  const t = Math.exp(-brume);
  const out = new Uint8Array(3 * N);
  for (let i = 0; i < 3 * N; i++) {
    const v = (((flou[i] ?? 0) - mu) * (1 - 0.1 * d) + mu) * t + (VOILE[i % 3] ?? 0) * (1 - t);
    out[i] = Math.max(0, Math.min(255, Math.trunc(v)));
  }
  return out;
}
