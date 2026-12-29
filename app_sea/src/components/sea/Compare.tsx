import { useState } from "react";

import { PALIERS } from "@/lib/degrade";
import { media } from "@/lib/media";

const bouton =
  "rounded-full px-4 py-1.5 text-sm text-muted-foreground hover:text-foreground aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-foreground";

/** Rideau avant / après sur les sorties réelles de la démo (figure 24). */
export function Compare() {
  const [palier, setPalier] = useState(0);
  const [modele, setModele] = useState<"m2" | "m4">("m4");
  const [rideau, setRideau] = useState(50);

  return (
    <section id="vision" className="conteneur scroll-mt-20 py-24 md:py-32">
      <h2 className="titre max-w-3xl">Voir comme le robot</h2>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
        Glissez le rideau : à gauche la caméra, à droite les pixels que le modèle classe comme
        déchet, en magenta. Puis troublez l'eau.
      </p>
      <div className="hublot mt-10 p-3">
        <div className="relative overflow-hidden rounded-2xl">
          <img
            src={media(`demo${palier}-in.jpg`)}
            alt="Bouteilles et sacs posés sur un fond marin"
            loading="lazy"
            className="block aspect-[576/292] w-full"
          />
          <img
            src={media(`demo${palier}-${modele}.jpg`)}
            alt={`Prédiction du modèle ${modele.toUpperCase()}`}
            loading="lazy"
            className="absolute inset-0 size-full"
            style={{ clipPath: `inset(0 0 0 ${rideau}%)` }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-0.5 bg-foreground"
            style={{ left: `${rideau}%` }}
          >
            <span className="absolute top-1/2 left-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-foreground text-lg font-bold text-background">
              ↔
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={rideau}
            onChange={(e) => setRideau(Number(e.target.value))}
            aria-label="Position du rideau entre la caméra et la prédiction"
            className="absolute inset-0 size-full cursor-ew-resize opacity-0 focus-visible:opacity-30"
          />
        </div>
        <div className="flex flex-wrap justify-between gap-3 px-2 pt-4 pb-1">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Visibilité">
            {PALIERS.map((p, i) => (
              <button
                key={p.nom}
                type="button"
                aria-pressed={palier === i}
                onClick={() => setPalier(i)}
                className={bouton}
              >
                {p.nom}
              </button>
            ))}
          </div>
          <div className="flex gap-1" role="group" aria-label="Modèle">
            {(["m2", "m4"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={modele === m}
                onClick={() => setModele(m)}
                className={bouton}
              >
                {m === "m2" ? "M2, ImageNet" : "M4, ImageNet et physique"}
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Sorties de notre démo, seuil 0,2, sur une image extérieure à notre jeu. Sans masque annoté,
        cet exemple illustre le comportement mais ne le mesure pas.
      </p>
    </section>
  );
}
