
import os
from pathlib import Path

SEED = 42
W, H = 512, 288                 
ENCODER = "resnet18"
THRESHOLD = 0.5                 # seuil de binarisation pendant l'entraînement 

# Normalisation d'entrée 
MEAN = (0.485, 0.456, 0.406)
STD = (0.229, 0.224, 0.225)

#Hyperparamètres d'entraînement 
LR_ENC = 1e-4                  
LR_DEC = 5e-4                   
BATCH_SIZE = 16
MAX_EPOCHS = 20
PATIENCE = 5                    
WEIGHT_DECAY = 5e-2             
DROPOUT = 0.3                   
CLIP = 1.0                      
EMA_DECAY = 0.99               
DECODER_CHANNELS = (128, 64, 32, 16, 8)   
LR_FACTOR, LR_PATIENCE = 0.5, 2 
TRAIN_EVAL_N = 600              # nb d'images train (sans augmentation) pour mesurer l'écart train/val
NUM_WORKERS = 2

#augmentation d'entrée (train)

STD_AUG = True
FLIP_P = 0.5                    # flip horizontal
CROP_P, CROP_SCALE = 0.5, (0.6, 1.0)          # recadrage aléatoire puis zoom à la taille d'origine (aide les petits déchets)
COLOR_P = 0.9                   
BRIGHT_RANGE, CONTRAST_STD_RANGE, GAMMA_RANGE, CHANNEL_GAIN = (0.6, 1.4), (0.6, 1.4), (0.7, 1.4), 0.10
COPYPASTE_P = 0.5               # probabilité de coller des déchets pris sur d'autres images du TRAIN
PASTE_N, PASTE_SCALE = (1, 3), (0.7, 1.3)      # nb de déchets collés, facteur d'échelle
PASTE_MIN_AREA, PASTE_MAX_OBJECTS = 40, 4000   # taille minimale (pixels) d'un déchet, taille du stock

# Augmentation PHYSIQUE (modèles 3 et 4 seulement)
PHYS_P = 0.5                    # probabilité de l'augmentation physique
DEPTH_MIN, DEPTH_MAX = 0.3, 2.5 # profondeur simulée (unité arbitraire), tirée uniformément
K_ABS = (0.45, 0.15, 0.05)      # absorption R, V, B (fixe, sans variation par image)
BLUR_BASE, BLUR_PER_D = 0.3, 0.6        # sigma du flou = 0.3 + 0.6 * d
CONTRAST_LOSS_PER_D = 0.12              # contraste multiplié par (1 - 0.12 * d)


# Réglages de l'entraînement final (mêmes valeurs que dans le notebook)
MIN_DELTA = 0.002               # amélioration minimale pour l'early stopping
SCHEDULER = "cosine"
FREEZE_EARLY = False            # fine-tuning complet, aucune couche gelée
DOMAIN_KEY, DOMAIN_POWER = "domaine", 0.5       # tirage équilibré par domaine
USE_CLAHE, CLAHE_CLIP, CLAHE_TILE, CLAHE_BEFORE_AUG = True, 2.0, (8, 8), True
HUE_SHIFT, BLUR_STD_P, BLUR_STD_SIGMA = 0.05, 0.3, (0.5, 1.5)
FDA_P, FDA_BETA, FDA_LAM = 0.5, (0.01, 0.06), (0.2, 0.9)


def find_cache() -> Path:
    """Retrouve le dossier qui contient X_{W}x{H}.npy (sortie du notebook 02).
    Ordre : variable d'environnement CACHE_DIR, copie locale Colab, Drive, Kaggle."""
    name = f"X_{W}x{H}.npy"
    roots = [os.environ.get("CACHE_DIR"), "/content/cache", "/content/drive/MyDrive/DeepSea_seaclear",
             "/kaggle/working/cache", "/kaggle/input"]
    for root in roots:
        if root and Path(root).exists():
            hits = list(Path(root).rglob(name))
            if hits:
                return hits[0].parent
    raise FileNotFoundError(f"{name} introuvable : copie X/Y/meta.csv dans /content/cache "
                            "ou dans Drive/DeepSea_seaclear (ou définis CACHE_DIR).")
