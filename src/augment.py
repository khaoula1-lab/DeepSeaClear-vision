"""Augmentation à la volée, appliquée sur le train uniquement.

Ordre : recadrage/zoom -> flip -> FDA -> copy-paste de déchets -> couleur (+ décalage de teinte) -> flou -> augmentation physique.
- CLAHE : `apply_clahe` (canal L de l'espace LAB), appelé par le Dataset (data.py) : toujours sur val/test, et sur le train
  avant (ou après, voir config.CLAHE_BEFORE_AUG) l'augmentation.
- STANDARD (config.STD_AUG, les 4 modèles) : flip, recadrage/zoom, mélange de style entre domaines (FDA), variations de couleur renforcées, flou, copy-paste.
- PHYSIQUE (modèles 3 et 4 seulement) : Beer-Lambert I_c <- I_c * exp(-k_c * d), flou croissant avec d, perte de contraste.
- PAS de brume ici : la brume est réservée aux versions dégradées du test (notebook 05).
Le stock du copy-paste (`build_paste_pool`) est construit sur les images du TRAIN uniquement (pas de fuite).
"""
import numpy as np, cv2
from scipy import fft as sfft
import config as C


_CLAHE = {}


def apply_clahe(img):
    """CLAHE sur le canal L (LAB) d'une image RGB uint8 (H, W, 3). Déterministe : même résultat pour une même image.
    Uniformise la luminosité et le contraste local. Ne touche pas aux canaux a/b (la teinte)."""
    key = (getattr(C, "CLAHE_CLIP", 2.0), tuple(getattr(C, "CLAHE_TILE", (8, 8))))
    if key not in _CLAHE:                                   # créé à la demande, dans chaque worker
        _CLAHE[key] = cv2.createCLAHE(clipLimit=key[0], tileGridSize=key[1])
    lab = cv2.cvtColor(np.ascontiguousarray(img), cv2.COLOR_RGB2LAB)
    lab[..., 0] = _CLAHE[key].apply(lab[..., 0])
    return cv2.cvtColor(lab, cv2.COLOR_LAB2RGB)


def build_paste_pool(X, Y, indices, min_area=C.PASTE_MIN_AREA, max_objects=C.PASTE_MAX_OBJECTS, seed=0):
    """Découpe des déchets (composantes connexes des masques) dans les images `indices` (train). Renvoie [(patch_rgb, masque)]."""
    rng, pool = np.random.default_rng(seed), []
    for i in rng.permutation(np.asarray(indices)):
        m = (np.asarray(Y[i]) > 0).astype(np.uint8)
        if m.sum() < min_area:
            continue
        n, lab, stats, _ = cv2.connectedComponentsWithStats(m, connectivity=8)
        img = None
        for k in range(1, n):
            x0, y0, w, h, a = (int(v) for v in stats[k])
            if a < min_area or w * h > 0.25 * m.size:
                continue
            if img is None:
                img = np.asarray(X[i])
            pool.append((np.ascontiguousarray(img[y0:y0 + h, x0:x0 + w]),
                         (lab[y0:y0 + h, x0:x0 + w] == k).astype(np.uint8)))
        if len(pool) >= max_objects:
            break
    return pool[:max_objects]


def build_style_bank(X, indices, domains, n_per_domain=60, seed=0):
    """Banque d'images « de style » : n_per_domain images TRAIN par domaine, déjà passées au CLAHE (comme les images
    d'entraînement). Sert au mélange de style entre domaines (FDA). TRAIN uniquement : aucune fuite vers val/test."""
    rng, indices = np.random.default_rng(seed), np.asarray(indices)
    dom = np.asarray(domains)[indices]
    bank = []
    for d in np.unique(dom):
        ii = indices[dom == d]
        for i in rng.choice(ii, min(n_per_domain, len(ii)), replace=False):
            bank.append(apply_clahe(np.asarray(X[i])))
    return bank


def fda_mix(img, ref, r, beta_rng=None, lam_rng=None):
    """Fourier Domain Adaptation : remplace (en partie) les BASSES fréquences de l'amplitude de `img` par celles de `ref`.
    Les basses fréquences portent l'éclairage global et la dominante de couleur (le « style » caméra / site) ; la phase,
    qui porte la forme des objets, est conservée. Le masque n'est donc pas modifié."""
    H, W = img.shape[:2]
    beta = r.uniform(*(beta_rng or getattr(C, "FDA_BETA", (0.01, 0.06))))
    lam = r.uniform(*(lam_rng or getattr(C, "FDA_LAM", (0.2, 0.9))))
    h, w = max(1, int(H * beta)), max(1, int(W * beta))
    cy, cx = H // 2, W // 2
    fi = sfft.fftshift(sfft.fft2(img.astype(np.float32), axes=(0, 1)), axes=(0, 1))
    fr = sfft.fftshift(sfft.fft2(ref.astype(np.float32), axes=(0, 1)), axes=(0, 1))
    amp, pha = np.abs(fi), np.angle(fi)
    sl = (slice(cy - h, cy + h + 1), slice(cx - w, cx + w + 1))
    amp[sl] = (1 - lam) * amp[sl] + lam * np.abs(fr)[sl]
    out = sfft.ifft2(sfft.ifftshift(amp * np.exp(1j * pha), axes=(0, 1)), axes=(0, 1)).real
    return np.clip(out, 0, 255).astype(np.uint8)


class Augment:
    def __init__(self, physical: bool, flip_p=C.FLIP_P, phys_p=C.PHYS_P, depth_max=C.DEPTH_MAX,
                 depth_min=C.DEPTH_MIN, seed=None, standard=C.STD_AUG, pool=None, style_bank=None):
        self.physical, self.flip_p, self.phys_p = physical, flip_p, phys_p
        self.style_bank = style_bank
        self.depth_min, self.depth_max, self.seed, self._rng = depth_min, depth_max, seed, None
        self.standard, self.pool = standard, pool

    def _get_rng(self):
        # Créé dans chaque worker du DataLoader pour que les workers ne tirent pas les mêmes valeurs.
        if self._rng is None:
            s = self.seed
            if s is None:
                import torch
                s = torch.initial_seed() % (2 ** 32)
            self._rng = np.random.default_rng(s)
        return self._rng

    # ---------- augmentation standard ----------
    def _crop_zoom(self, img, mask, r):
        H, W = mask.shape
        s = r.uniform(*C.CROP_SCALE); ch, cw = max(8, int(H * s)), max(8, int(W * s))
        y0, x0 = int(r.integers(0, H - ch + 1)), int(r.integers(0, W - cw + 1))
        img = cv2.resize(np.ascontiguousarray(img[y0:y0 + ch, x0:x0 + cw]), (W, H), interpolation=cv2.INTER_LINEAR)
        mask = cv2.resize(np.ascontiguousarray(mask[y0:y0 + ch, x0:x0 + cw]), (W, H), interpolation=cv2.INTER_NEAREST)
        return img, mask

    def _paste(self, img, mask, r):
        H, W = mask.shape
        img, mask = img.copy(), mask.copy()
        for _ in range(int(r.integers(C.PASTE_N[0], C.PASTE_N[1] + 1))):
            patch, pm = self.pool[int(r.integers(len(self.pool)))]
            if r.random() < 0.5:
                patch, pm = patch[:, ::-1], pm[:, ::-1]
            s = r.uniform(*C.PASTE_SCALE)
            nh, nw = max(2, int(pm.shape[0] * s)), max(2, int(pm.shape[1] * s))
            if nh >= H or nw >= W:
                continue
            patch = cv2.resize(np.ascontiguousarray(patch), (nw, nh), interpolation=cv2.INTER_LINEAR)
            pm = cv2.resize(np.ascontiguousarray(pm), (nw, nh), interpolation=cv2.INTER_NEAREST)
            y0, x0 = int(r.integers(0, H - nh + 1)), int(r.integers(0, W - nw + 1))
            alpha = cv2.GaussianBlur(pm.astype(np.float32), (0, 0), 1.0)[..., None]   # bords adoucis
            roi = img[y0:y0 + nh, x0:x0 + nw].astype(np.float32)
            img[y0:y0 + nh, x0:x0 + nw] = np.rint(roi * (1 - alpha) + patch.astype(np.float32) * alpha).astype(np.uint8)
            mask[y0:y0 + nh, x0:x0 + nw] = np.maximum(mask[y0:y0 + nh, x0:x0 + nw], pm)
        return img, mask

    def _color(self, img, r):
        f = img.astype(np.float32) / 255.0
        f *= r.uniform(*C.BRIGHT_RANGE)                                     # luminosité
        m = f.mean(); f = (f - m) * r.uniform(*C.CONTRAST_STD_RANGE) + m    # contraste
        f *= r.uniform(1 - C.CHANNEL_GAIN, 1 + C.CHANNEL_GAIN, 3)           # gain par canal (balance des blancs)
        f = np.clip(f, 0, 1) ** r.uniform(*C.GAMMA_RANGE)                   # gamma
        out = np.rint(np.clip(f, 0, 1) * 255).astype(np.uint8)
        hue = getattr(C, "HUE_SHIFT", 0.15)                                 # décalage de teinte (fraction de tour, ±)
        if hue > 0:
            hsv = cv2.cvtColor(out, cv2.COLOR_RGB2HSV)                      # H dans [0, 180[ en OpenCV
            hsv[..., 0] = ((hsv[..., 0].astype(np.float32) + r.uniform(-hue, hue) * 180.0) % 180.0).astype(np.uint8)
            out = cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB)
        return out

    def _blur(self, img, r):
        s = r.uniform(*getattr(C, "BLUR_STD_SIGMA", (0.5, 1.5)))
        k = 2 * int(3 * s) + 1
        return cv2.GaussianBlur(img, (k, k), s)

    # ---------- augmentation physique ----------
    def physical_aug(self, img, r):
        f = img.astype(np.float32) / 255.0
        d = r.uniform(self.depth_min, self.depth_max)               # le paramètre de profondeur
        f *= np.exp(-np.array(C.K_ABS, np.float32) * d)             # img en RGB : k = (R, V, B)
        s = C.BLUR_BASE + C.BLUR_PER_D * d                          # flou croissant avec la profondeur
        k = 2 * int(3 * s) + 1
        f = cv2.GaussianBlur(f, (k, k), s)
        mu = f.mean()                                               # perte de contraste
        f = (f - mu) * (1 - C.CONTRAST_LOSS_PER_D * d) + mu
        return np.rint(np.clip(f, 0, 1) * 255).astype(np.uint8)

    def __call__(self, img, mask):
        r = self._get_rng()
        if mask.dtype != np.uint8:
            mask = mask.astype(np.uint8)
        if self.standard and r.random() < C.CROP_P:
            img, mask = self._crop_zoom(img, mask, r)
        if self.flip_p > 0 and r.random() < self.flip_p:
            img, mask = img[:, ::-1], mask[:, ::-1]
        img, mask = np.ascontiguousarray(img), np.ascontiguousarray(mask)
        if self.standard and self.style_bank and r.random() < getattr(C, "FDA_P", 0.5):
            img = fda_mix(img, self.style_bank[int(r.integers(len(self.style_bank)))], r)   # style d'un autre site/caméra
        if self.standard and self.pool and r.random() < C.COPYPASTE_P:
            img, mask = self._paste(img, mask, r)
        if self.standard and r.random() < C.COLOR_P:
            img = self._color(img, r)
        if self.standard and r.random() < getattr(C, "BLUR_STD_P", 0.3):
            img = self._blur(np.ascontiguousarray(img), r)
        if self.physical and r.random() < self.phys_p:
            img = self.physical_aug(np.ascontiguousarray(img), r)
        return img, mask
