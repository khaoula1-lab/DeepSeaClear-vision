/** Règles de score de la mission, reprises de la démo du projet. */
export const TAILLE_MIN = 40;
export const RAYON_TOUCHE = 8;

export type Masque = ArrayLike<number | boolean>;
export type Point = readonly [number, number];
export type Score = { total: number; trouves: number; fausses: number };

/** Taches connexes (8 voisins) d'au moins TAILLE_MIN pixels. */
export function taches(m: Masque, w: number, h: number): number[][] {
  const vu = new Uint8Array(w * h);
  const res: number[][] = [];
  for (let s = 0; s < w * h; s++) {
    if (!m[s] || vu[s]) continue;
    vu[s] = 1;
    const t = [s];
    for (let k = 0; k < t.length; k++) {
      const p = t[k] ?? 0;
      const x = p % w;
      const y = Math.floor(p / w);
      for (let dy = -1; dy < 2; dy++)
        for (let dx = -1; dx < 2; dx++) {
          const a = x + dx;
          const b = y + dy;
          const i = b * w + a;
          if (a >= 0 && a < w && b >= 0 && b < h && m[i] && !vu[i]) {
            vu[i] = 1;
            t.push(i);
          }
        }
    }
    if (t.length >= TAILLE_MIN) res.push(t);
  }
  return res;
}

/** Un modèle « trouve » un déchet s'il en couvre au moins un quart. */
export function noterModele(
  trouvePixels: Masque,
  faussesPixels: Masque,
  verite: Masque,
  w: number,
  h: number,
): Score {
  const objets = taches(verite, w, h);
  return {
    total: objets.length,
    trouves: objets.filter((o) => o.filter((i) => trouvePixels[i]).length >= o.length / 4).length,
    fausses: taches(faussesPixels, w, h).filter((t) => !t.some((i) => verite[i])).length,
  };
}

/** Un repère du plongeur compte s'il tombe à moins de RAYON_TOUCHE pixels d'un déchet. */
export function noterPlongeur(
  reperes: readonly Point[],
  verite: Masque,
  w: number,
  h: number,
): Score {
  const objets = taches(verite, w, h);
  const touche = (o: number[], [x, y]: Point) =>
    o.some((i) => Math.hypot((i % w) - x, Math.floor(i / w) - y) <= RAYON_TOUCHE);
  return {
    total: objets.length,
    trouves: objets.filter((o) => reperes.some((p) => touche(o, p))).length,
    fausses: reperes.filter((p) => !objets.some((o) => touche(o, p))).length,
  };
}
