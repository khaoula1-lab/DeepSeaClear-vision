"""Prepare l'application web : modeles ONNX + images de test dans docs/.

Usage (a la racine du depot) :
  python tools/export_web.py --cache CHEMIN/seaclear_cache --poids CHEMIN/demo/poids
"""
import argparse, json, sys
from pathlib import Path

import cv2
import numpy as np
import pandas as pd
import torch

RACINE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RACINE / "src"))
import config as C
from augment import apply_clahe
from model import build_model

# Memes domaines de test que dans le notebook d'entrainement
TEST_D = ["Bistrina/SIP-E323CV", "Lokrum/Paralenz Vaquita Gen 2",
          "Lokrum/SIP-E323CV", "Slano/Paralenz Vaquita"]
PAR_DOMAINE, SURFACE_MIN, GRAINE = 3, 100, 42


def exporter_modele(nom, poids, sortie):
    fichiers = list(Path(poids).rglob(f"{nom}_s42/best.pt"))
    if not fichiers:
        sys.exit(f"best.pt de {nom} introuvable dans {poids}")
    m = build_model(pretrained=False)
    m.load_state_dict(torch.load(fichiers[0], map_location="cpu"))
    m.eval()
    torch.onnx.export(m, torch.zeros(1, 3, C.H, C.W), str(sortie), opset_version=17,
                      input_names=["image"], output_names=["logits"], dynamo=False)
    print(f"{sortie.name} : {sortie.stat().st_size / 1e6:.1f} Mo")


def exporter_images(cache, sortie):
    cache = Path(cache)
    X = np.load(cache / f"X_{C.W}x{C.H}.npy", mmap_mode="r")
    Y = np.load(cache / f"Y_{C.W}x{C.H}.npy", mmap_mode="r")
    meta = pd.read_csv(cache / "meta.csv")
    domaines = meta["path"].map(lambda p: "/".join(p.replace("\\", "/").split("/")[-3:-1]))
    rng = np.random.default_rng(GRAINE)
    liste = []
    for d in TEST_D:
        candidats = [i for i in np.where(domaines.values == d)[0] if (Y[i] > 0).sum() >= SURFACE_MIN]
        if not candidats:
            sys.exit(f"aucune image pour le domaine {d} : verifiez meta.csv")
        for i in sorted(rng.choice(candidats, min(PAR_DOMAINE, len(candidats)), replace=False)):
            nom = f"t{len(liste):02d}"
            cv2.imwrite(str(sortie / f"{nom}.png"), cv2.cvtColor(apply_clahe(np.array(X[i])), cv2.COLOR_RGB2BGR))
            cv2.imwrite(str(sortie / f"{nom}_mask.png"), (np.array(Y[i]) > 0).astype(np.uint8) * 255)
            liste.append({"id": nom, "domaine": d})
    (sortie / "index.json").write_text(json.dumps(liste, indent=1), encoding="utf-8")
    print(f"{len(liste)} images de test exportees")


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("--cache", required=True)
    a.add_argument("--poids", required=True)
    args = a.parse_args()
    modeles, donnees = RACINE / "docs" / "models", RACINE / "docs" / "data"
    modeles.mkdir(parents=True, exist_ok=True)
    donnees.mkdir(parents=True, exist_ok=True)
    exporter_images(args.cache, donnees)
    exporter_modele("m2_pretrained", args.poids, modeles / "m2.onnx")
    exporter_modele("m4_les_deux", args.poids, modeles / "m4.onnx")
