import { Link } from "@tanstack/react-router";

const LIENS = [
  { hash: "couleurs", nom: "Couleurs" },
  { hash: "donnees", nom: "Données" },
  { hash: "modeles", nom: "Modèles" },
  { hash: "vision", nom: "Vision" },
  { hash: "equipe", nom: "Équipe" },
];

export function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-8 text-primary" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="3.5" fill="currentColor" />
      <path d="M7.5 16a8.5 8.5 0 0 0 17 0" stroke="currentColor" strokeWidth="2.4" />
      <path d="M2.5 16a13.5 13.5 0 0 0 27 0" stroke="currentColor" strokeWidth="2.4" />
    </svg>
  );
}

export function Header() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 border-b bg-background/70 backdrop-blur-md">
      <div className="conteneur flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex shrink-0 items-center gap-2 font-display text-lg font-bold">
          <Logo />
          DeepSea Vision
        </Link>
        <nav aria-label="Étapes de la plongée" className="hidden gap-6 text-sm md:flex">
          {LIENS.map((l) => (
            <Link
              key={l.hash}
              to="/"
              hash={l.hash}
              className="text-muted-foreground hover:text-foreground"
            >
              {l.nom}
            </Link>
          ))}
        </nav>
        <Link
          to="/mission"
          className="shrink-0 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/85"
        >
          Jouer la mission
        </Link>
      </div>
    </header>
  );
}
