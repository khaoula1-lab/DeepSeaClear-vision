import { Link } from "@tanstack/react-router";

const EQUIPE = ["Khaoula Anjroum", "Khadija Elouarad", "Loubna Souali"];

const SAVOIR_FAIRE = [
  {
    titre: "Explorer les données",
    texte:
      "Contrôle de 31 555 annotations, analyse en composantes principales, détection des images quasi identiques.",
  },
  {
    titre: "Entraîner des réseaux",
    texte:
      "PyTorch, U-Net et ResNet18, transfert d'apprentissage, augmentation physique, mélange de styles et copier-coller.",
  },
  {
    titre: "Évaluer avec rigueur",
    texte:
      "Découpage par domaine, plan d'expériences 2 × 2, intervalles de confiance par bootstrap, analyse des erreurs.",
  },
  {
    titre: "Livrer une démo",
    texte: "Application Gradio, export des modèles au format ONNX et interface web interactive.",
  },
];

export function Team() {
  return (
    <section id="equipe" className="conteneur scroll-mt-20 py-24 md:py-32">
      <h2 className="titre max-w-3xl">Trois ingénieures en plongée</h2>
      <ul className="mt-10 grid gap-6 md:grid-cols-3">
        {EQUIPE.map((nom) => (
          <li key={nom} className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="flex size-20 shrink-0 items-center justify-center rounded-full border-2 border-primary/60 bg-cobalt/60 font-display text-2xl font-bold shadow-[0_0_40px_-8px_var(--primary)]"
            >
              {nom
                .split(" ")
                .map((p) => p[0])
                .join("")}
            </span>
            <span className="font-display text-2xl leading-tight font-semibold">{nom}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-16 border-t">
        {SAVOIR_FAIRE.map((s) => (
          <div key={s.titre} className="grid gap-2 border-b py-6 md:grid-cols-[18rem_1fr]">
            <dt className="font-display text-xl font-semibold text-primary">{s.titre}</dt>
            <dd className="max-w-2xl text-muted-foreground">{s.texte}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-20 text-center">
        <p className="titre">À vous de plonger</p>
        <p className="mx-auto mt-4 max-w-md text-muted-foreground">
          Six images réelles. Trouvez les déchets avant notre modèle.
        </p>
        <Link
          to="/mission"
          className="mt-7 inline-block rounded-full bg-primary px-8 py-3.5 font-semibold text-primary-foreground hover:bg-primary/85"
        >
          Jouer la mission
        </Link>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="conteneur border-t py-10 pl-20 text-sm text-muted-foreground">
      DeepSea Vision, rapport de projet 2026–2027. Images :{" "}
      <a
        className="underline hover:text-foreground"
        href="https://doi.org/10.4121/4f1dff25-e157-4399-a5d4-478055461689.v1"
        target="_blank"
        rel="noreferrer"
      >
        SeaClear Marine Debris Dataset
      </a>
      , Đuraš et al., CC BY 4.0, recadrées à partir des figures du rapport.
    </footer>
  );
}
