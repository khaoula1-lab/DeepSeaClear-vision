import { useState } from "react";

import { media } from "@/lib/media";

const SPLITS = {
  train: { nom: "Entraînement", classe: "bg-primary" },
  val: { nom: "Validation", classe: "bg-manque" },
  test: { nom: "Test, jamais vu", classe: "bg-prediction" },
} as const;

const DOMAINES: { cle: string; site: string; camera: string; n: number; split: keyof typeof SPLITS }[] =
  [
    { cle: "marseille", site: "Marseille", camera: "SIP-E323CV", n: 3441, split: "train" },
    { cle: "bistrina-vg2", site: "Bistrina", camera: "Vaquita Gen 2", n: 2069, split: "train" },
    { cle: "jakljan-br", site: "Jakljan", camera: "Bluerobotics HD", n: 241, split: "train" },
    { cle: "slano-br", site: "Slano", camera: "Bluerobotics HD", n: 168, split: "train" },
    { cle: "jakljan-v", site: "Jakljan", camera: "Vaquita", n: 65, split: "train" },
    { cle: "bistrina-br", site: "Bistrina", camera: "Bluerobotics HD", n: 1390, split: "val" },
    { cle: "lokrum-br", site: "Lokrum", camera: "Bluerobotics HD", n: 556, split: "val" },
    { cle: "lokrum-sip", site: "Lokrum", camera: "SIP-E323CV", n: 339, split: "test" },
    { cle: "bistrina-sip", site: "Bistrina", camera: "SIP-E323CV", n: 193, split: "test" },
    { cle: "lokrum-vg2", site: "Lokrum", camera: "Vaquita Gen 2", n: 77, split: "test" },
    { cle: "slano-v", site: "Slano", camera: "Vaquita", n: 71, split: "test" },
  ];

export function Domains() {
  const [choix, setChoix] = useState("marseille");
  const actif = DOMAINES.find((d) => d.cle === choix);

  return (
    <section id="donnees" className="conteneur scroll-mt-20 py-24 md:py-32">
      <h2 className="titre max-w-3xl">Onze mondes sous-marins, cinq sites, une seule mission</h2>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
        8 610 images du jeu SeaClear, prises par des robots en Croatie et à Marseille. La couleur, la
        lumière et la netteté changent d'un site et d'une caméra à l'autre : nous testons donc sur
        des combinaisons que les modèles n'ont jamais vues.
      </p>

      <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Domaines">
            {DOMAINES.map((d) => {
              const taille = 44 + Math.sqrt(d.n) * 1.5;
              return (
                <button
                  key={d.cle}
                  type="button"
                  aria-pressed={choix === d.cle}
                  aria-label={`${d.site}, ${d.camera}, ${d.n} images`}
                  onClick={() => setChoix(d.cle)}
                  className="group relative shrink-0 overflow-hidden rounded-full border-2 border-transparent aria-pressed:border-foreground"
                  style={{ width: taille, height: taille }}
                >
                  <img
                    src={media(`dom-${d.cle}.jpg`)}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover opacity-75 group-hover:opacity-100 group-aria-pressed:opacity-100"
                  />
                  <span
                    className={`absolute bottom-1 left-1/2 size-2.5 -translate-x-1/2 rounded-full ring-2 ring-abysse ${SPLITS[d.split].classe}`}
                  />
                </button>
              );
            })}
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {Object.values(SPLITS).map((s) => (
              <li key={s.nom} className="flex items-center gap-2">
                <span className={`size-2.5 rounded-full ${s.classe}`} />
                {s.nom}
              </li>
            ))}
          </ul>
        </div>
        {actif && (
          <figure className="hublot overflow-hidden" aria-live="polite">
            <img
              src={media(`dom-${actif.cle}.jpg`)}
              alt={`Exemple annoté du site ${actif.site}`}
              loading="lazy"
              className="aspect-[16/9] w-full object-cover"
            />
            <figcaption className="flex flex-wrap items-baseline justify-between gap-3 p-5">
              <span className="font-display text-xl font-semibold">
                {actif.site}, caméra {actif.camera}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {actif.n.toLocaleString("fr-FR")} images, {SPLITS[actif.split].nom.toLowerCase()}
              </span>
              <span className="w-full text-sm text-muted-foreground">
                En rouge les déchets annotés, en bleu les autres objets.
              </span>
            </figcaption>
          </figure>
        )}
      </div>

      <div className="mt-20 grid items-center gap-10 md:grid-cols-2">
        <div
          role="img"
          aria-label="6 carrés allumés sur 100 : la part des pixels de déchet"
          className="grid max-w-sm grid-cols-10 gap-1.5"
        >
          {Array.from({ length: 100 }, (_, i) => (
            <span
              key={i}
              className={`aspect-square rounded-[3px] ${[34, 44, 45, 54, 55, 65].includes(i) ? "bg-prediction shadow-[0_0_14px_var(--prediction)]" : "bg-foreground/10"}`}
            />
          ))}
        </div>
        <div>
          <h3 className="text-3xl font-semibold">Une aiguille dans la mer</h3>
          <p className="mt-4 text-lg text-muted-foreground">
            En moyenne, les déchets n'occupent que 6,09 % des pixels. Et 81,8 % des images ont une
            voisine presque identique, car elles viennent de vidéos. Nous avons donc découpé les
            données par domaine entier, et mesuré le Dice plutôt que l'exactitude.
          </p>
        </div>
      </div>
    </section>
  );
}
