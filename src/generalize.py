"""Évaluation orientée généralisation : comptage TP/FP/FN PAR IMAGE et par seuil, TTA (flip), ensemble de modèles,
prédiction de masques, adaptation des statistiques BatchNorm au domaine cible (AdaBN, sans étiquettes)."""
import copy, numpy as np, torch, torch.nn as nn


def _mean_prob(models, x, tta, use_amp):
    """Moyenne des probabilités de tous les modèles (et du flip horizontal si tta). Renvoie [B, 1, H, W]."""
    p, k = 0, 0
    for m in models:
        m.eval()
        with torch.autocast(device_type="cuda", enabled=use_amp):
            o = m(x)
        p = p + torch.sigmoid(o.float()); k += 1
        if tta:
            with torch.autocast(device_type="cuda", enabled=use_amp):
                o2 = m(x.flip(-1))
            p = p + torch.sigmoid(o2.float()).flip(-1); k += 1
    return p / k


@torch.no_grad()
def per_image_counts(models, loader, device, thresholds, tta=False, amp=True):
    """Pour chaque image et chaque seuil : (TP, FP, FN) en pixels. Renvoie un tableau [N, n_seuils, 3]."""
    use_amp = bool(amp and device == "cuda")
    thr = torch.tensor(list(thresholds), device=device, dtype=torch.float32).view(1, -1, 1, 1, 1)
    res = []
    for x, y in loader:
        x = x.to(device, non_blocking=True)
        t = (y.to(device, non_blocking=True) >= 0.5).unsqueeze(1)           # [B, 1, 1, H, W]
        p = _mean_prob(models, x, tta, use_amp)
        b = p.unsqueeze(1) > thr                                             # [B, T, 1, H, W]
        tp, fp, fn = (b & t).sum((2, 3, 4)), (b & ~t).sum((2, 3, 4)), (~b & t).sum((2, 3, 4))
        res.append(torch.stack([tp, fp, fn], dim=-1).cpu().numpy())          # [B, T, 3]
    return np.concatenate(res)


@torch.no_grad()
def predict_binary(models, loader, device, thr, tta=False, amp=True):
    """Masques binaires prédits (bool) [N, H, W] à un seuil donné."""
    use_amp = bool(amp and device == "cuda")
    out = []
    for x, _ in loader:
        p = _mean_prob(models, x.to(device, non_blocking=True), tta, use_amp)
        out.append((p[:, 0] > thr).cpu().numpy())
    return np.concatenate(out)


def adapt_bn(model, loader, device):
    """AdaBN : recalcule les moyennes/variances BatchNorm sur des images NON ANNOTÉES du domaine cible.
    Aucun poids n'est appris. Renvoie une copie adaptée (le modèle d'origine n'est pas modifié)."""
    m = copy.deepcopy(model).to(device)
    for mod in m.modules():
        if isinstance(mod, nn.modules.batchnorm._BatchNorm):
            mod.reset_running_stats(); mod.momentum = None        
    m.train()
    for mod in m.modules():
        if isinstance(mod, (nn.Dropout, nn.Dropout2d)):
            mod.eval()                                            # pas de dropout pendant l'adaptation
    with torch.no_grad():
        for x, _ in loader:
            m(x.to(device, non_blocking=True))
    return m.eval()
