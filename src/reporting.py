"""Métriques et tableaux (numpy / pandas uniquement), calculés à partir des comptages par image [N, n_seuils, 3]."""
import numpy as np, pandas as pd

E = 1e-9


def dice_np(tp, fp, fn):
    return 2 * tp / (2 * tp + fp + fn + E)


def domain_dice(cnt, dc, n_dom):
    """Dice de chaque domaine à chaque seuil : [n_seuils, n_dom]."""
    out = np.zeros((cnt.shape[1], n_dom))
    for d in range(n_dom):
        s = cnt[dc == d].sum(0)                       # [T, 3]
        out[:, d] = dice_np(s[:, 0], s[:, 1], s[:, 2])
    return out


def pick_threshold(cnt, dc, n_dom):
    """Indice du seuil qui maximise le Dice MOYEN PAR DOMAINE. Renvoie (k, courbe)."""
    curve = domain_dice(cnt, dc, n_dom).mean(1)
    return int(np.argmax(curve)), curve


def summarize(cnt, dc, names, k):
    """Métriques globales (pixels cumulés) et par domaine, au seuil d'indice k."""
    tp, fp, fn = cnt[:, k, :].sum(0).astype(float)
    dd = domain_dice(cnt, dc, len(names))[k]
    return {"dice": dice_np(tp, fp, fn), "iou": tp / (tp + fp + fn + E), "precision": tp / (tp + fp + E),
            "recall": tp / (tp + fn + E), "dice_dom": dd, "macro": float(dd.mean())}


def bootstrap_ci(cnt_k, n_boot=1000, seed=0):
    """Intervalle de confiance à 95 % du Dice global, en rééchantillonnant les IMAGES. cnt_k : [N, 3]."""
    rng = np.random.default_rng(seed)
    n, vals = len(cnt_k), []
    for _ in range(n_boot):
        s = cnt_k[rng.integers(0, n, n)].sum(0).astype(float)
        vals.append(dice_np(s[0], s[1], s[2]))
    return tuple(np.percentile(vals, [2.5, 97.5]))


def fp_by_class(P, G, Z, class_names, top=10):
    """Où tombent les faux positifs ? P, G : bool [N, H, W] (prédiction, vérité) ; Z : uint8 [N, H, W] (classe non-déchet)."""
    fp = P & ~G
    c = np.bincount(Z[fp].ravel(), minlength=256).astype(float)
    tot = c.sum()
    rows = [{"classe": ("fond (aucune annotation)" if i == 0 else class_names.get(i, f"classe {i}")),
             "pixels FP": int(c[i]), "% des faux positifs": round(100 * c[i] / max(tot, 1), 1)} for i in np.argsort(-c)[:top] if c[i] > 0]
    return pd.DataFrame(rows)
