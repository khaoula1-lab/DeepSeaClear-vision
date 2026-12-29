
import os
import sys
from pathlib import Path

import numpy as np
import onnxruntime as ort
import torch

RACINE = Path(__file__).resolve().parent
BACKEND = RACINE / "app_sea" / "backend"
SORTIE = RACINE / "modeles_onnx"
SORTIE.mkdir(exist_ok=True)

# main.py charge les modeles avec des chemins relatifs au dossier backend
os.chdir(BACKEND)
sys.path.insert(0, str(BACKEND))
import main

for nom, modele in main.MODELES.items():
    cible = SORTIE / f"{nom}.onnx"
    essai = torch.randn(1, 3, main.HAUTEUR, main.LARGEUR)
    torch.onnx.export(modele, essai, str(cible), opset_version=17,
                      input_names=["image"], output_names=["logits"], dynamo=False)

    # verification : PyTorch et ONNX doivent donner le meme resultat
    with torch.no_grad():
        attendu = modele(essai).numpy()
    session = ort.InferenceSession(str(cible), providers=["CPUExecutionProvider"])
    obtenu = session.run(None, {"image": essai.numpy()})[0]
    ecart = float(np.abs(attendu - obtenu).max())
    print(f"{cible.name} : {cible.stat().st_size / 1e6:.1f} Mo, ecart maximal {ecart:.5f}")