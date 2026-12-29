import { fr, media } from "@/lib/media";

// Dice global sur le test propre (tableaux 17 et 21).
const ECHELLE = [
  { nom: "M3, physique seule", dice: 0.364 },
  { nom: "M1, sans aide", dice: 0.392 },
  { nom: "M4, les deux", dice: 0.469 },
  { nom: "M2, ImageNet", dice: 0.484 },
  { nom: "M4 et image retournée (TTA)", dice: 0.495 },
  { nom: "Ensemble M2 et M4", dice: 0.516 },
  { nom: "Ensemble M2 et M4 avec TTA", dice: 0.548 },
];

const ERREURS = [
  {
    img: "err-reflets.jpg",
    titre: "Les reflets de surface",
    texte: "La lumière dessine des formes nettes que le modèle prend pour des déchets.",
  },
  {
    img: "err-cable.jpg",
    titre: "Le gros câble jaune",
    texte: "Une corde est un déchet, un câble de robot non. Leurs formes se ressemblent.",
  },
  {
    img: "err-mire.jpg",
    titre: "La mire en damier",
    texte: "Un objet artificiel « ne ressemble pas au fond », même s'il n'est pas un déchet.",
  },
  {
    img: "err-pneu-pred.jpg",
    titre: "Le pneu oublié",
    texte: "Couvert d'organismes, ce grand pneu (en bleu : manqué) échappe au modèle.",
  },
];

export function Results() {
  return (
    <>
      <section id="resultats" className="conteneur scroll-mt-20 py-24 md:py-32">
        <h2 className="titre max-w-3xl">Notre meilleure configuration : Dice 0,548</h2>
        <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
          Deux modèles et deux orientations de l'image, soit quatre regards moyennés. Intervalle de
          confiance à 95 % : de 0,508 à 0,581. Précision 0,598, rappel 0,506, IoU 0,377.
        </p>
        <ol className="mt-10 space-y-3">
          {ECHELLE.map((c, i) => {
            const meilleur = i === ECHELLE.length - 1;
            return (
              <li
                key={c.nom}
                className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[16rem_minmax(0,1fr)]"
              >
                <span className={meilleur ? "font-semibold" : "text-muted-foreground"}>{c.nom}</span>
                <span className="flex items-center gap-3">
                  <span
                    className={`h-4 rounded-r-full ${meilleur ? "bg-primary shadow-[0_0_24px_var(--primary)]" : "bg-surface"}`}
                    style={{ width: `${(c.dice / 0.6) * 100}%` }}
                  />
                  <span className="tabular-nums">{fr(c.dice)}</span>
                </span>
              </li>
            );
          })}
        </ol>
        <p className="mt-8 max-w-2xl text-muted-foreground">
          Ce n'est pas encore assez pour une collecte autonome : près de la moitié des pixels de
          déchet échappe au modèle. Il peut en revanche signaler les zones à examiner.
        </p>
      </section>

      <section className="conteneur py-24">
        <h2 className="titre max-w-3xl">Là où le robot se trompe</h2>
        <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
          Nous avons regardé nos erreurs une par une. En rouge les fausses alertes, en bleu les
          déchets manqués.
        </p>
        <div className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2">
          {ERREURS.map((e) => (
            <figure key={e.img}>
              <img
                src={media(e.img)}
                alt={e.titre}
                loading="lazy"
                className="aspect-[16/9] w-full rounded-2xl object-cover"
              />
              <figcaption className="mt-3">
                <h3 className="text-xl font-semibold">{e.titre}</h3>
                <p className="mt-1 text-muted-foreground">{e.texte}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </>
  );
}
