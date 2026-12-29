const fichiers = import.meta.glob<string>("../assets/sea/*.{jpg,png}", {
  eager: true,
  import: "default",
  query: "?url",
});

/** URL d'une image du projet, à partir de son nom de fichier. */
export function media(nom: string): string {
  return fichiers[`../assets/sea/${nom}`] ?? "";
}

export function chargerImage(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ko(new Error(`image illisible : ${src}`));
    img.src = src;
  });
}

/** Pixels RGBA d'une image redimensionnée. */
export function lirePixels(img: HTMLImageElement, w: number, h: number): Uint8ClampedArray {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) throw new Error("canvas indisponible");
  x.drawImage(img, 0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
}

export const fr = (n: number, decimales = 3) =>
  n.toLocaleString("fr-FR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
