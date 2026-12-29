import { useEffect, useState } from "react";

/** Profondimètre : la position dans la page devient une profondeur. */
export function DepthGauge() {
  const [part, setPart] = useState(0);
  useEffect(() => {
    const suivre = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setPart(max > 0 ? Math.min(1, window.scrollY / max) : 0);
    };
    suivre();
    window.addEventListener("scroll", suivre, { passive: true });
    window.addEventListener("resize", suivre);
    return () => {
      window.removeEventListener("scroll", suivre);
      window.removeEventListener("resize", suivre);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed top-1/2 right-5 z-40 hidden h-[50vh] -translate-y-1/2 min-[1360px]:block"
    >
      <div className="relative h-full w-px bg-border">
        <div className="absolute top-0 left-0 w-px bg-primary" style={{ height: `${part * 100}%` }} />
        <div
          className="absolute right-0 flex -translate-y-1/2 translate-x-[5px] items-center gap-3"
          style={{ top: `${part * 100}%` }}
        >
          <span className="font-display text-sm font-semibold whitespace-nowrap tabular-nums">
            {Math.round(part * 40)} m
          </span>
          <span className="size-[11px] rounded-full bg-primary ring-4 ring-primary/25" />
        </div>
      </div>
    </div>
  );
}
