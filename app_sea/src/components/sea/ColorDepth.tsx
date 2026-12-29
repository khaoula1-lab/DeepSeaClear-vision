import { useEffect, useRef, useState } from "react";

import { Slider } from "@/components/ui/slider";
import { conservation, degrader, PALIERS, voilePour } from "@/lib/degrade";
import { chargerImage, fr, lirePixels, media } from "@/lib/media";

const W = 576;
const H = 292;
const CANAUX = [
  { nom: "Rouge", classe: "bg-fausse" },
  { nom: "Vert", classe: "bg-trouve" },
  { nom: "Bleu", classe: "bg-manque" },
];

export function ColorDepth() {
  const [d, setD] = useState(0);
  const [source, setSource] = useState<Uint8Array | null>(null);
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    chargerImage(media("demo0-in.jpg"))
      .then((img) => {
        const rgba = lirePixels(img, W, H);
        const rgb = new Uint8Array(3 * W * H);
        for (let i = 0; i < W * H; i++) rgb.set(rgba.subarray(4 * i, 4 * i + 3), 3 * i);
        setSource(rgb);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx || !source) return;
    const id = requestAnimationFrame(() => {
      const rgb = d > 0 ? degrader(source, W, H, d, voilePour(d)) : source;
      const image = ctx.createImageData(W, H);
      for (let i = 0; i < W * H; i++) {
        image.data.set(rgb.subarray(3 * i, 3 * i + 3), 4 * i);
        image.data[4 * i + 3] = 255;
      }
      ctx.putImageData(image, 0, 0);
    });
    return () => cancelAnimationFrame(id);
  }, [d, source]);

  const reste = conservation(d);

  return (
    <section id="couleurs" className="conteneur scroll-mt-20 py-24 md:py-32">
      <h2 className="titre max-w-3xl">Sous l'eau, le rouge disparaît en premier</h2>
      <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
        Descendez avec le curseur : l'image subit en direct la même dégradation que celle de nos
        tests (absorption, flou, perte de contraste et voile).
      </p>
      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="hublot p-3">
          <canvas
            ref={ref}
            width={W}
            height={H}
            role="img"
            aria-label="Fond marin avec des bouteilles et des sacs, vu à la profondeur choisie"
            className="block w-full rounded-2xl bg-muted"
          />
          <div className="px-2 pt-5 pb-3">
            <Slider
              value={[d]}
              min={0}
              max={2.4}
              step={0.1}
              onValueChange={([v]) => setD(v ?? 0)}
              aria-label="Profondeur simulée"
            />
            <div className="mt-3 flex flex-wrap justify-between gap-2">
              {PALIERS.map((p) => (
                <button
                  key={p.nom}
                  type="button"
                  aria-pressed={d === p.d}
                  onClick={() => setD(p.d)}
                  className="rounded-full px-3 py-1 text-sm text-muted-foreground hover:text-foreground aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-foreground"
                >
                  {p.nom}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-6">
          <p className="font-display text-2xl font-semibold tabular-nums">
            Profondeur simulée d = {fr(d, 1)}
          </p>
          {CANAUX.map((c, i) => (
            <div key={c.nom}>
              <div className="flex justify-between text-sm">
                <span>{c.nom} conservé</span>
                <span className="font-semibold tabular-nums">
                  {Math.round((reste[i] ?? 0) * 100)} %
                </span>
              </div>
              <div className="mt-2 h-2.5 rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${c.classe}`}
                  style={{ width: `${(reste[i] ?? 0) * 100}%` }}
                />
              </div>
            </div>
          ))}
          <div className="border-t pt-5">
            <p className="font-display text-xl">
              I<sub>c</sub> = J<sub>c</sub> · e<sup>−β<sub>c</sub>d</sup>
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Chaque couleur c s'éteint à sa vitesse β : 0,70 pour le rouge, 0,22 pour le vert, 0,08
              pour le bleu.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
