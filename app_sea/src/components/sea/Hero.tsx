import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Radar } from "lucide-react";

import { media } from "@/lib/media";

// Contours dessinés sur l'image d'illustration (repère 1792 × 1008).
const OBJETS = [
  {
    nom: "Pneu",
    x: 1150,
    y: 520,
    d: "M955 715C960 660 1040 590 1140 550C1200 530 1270 545 1285 600C1295 660 1220 715 1130 745C1040 775 955 760 955 715Z",
  },
  {
    nom: "Bouteille",
    x: 1000,
    y: 880,
    d: "M1045 795L1110 765L1145 735L1240 710L1265 730L1262 765L1175 805L1115 808L1052 818Z",
  },
  {
    nom: "Filet",
    x: 1560,
    y: 500,
    d: "M1300 690L1330 610L1440 505L1550 530L1610 570L1760 600L1740 660L1600 720L1500 735L1420 790L1290 750Z",
  },
  {
    nom: "Sac plastique",
    x: 1420,
    y: 955,
    d: "M1378 800L1430 775L1470 738L1600 722L1650 760L1668 830L1605 930L1520 925L1450 855L1385 830Z",
  },
];

export function Hero() {
  const [ping, setPing] = useState(0);
  const [lampe, setLampe] = useState({ x: 70, y: 45 });
  const detecte = ping > 0;

  return (
    <section
      className="relative flex min-h-[min(100svh,1100px)] flex-col justify-end overflow-hidden"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setLampe({
          x: ((e.clientX - r.left) / r.width) * 100,
          y: ((e.clientY - r.top) / r.height) * 100,
        });
      }}
    >
      <img
        src={media("abysse.jpg")}
        alt="Un robot sous-marin éclaire un pneu, une bouteille, un filet et un sac posés sur le fond"
        fetchPriority="high"
        className="absolute inset-0 size-full object-cover object-right"
      />
      <svg
        viewBox="0 0 1792 1008"
        preserveAspectRatio="xMaxYMid slice"
        className="absolute inset-0 size-full"
        aria-hidden="true"
      >
        {detecte &&
          OBJETS.map((o, i) => (
            <g
              key={`${o.nom}-${ping}`}
              className="animate-in fade-in duration-500 [animation-fill-mode:both]"
              style={{ animationDelay: `${300 + i * 220}ms` }}
            >
              <path d={o.d} className="fill-prediction/45 stroke-prediction" strokeWidth="3" />
              <text
                x={o.x}
                y={o.y}
                className="fill-foreground stroke-abysse font-display text-[30px] font-semibold [paint-order:stroke]"
                strokeWidth="7"
              >
                {o.nom}
              </text>
            </g>
          ))}
      </svg>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mix-blend-soft-light"
        style={{
          background: `radial-gradient(260px circle at ${lampe.x}% ${lampe.y}%, var(--foreground), transparent 70%)`,
        }}
      />
      {detecte && (
        <span
          key={ping}
          aria-hidden="true"
          className="animate-onde pointer-events-none absolute top-[35%] left-[76%] -mt-[60vmax] -ml-[60vmax] size-[120vmax] rounded-full border-2 border-primary shadow-[0_0_60px_var(--primary),inset_0_0_60px_var(--primary)]"
        />
      )}
      <div className="absolute inset-0 bg-linear-to-t from-background via-background/20 to-transparent" />
      <div className="absolute inset-0 hidden bg-linear-to-r from-background/70 via-background/20 to-transparent md:block" />

      <div className="conteneur relative pt-28 pb-14 md:pb-24">
        <h1 className="max-w-3xl text-[clamp(3.4rem,8.6vw,7.25rem)] leading-[0.88] font-extrabold tracking-tight [font-stretch:78%]">
          DeepSea Vision
        </h1>
        <p className="mt-6 max-w-xl text-xl leading-snug text-foreground md:text-2xl">
          Nous apprenons à un robot à voir les déchets au fond de la mer, pixel par pixel.
        </p>
        <p className="mt-3 text-muted-foreground">
          Un projet de Khaoula Anjroum, Khadija Elouarad et Loubna Souali
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setPing((p) => p + 1)}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground hover:bg-primary/85"
          >
            <Radar className="size-5" />
            Lancer le sonar
          </button>
          <Link
            to="/"
            hash="couleurs"
            className="rounded-full border border-foreground/40 bg-background/40 px-6 py-3 font-semibold backdrop-blur hover:bg-foreground/10"
          >
            Commencer la plongée
          </Link>
        </div>
        <p className="mt-4 text-xs text-muted-foreground" role="status">
          {detecte
            ? "Quatre objets repérés. Image d'illustration : nos vrais résultats sont plus bas."
            : "Image d'illustration."}
        </p>
      </div>
    </section>
  );
}
