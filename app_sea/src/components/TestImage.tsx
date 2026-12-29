import { useState } from "react";
import { clahe, degrader, tenseur } from "@/lib/pipeline";

const ORT = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/";
const W = 512,
  H = 288;
const SEUIL = Math.log(0.2 / 0.8); // probabilité 0,2 exprimée en logit
const NIVEAUX: Record<string, [number, number] | null> = {
  aucune: null,
  niveau1: [0.8, 0.15],
  niveau2: [1.6, 0.35],
  niveau3: [2.4, 0.6],
};

let chargement: Promise<any> | null = null;

async function lireModele(nom: string) {
  const bouts = await Promise.all(
    [0, 1].map(async (i) => {
      const res = await fetch(`/models/${nom}.part${i}`);
      if (!res.ok) throw new Error(`${nom}.part${i} : ${res.status}`);
      return res.arrayBuffer();
    }),
  );
  return new Uint8Array(await new Blob(bouts).arrayBuffer());
}
async function chargerModeles() {
  await new Promise<void>((ok, ko) => {
    if ((window as any).ort) return ok();
    const s = document.createElement("script");
    s.src = ORT + "ort.min.js";
    s.onload = () => ok();
    s.onerror = () => ko(new Error("onnxruntime inaccessible"));
    document.head.append(s);
  });
  const ort = (window as any).ort;
  ort.env.wasm.wasmPaths = ORT;
  ort.env.wasm.numThreads = 1;
  const m2 = await ort.InferenceSession.create(await lireModele("m2"));
  const m4 = await ort.InferenceSession.create(await lireModele("m4"));
  return { ort, sessions: { M2: m2, M4: m4 } };
}

async function lire(fichier: File) {
  const img = await createImageBitmap(fichier);
  const k = Math.min(W / img.width, H / img.height);
  const w = Math.max(1, Math.round(img.width * k));
  const h = Math.max(1, Math.round(img.height * k));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const rgb = new Uint8Array(3 * w * h);
  for (let i = 0; i < w * h; i++) rgb.set(d.subarray(4 * i, 4 * i + 3), 3 * i);
  return { rgb, w, h };
}

function enUrl(rgb: Uint8Array, w: number, h: number, masque?: Uint8Array) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const image = new ImageData(w, h);
  const couleur = [255, 40, 200];
  for (let i = 0; i < w * h; i++) {
    for (let k = 0; k < 3; k++) {
      const v = rgb[3 * i + k];
      image.data[4 * i + k] = masque?.[i] ? (v + couleur[k]) / 2 : v;
    }
    image.data[4 * i + 3] = 255;
  }
  c.getContext("2d")!.putImageData(image, 0, 0);
  return c.toDataURL("image/png");
}

type Resultat = { entree: string; modeles: { nom: string; image: string; part: number }[] };

export default function TestImage() {
  const [fichier, setFichier] = useState<File | null>(null);
  const [niveau, setNiveau] = useState("aucune");
  const [data, setData] = useState<Resultat | null>(null);
  const [etat, setEtat] = useState("");
  const [occupe, setOccupe] = useState(false);

  async function analyser() {
    if (!fichier) return;
    setOccupe(true);
    setData(null);
    try {
      setEtat("Chargement des modèles (environ 100 Mo au premier essai)…");
      chargement ??= chargerModeles();
      const { ort, sessions } = await chargement;
      setEtat("Analyse en cours…");
      await new Promise((r) => setTimeout(r, 50));

      const { rgb, w, h } = await lire(fichier);
      let entree = clahe(rgb, w, h);
      const n = NIVEAUX[niveau];
      if (n) entree = degrader(entree, w, h, n[0], n[1]);
      const t = tenseur(entree, w, h);

      const modeles: Resultat["modeles"] = [];
      for (const [nom, session] of Object.entries(sessions) as [string, any][]) {
        const sortie = await session.run({
          image: new ort.Tensor("float32", t.data, [1, 3, H, W]),
        });
        const masque = new Uint8Array(w * h);
        let total = 0;
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const oui = sortie.logits.data[(y + t.y0) * W + x + t.x0] >= SEUIL ? 1 : 0;
            masque[y * w + x] = oui;
            total += oui;
          }
        modeles.push({ nom, image: enUrl(entree, w, h, masque), part: (100 * total) / (w * h) });
      }
      setData({ entree: enUrl(entree, w, h), modeles });
      setEtat("");
    } catch (e) {
      console.error(e);
      chargement = null;
      setEtat("L’analyse a échoué. Vérifiez votre connexion et réessayez.");
    } finally {
      setOccupe(false);
    }
  }

  return (
    <section id="tester" className="mx-auto max-w-5xl px-4 py-16">
      <h2 className="text-3xl font-semibold">Testez vos images</h2>
      <p className="mt-2 text-muted-foreground">
        L’analyse se fait dans votre navigateur : l’image n’est pas envoyée.
      </p>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <input
          type="file"
          accept="image/*"
          aria-label="Image à analyser"
          className="file:mr-3 file:cursor-pointer file:rounded file:border file:bg-background file:px-4 file:py-2 file:text-foreground"
          onChange={(e) => {
            setFichier(e.target.files?.[0] ?? null);
            setData(null);
          }}
        />
        <label>
          Dégradation{" "}
          <select
            className="rounded border bg-background p-2"
            value={niveau}
            onChange={(e) => setNiveau(e.target.value)}
          >
            <option value="aucune">Aucune</option>
            <option value="niveau1">Niveau 1</option>
            <option value="niveau2">Niveau 2</option>
            <option value="niveau3">Niveau 3</option>
          </select>
        </label>
        <button
          className="rounded border px-5 py-2 font-medium disabled:opacity-50"
          disabled={!fichier || occupe}
          onClick={analyser}
        >
          Analyser
        </button>
      </div>
      <p className="mt-4" role="status">
        {etat}
      </p>
      {data && (
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <figure>
            <img src={data.entree} alt="Image analysée" className="w-full rounded" />
            <figcaption>Image analysée</figcaption>
          </figure>
          {data.modeles.map((m) => (
            <figure key={m.nom}>
              <img src={m.image} alt={`Détection ${m.nom}`} className="w-full rounded" />
              <figcaption>
                {m.nom} : {m.part.toFixed(2)} % de pixels détectés
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
