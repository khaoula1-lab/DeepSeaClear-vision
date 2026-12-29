import { describe, expect, it } from "vitest";

import { conservation } from "../lib/degrade";
import { noterModele, noterPlongeur, taches } from "../lib/scoring";

const W = 40;
const H = 20;

/** Masque avec des rectangles [x, y, largeur, hauteur]. */
function masque(...rects: [number, number, number, number][]) {
  const m = new Uint8Array(W * H);
  for (const [x, y, l, h] of rects)
    for (let j = y; j < y + h; j++) for (let i = x; i < x + l; i++) m[j * W + i] = 1;
  return m;
}
const vide = masque();

describe("règles de la mission", () => {
  it("un modèle trouve un déchet s'il en couvre au moins un quart", () => {
    const verite = masque([0, 0, 10, 10]);
    expect(noterModele(masque([0, 0, 5, 5]), vide, verite, W, H).trouves).toBe(1);
    expect(noterModele(masque([0, 0, 4, 5]), vide, verite, W, H).trouves).toBe(0);
  });

  it("les taches de moins de 40 pixels sont ignorées", () => {
    expect(taches(masque([0, 0, 13, 3]), W, H)).toHaveLength(0);
    expect(taches(masque([0, 0, 8, 5]), W, H)).toHaveLength(1);
  });

  it("les repères du plongeur comptent les trouvailles et les fausses alertes", () => {
    const verite = masque([0, 0, 10, 10]);
    const score = noterPlongeur(
      [
        [5, 5],
        [35, 15],
      ],
      verite,
      W,
      H,
    );
    expect(score).toEqual({ total: 1, trouves: 1, fausses: 1 });
  });
});

describe("absorption de l'eau", () => {
  it("au palier 3, il reste 19 % du rouge (tableau 23)", () => {
    expect(Math.round(conservation(2.4)[0] * 100)).toBe(19);
  });
});
