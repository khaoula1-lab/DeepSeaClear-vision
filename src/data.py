"""Lecture du cache (X, Y, meta.csv) et Dataset PyTorch."""
import numpy as np, pandas as pd, torch
from torch.utils.data import Dataset, WeightedRandomSampler
import config as C
from config import W, H, MEAN, STD, find_cache
from augment import apply_clahe

_MEAN = torch.tensor(MEAN).view(3, 1, 1)
_STD = torch.tensor(STD).view(3, 1, 1)


def load_cache(cache_dir=None):
    """Renvoie X, Y (memmap), meta, et les indices de chaque split."""
    c = cache_dir or find_cache()
    X = np.load(c / f"X_{W}x{H}.npy", mmap_mode="r")
    Y = np.load(c / f"Y_{W}x{H}.npy", mmap_mode="r")
    meta = pd.read_csv(c / "meta.csv")
    assert len(meta) == len(X) == len(Y), "meta.csv, X et Y n'ont pas la même longueur"
    idx = {s: np.where(meta["split"].values == s)[0] for s in ("train", "val", "test")}
    return X, Y, meta, idx


class SeaClearDataset(Dataset):
    """indices : lignes de X/Y à utiliser. augment(img_uint8_HWC, mask_uint8_HW) -> (img, mask), ou None."""

    def __init__(self, X, Y, indices, augment=None, clahe=None):
        self.X, self.Y, self.indices, self.augment = X, Y, np.asarray(indices), augment
        self.clahe = getattr(C, "USE_CLAHE", True) if clahe is None else clahe

    def __len__(self):
        return len(self.indices)

    def __getitem__(self, k):
        i = int(self.indices[k])
        img, mask = np.array(self.X[i]), np.array(self.Y[i])
        before = getattr(C, "CLAHE_BEFORE_AUG", True)
        if self.augment is not None:
            if self.clahe and before:
                img = apply_clahe(img)                       
            img, mask = self.augment(img, mask)
            if self.clahe and not before:
                img = apply_clahe(img)
        elif self.clahe:
            img = apply_clahe(img)                           # val / test : toujours le même prétraitement
        x = torch.from_numpy(np.ascontiguousarray(img)).permute(2, 0, 1).float() / 255.0
        x = (x - _MEAN) / _STD
        y = torch.from_numpy(np.ascontiguousarray(mask)).float().unsqueeze(0)
        return x, y


def to_tensor_batch(X, Y, indices):
    """Charge directement un petit lot en mémoire (test d'overfitting)."""
    ds = SeaClearDataset(X, Y, indices)
    xs, ys = zip(*[ds[k] for k in range(len(ds))])
    return torch.stack(xs), torch.stack(ys)


def domain_weights(domains, power=1.0):
    """Poids par image = 1 / (effectif de son domaine) ** power. power=1 : chaque domaine pèse autant au total."""
    dom = np.asarray(domains)
    _, inv, cnt = np.unique(dom, return_inverse=True, return_counts=True)
    return 1.0 / cnt[inv].astype(np.float64) ** power


def make_domain_sampler(meta, indices, key=None, power=None, seed=0):
    """WeightedRandomSampler qui tire les domaines (caméras) à parts égales. À passer à DataLoader(sampler=...),
    SANS shuffle=True. `indices` = les mêmes indices que ceux du Dataset d'entraînement (même ordre)."""
    key = key or next(k for k in (getattr(C, "DOMAIN_KEY", "camera"), "domain", "domaine", "camera") if k in meta.columns)
    power = getattr(C, "DOMAIN_POWER", 1.0) if power is None else power
    indices = np.asarray(indices)
    w = domain_weights(meta[key].values[indices], power)
    g = torch.Generator().manual_seed(seed)
    return WeightedRandomSampler(torch.as_tensor(w, dtype=torch.double), num_samples=len(indices), replacement=True, generator=g)
