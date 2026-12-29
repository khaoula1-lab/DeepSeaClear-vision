import { useEffect, useRef, useState } from "react";
import { Radar } from "lucide-react";

import { chargerImage, fr, lirePixels, media } from "@/lib/media";
import { noterModele, noterPlongeur, type Point, type Score } from "@/lib/scoring";

const W = 496;
const H = 276;
// Domaine et Dice par image de la configuration finale (figure 21).
const STATIONS = [
  { domaine: "Lokrum, caméra SIP", dice: 0 },
  { domaine: "Lokrum, caméra SIP", dice: 0.22 },
  { domaine: "Lokrum, caméra SIP", dice: 0 },
  { domaine: "Lokrum, caméra SIP", dice: 0 },
  { domaine: "Lokrum, caméra Vaquita Gen 2", dice: 0.72 },
  { domaine: "Bistrina, caméra SIP", dice: 0.71 },
];

type Resultat = { vous: Score; modele: Score };

/** Lit le masque annoté et la figure de prédiction (vert : trouvé, rouge : fausse alerte). */
async function analyser(n: number, reperes: Point[]): Promise<Resultat> {
  const [mask, pred] = await Promise.all([
    chargerImage(media(`mission${n + 1}-mask.png`)),
    chargerImage(media(`mission${n + 1}-pred.jpg`)),
  ]);
  const m = lirePixels(mask, W, H);
  const p = lirePixels(pred, W, H);
  const verite = new Uint8Array(W * H);
  const vert = new Uint8Array(W * H);
  const rouge = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const r = p[4 * i] ?? 0;
    const g = p[4 * i + 1] ?? 0;
    const b = p[4 * i + 2] ?? 0;
    verite[i] = (m[4 * i] ?? 0) > 127 ? 1 : 0;
    vert[i] = g > 130 && r < 90 && b < 100 ? 1 : 0;
    rouge[i] = r > 100 && g < 60 && b < 70 ? 1 : 0;
  }
  return {
    vous: noterPlongeur(reperes, verite, W, H),
    modele: noterModele(vert, rouge, verite, W, H),
  };
}

export function MissionGame() {
  const [n, setN] = useState(0);
  const [reperes, setReperes] = useState<Point[]>([]);
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [journal, setJournal] = useState<Record<number, Resultat>>({});
  const [viseur, setViseur] = useState<Point | null>(null);
  const [erreur, setErreur] = useState("");
  const station = useRef(0);
  const s = STATIONS[n];

  useEffect(() => {
    station.current = n;
    setReperes([]);
    setResultat(null);
    setErreur("");
  }, [n]);

  const basculer = (p: Point) => {
    if (resultat) return;
    setReperes((l) => {
      const k = l.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 14);
      return k < 0 ? [...l, p] : l.filter((_, i) => i !== k);
    });
  };

  const sonar = async () => {
    const moi = n;
    try {
      const r = await analyser(moi, reperes);
      if (station.current !== moi) return;
      setResultat(r);
      // Seul le premier sonar de chaque station compte.
      setJournal((j) => (j[moi] ? j : { ...j, [moi]: r }));
    } catch {
      setErreur("Le sonar n'a pas pu lire les images. Rechargez la page.");
    }
  };

  const clavier = (e: React.KeyboardEvent) => {
    const [x, y] = viseur ?? [W / 2, H / 2];
    const pas = e.shiftKey ? 3 : 14;
    const vers: Record<string, Point> = {
      ArrowLeft: [Math.max(0, x - pas), y],
      ArrowRight: [Math.min(W, x + pas), y],
      ArrowUp: [x, Math.max(0, y - pas)],
      ArrowDown: [x, Math.min(H, y + pas)],
    };
    const cible = vers[e.key];
    if (cible) {
      e.preventDefault();
      setViseur(cible);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      basculer([x, y]);
    }
  };

  const joues = Object.values(journal);
  const somme = (qui: keyof Resultat, k: keyof Score) =>
    joues.reduce((a, r) => a + r[qui][k], 0);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div>
        <div className="hublot p-3">
          <div
            role="application"
            tabIndex={0}
            aria-label="Caméra du robot. Touchez les déchets, ou visez avec les flèches puis validez avec Entrée."
            onKeyDown={clavier}
            onBlur={() => setViseur(null)}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              basculer([
                ((e.clientX - r.left) * W) / r.width,
                ((e.clientY - r.top) * H) / r.height,
              ]);
            }}
            data-testid="camera"
            className="relative cursor-crosshair touch-manipulation overflow-hidden rounded-2xl select-none"
          >
            <img
              src={media(`mission${n + 1}-img.jpg`)}
              alt="Vue sous-marine de la station"
              className="block aspect-[496/276] w-full"
            />
            {resultat && (
              <img
                key={n}
                src={media(`mission${n + 1}-pred.jpg`)}
                alt="Prédiction du modèle"
                className="animate-balayage absolute inset-0 size-full"
              />
            )}
            <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full" aria-hidden="true">
              {reperes.map(([x, y]) => (
                <g key={`${x}-${y}`} className="stroke-foreground" fill="none" strokeWidth="2">
                  <circle cx={x} cy={y} r="11" />
                  <circle cx={x} cy={y} r="1.5" />
                </g>
              ))}
              {viseur && (
                <path
                  d={`M${viseur[0] - 16} ${viseur[1]}h32M${viseur[0]} ${viseur[1] - 16}v32`}
                  className="stroke-primary"
                  strokeWidth="2"
                />
              )}
            </svg>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-4 pb-1">
            <p className="text-sm text-muted-foreground">
              Station {n + 1} sur {STATIONS.length}, {s?.domaine}
            </p>
            <ul className="flex flex-wrap gap-4 text-sm">
              {[
                ["bg-trouve", "trouvé"],
                ["bg-fausse", "fausse alerte"],
                ["bg-manque", "manqué"],
              ].map(([c, t]) => (
                <li key={t} className="flex items-center gap-1.5">
                  <span className={`size-3 rounded-sm ${c}`} />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p role="status" className="mt-5 min-h-14 text-lg">
          {erreur ||
            (resultat
              ? `Vous trouvez ${resultat.vous.trouves} déchet(s) sur ${resultat.vous.total}, avec ${resultat.vous.fausses} fausse(s) alerte(s). Le modèle en trouve ${resultat.modele.trouves}, avec ${resultat.modele.fausses} fausse(s) alerte(s) (Dice ${fr(s?.dice ?? 0, 2)}).`
              : "Touchez chaque déchet que vous voyez, puis lancez le sonar.")}
        </p>
      </div>

      <aside className="flex flex-col gap-5">
        {resultat ? (
          <button
            type="button"
            onClick={() => setN((n + 1) % STATIONS.length)}
            className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-primary/85"
          >
            Station suivante
          </button>
        ) : (
          <button
            type="button"
            onClick={sonar}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-primary/85"
          >
            <Radar className="size-5" />
            Lancer le sonar
          </button>
        )}
        <div className="grid grid-cols-6 gap-2" role="group" aria-label="Choisir une station">
          {STATIONS.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Station ${i + 1}`}
              aria-pressed={i === n}
              onClick={() => setN(i)}
              className={`aspect-square rounded-full border text-sm aria-pressed:border-foreground aria-pressed:font-bold ${journal[i] ? "bg-cobalt" : ""}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div className="hublot p-5">
          <h2 className="text-xl font-semibold">Rapport de mission</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {joues.length} station(s) sur {STATIONS.length}. Le premier sonar compte.
          </p>
          <table className="mt-4 w-full text-left text-sm tabular-nums">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 font-normal">Plongeur</th>
                <th className="font-normal">Trouvés</th>
                <th className="font-normal">Fausses</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["vous", "Vous"],
                  ["modele", "Modèle"],
                ] as const
              ).map(([k, nom]) => (
                <tr key={k} className="border-t">
                  <th className="py-2">{nom}</th>
                  <td>
                    {somme(k, "trouves")} sur {somme(k, "total")}
                  </td>
                  <td>{somme(k, "fausses")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-muted-foreground">
          Images de test réelles et prédictions de notre configuration finale. Un modèle « trouve »
          un déchet s'il en couvre au moins un quart ; les taches de moins de 40 pixels sont
          ignorées.
        </p>
      </aside>
    </div>
  );
}
