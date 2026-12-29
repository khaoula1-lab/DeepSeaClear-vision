import base64
import cv2
import numpy as np
import torch
import segmentation_models_pytorch as smp
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

# ---- À VÉRIFIER avec votre notebook d'entraînement ----
POIDS = {"m2": "models/m2.pt", "m4": "models/m4.pt"}
ENCODEUR = "resnet18"
LARGEUR, HAUTEUR = 512, 288
CLAHE = True
SEUIL = 0.5
MEAN = np.array([0.485, 0.456, 0.406], np.float32)
STD = np.array([0.229, 0.224, 0.225], np.float32)
# Dégradations : (facteurs R,V,B, force du voile, noyau de flou, contraste)
NIVEAUX = {
    "aucune": None,
    "leger": ((0.8, 0.95, 1.0), 0.10, 3, 0.9),
    "moyen": ((0.6, 0.90, 1.0), 0.25, 5, 0.75),
    "fort": ((0.4, 0.80, 0.95), 0.40, 7, 0.6),
}

def charger(chemin):
    modele = smp.Unet(ENCODEUR, encoder_weights=None, classes=1,
                      decoder_channels=(128, 64, 32, 16, 8))
    modele.segmentation_head = torch.nn.Sequential(
        torch.nn.Dropout2d(0.2), modele.segmentation_head)
    # weights_only=False : uniquement pour VOS fichiers
    ckpt = torch.load(chemin, map_location="cpu", weights_only=False)
    for cle in ("ema", "model", "model_state_dict", "state_dict"):
        if isinstance(ckpt, dict) and cle in ckpt:
            ckpt = ckpt[cle]
            break
    modele.load_state_dict({k.removeprefix("module."): v for k, v in ckpt.items()})
    return modele.eval()

MODELES = {nom: charger(c) for nom, c in POIDS.items()}
def degrader(rgb, niveau):
    if NIVEAUX[niveau] is None:
        return rgb
    facteurs, voile, noyau, contraste = NIVEAUX[niveau]
    x = rgb.astype(np.float32) * np.array(facteurs, np.float32)
    x = x * (1 - voile) + np.array((40, 120, 140), np.float32) * voile
    x = cv2.GaussianBlur(x, (noyau, noyau), 0)
    x = (x - x.mean()) * contraste + x.mean()
    return np.clip(x, 0, 255).astype(np.uint8)

def preparer(rgb):
    if CLAHE:
        lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB)
        lab[:, :, 0] = cv2.createCLAHE(2.0, (8, 8)).apply(lab[:, :, 0])
        rgb = cv2.cvtColor(lab, cv2.COLOR_LAB2RGB)
    x = (rgb.astype(np.float32) / 255 - MEAN) / STD
    return torch.from_numpy(x.transpose(2, 0, 1)).unsqueeze(0)

def en_url(rgb):
    _, buf = cv2.imencode(".png", cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))
    return "data:image/png;base64," + base64.b64encode(buf).decode()

app = FastAPI()
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

@app.post("/predict")
def predict(image: UploadFile = File(...), niveau: str = Form("aucune")):
    bgr = cv2.imdecode(np.frombuffer(image.file.read(), np.uint8), cv2.IMREAD_COLOR)
    if bgr is None or niveau not in NIVEAUX:
        raise HTTPException(400, "Image ou niveau invalide")
    rgb = cv2.resize(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB), (LARGEUR, HAUTEUR))
    entree = degrader(rgb, niveau)
    x = preparer(entree)
    resultats = {}
    for nom, modele in MODELES.items():
        with torch.no_grad():
            masque = torch.sigmoid(modele(x))[0, 0].numpy() > SEUIL
        vue = entree.copy()
        vue[masque] = (0.5 * vue[masque] + 0.5 * np.array((255, 40, 40))).astype(np.uint8)
        resultats[nom] = {"image": en_url(vue), "pourcentage": round(float(masque.mean()) * 100, 2)}
    return {"entree": en_url(entree), "resultats": resultats}
