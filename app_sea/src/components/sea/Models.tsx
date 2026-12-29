import { useState } from "react";

import { Switch } from "@/components/ui/switch";
import { fr } from "@/lib/media";

// Dice global, test propre puis trois paliers de dégradation (tableau 24).
const MODELES = [
  { cle: "M1", imagenet: false, physique: false, dice: [0.392, 0.398, 0.357, 0.218] },
  { cle: "M2", imagenet: true, physique: false, dice: [0.484, 0.443, 0.366, 0.254] },
  { cle: "M3", imagenet: false, physique: true, dice: [0.364, 0.359, 0.349, 0.328] },
  { cle: "M4", imagenet: true, physique: true, dice: [0.469, 0.519, 0.527, 0.478] },
];
const NIVEAUX = ["Eau claire", "Palier 1", "Palier 2", "Palier 3"];
const X = (i: number) => 60 + i * 170;
const Y = (v: number) => 260 - ((v - 0.15) / 0.45) * 230;

export function Models() {
  const [imagenet, setImagenet] = useState(true);
  const [physique, setPhysique] = useState(true);
  const actif = MODELES.find((m) => m.imagenet === imagenet && m.physique === physique);

  return (
    <section id="modeles" className="conteneur scroll-mt-20 py-24 md:py-32">
      <h2 className="titre max-w-3xl">Quelle connaissance aide le plus le robot ?</h2>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
        Un même réseau U-Net à encodeur ResNet18, quatre entraînements. Activez les deux
        interrupteurs et regardez la courbe réagir.
      </p>

      <div className="mt-12 grid gap-8 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <label className="hublot flex cursor-pointer items-start justify-between gap-4 p-5">
            <span>
              <span className="block font-display text-lg font-semibold">Expérience ImageNet</span>
              <span className="text-sm text-muted-foreground">
                Des poids déjà entraînés sur des millions de photos.
              </span>
            </span>
            <Switch checked={imagenet} onCheckedChange={setImagenet} />
          </label>
          <label className="hublot flex cursor-pointer items-start justify-between gap-4 p-5">
            <span>
              <span className="block font-display text-lg font-semibold">Physique de l'eau</span>
              <span className="text-sm text-muted-foreground">
                Des images assombries comme en profondeur pendant l'entraînement.
              </span>
            </span>
            <Switch checked={physique} onCheckedChange={setPhysique} />
          </label>
          <p className="font-display text-2xl font-semibold" role="status">
            Modèle {actif?.cle} : Dice {fr(actif?.dice[0] ?? 0)} en eau claire,{" "}
            {fr(actif?.dice[3] ?? 0)} au palier 3.
          </p>
        </div>

        <figure className="hublot p-4 md:p-6">
          <svg
            viewBox="0 0 620 300"
            className="w-full"
            role="img"
            aria-label={`Évolution du Dice selon la dégradation, modèle ${actif?.cle} mis en évidence`}
          >
            {[0.2, 0.3, 0.4, 0.5].map((v) => (
              <g key={v}>
                <line x1="40" x2="600" y1={Y(v)} y2={Y(v)} className="stroke-border" />
                <text x="0" y={Y(v) + 5} className="fill-muted-foreground text-[14px]">
                  {fr(v, 1)}
                </text>
              </g>
            ))}
            {NIVEAUX.map((n, i) => (
              <text
                key={n}
                x={X(i)}
                y="292"
                textAnchor="middle"
                className="fill-muted-foreground text-[14px]"
              >
                {n}
              </text>
            ))}
            {[...MODELES]
              .sort((a) => (a.cle === actif?.cle ? 1 : -1))
              .map((m) => {
                const on = m.cle === actif?.cle;
                return (
                  <g key={m.cle} className={on ? "text-primary" : "text-muted-foreground/45"}>
                    <polyline
                      points={m.dice.map((v, i) => `${X(i)},${Y(v)}`).join(" ")}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={on ? 5 : 2}
                      strokeLinejoin="round"
                    />
                    {m.dice.map((v, i) => (
                      <g key={i}>
                        <circle cx={X(i)} cy={Y(v)} r={on ? 6 : 3} fill="currentColor" />
                        {on && (
                          <text
                            x={X(i)}
                            y={Y(v) - 14}
                            textAnchor="middle"
                            className="fill-foreground text-[16px] font-semibold"
                          >
                            {fr(v)}
                          </text>
                        )}
                      </g>
                    ))}
                    <text x={X(3) + 14} y={Y(m.dice[3] ?? 0) + 5} className="fill-current text-[13px]">
                      {m.cle}
                    </text>
                  </g>
                );
              })}
          </svg>
          <figcaption className="mt-3 text-sm text-muted-foreground">
            Dice sur 680 images de test, dégradation simulée. Une seule graine aléatoire : les petits
            écarts sont à lire avec prudence.
          </figcaption>
        </figure>
      </div>
      <p className="mt-10 max-w-3xl font-display text-2xl leading-snug">
        Notre réponse : en eau claire, l'expérience ImageNet compte le plus. En eau trouble, il faut
        lui ajouter la physique de l'eau.
      </p>
    </section>
  );
}
