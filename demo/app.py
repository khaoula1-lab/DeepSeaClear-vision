
import sys
from pathlib import Path

import cv2
import gradio as gr
import numpy as np
import torch

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent / "src"))

import config as C
from augment import apply_clahe
from model import build_model

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
SEUIL = 0.2                      # seuil choisi sur la validation pour m2 et m4
NIVEAUX = {"propre": None, "niveau 1": (0.8, 0.15), "niveau 2": (1.6, 0.35), "niveau 3": (2.4, 0.60)}


def charger(nom):
    fichiers = list((ICI / "poids").rglob(f"{nom}_s42/best.pt"))
    if not fichiers:
        raise FileNotFoundError(f"best.pt de {nom} introuvable dans {ICI / 'poids'}")
    modele = build_model(pretrained=False)
    modele.load_state_dict(torch.load(fichiers[0], map_location=DEVICE))
    return modele.to(DEVICE).eval()


MODELES = [charger("m2_pretrained"), charger("m4_les_deux")]


def degrader(img, d, brume):
    """Même dégradation que le test du notebook."""
    x = img.astype(np.float32) * np.exp(-np.array((0.70, 0.22, 0.08), np.float32) * d)
    s = 0.5 + 0.9 * d
    k = 2 * int(3 * s) + 1
    x = cv2.GaussianBlur(x, (k, k), s)
    mu = x.mean()
    x = (x - mu) * (1 - 0.10 * d) + mu
    t = np.exp(-brume)
    x = x * t + np.array((150, 205, 200), np.float32) * (1 - t)
    return np.clip(x, 0, 255).astype(np.uint8)


@torch.no_grad()
def predire(image, niveau):
    if image is None:
        return None, None, None
    niveau = niveau or "propre"
    # Redimensionner sans déformer, puis compléter jusqu'à 512x288
    h, w = image.shape[:2]
    f = min(C.W / w, C.H / h)
    nw, nh = max(1, round(w * f)), max(1, round(h * f))
    img = apply_clahe(cv2.resize(image, (nw, nh), interpolation=cv2.INTER_AREA))
    if NIVEAUX[niveau]:
        img = degrader(img, *NIVEAUX[niveau])
    toile = np.zeros((C.H, C.W, 3), np.uint8)
    y0, x0 = (C.H - nh) // 2, (C.W - nw) // 2
    toile[y0:y0 + nh, x0:x0 + nw] = img

    x = torch.from_numpy(toile.copy()).permute(2, 0, 1).float() / 255
    x = (x - torch.tensor(C.MEAN).view(3, 1, 1)) / torch.tensor(C.STD).view(3, 1, 1)
    x = x.unsqueeze(0).to(DEVICE)

    sorties = [img]
    for modele in MODELES:
        prob = torch.sigmoid(modele(x))[0, 0].cpu().numpy()
        masque = prob[y0:y0 + nh, x0:x0 + nw] >= SEUIL
        vue = img.copy()
        vue[masque] = (0.4 * vue[masque] + 0.6 * np.array((255, 0, 255))).astype(np.uint8)
        sorties.append(vue)
    return tuple(sorties)


gr.Interface(
    fn=predire,
    inputs=[gr.Image(type="numpy", label="Image sous-marine"),
            gr.Radio(list(NIVEAUX), value="propre", label="Dégradation simulée")],
    outputs=[gr.Image(label="Entrée du modèle"),
             gr.Image(label="m2 : ImageNet"),
             gr.Image(label="m4 : ImageNet + augmentation physique")],
    title="DeepSea Vision",
    description="Les pixels en magenta sont prédits comme déchets.",
).launch()
