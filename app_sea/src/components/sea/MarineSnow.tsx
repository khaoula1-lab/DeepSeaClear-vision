import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

/** Neige marine : particules qui dérivent et fuient doucement le curseur. */
export function MarineSnow() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [fige, setFige] = useState(false);
  const figeRef = useRef(false);
  figeRef.current = fige;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const couleur = getComputedStyle(canvas).color;
    const souris = { x: -999, y: -999 };
    let w = 0;
    let h = 0;
    const taille = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    taille();
    const grains = Array.from({ length: window.innerWidth < 700 ? 60 : 140 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 0.5 + Math.random() * 1.7,
      v: 0.08 + Math.random() * 0.3,
      p: Math.random() * 6.28,
    }));
    let id = 0;
    const image = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = couleur;
      for (const g of grains) {
        if (!figeRef.current && !calme) {
          g.y += g.v;
          g.x += Math.sin(t / 2400 + g.p) * 0.18;
          const dx = g.x - souris.x;
          const dy = g.y - souris.y;
          const d = Math.hypot(dx, dy);
          if (d < 110 && d > 0) {
            g.x += (dx / d) * (1 - d / 110) * 3;
            g.y += (dy / d) * (1 - d / 110) * 3;
          }
          if (g.y > h) g.y = -4;
        }
        ctx.globalAlpha = 0.12 + g.r * 0.18;
        ctx.beginPath();
        ctx.arc(g.x, g.y, g.r, 0, 7);
        ctx.fill();
      }
      id = requestAnimationFrame(image);
    };
    id = requestAnimationFrame(image);
    const bouge = (e: PointerEvent) => {
      souris.x = e.clientX;
      souris.y = e.clientY;
    };
    window.addEventListener("resize", taille);
    window.addEventListener("pointermove", bouge);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", taille);
      window.removeEventListener("pointermove", bouge);
    };
  }, []);

  return (
    <>
      <canvas
        ref={ref}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 text-foreground"
      />
      <button
        type="button"
        onClick={() => setFige((f) => !f)}
        className="fixed bottom-4 left-4 z-40 inline-flex size-10 items-center justify-center rounded-full border bg-card/80 text-muted-foreground backdrop-blur hover:text-foreground"
        aria-label={fige ? "Relancer les particules" : "Figer les particules"}
      >
        {fige ? <Play className="size-4" /> : <Pause className="size-4" />}
      </button>
    </>
  );
}
