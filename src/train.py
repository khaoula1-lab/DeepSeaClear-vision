"""Loss, évaluation (globale + par domaine), boucle d'entraînement : EMA, clip du gradient, cosinus, early stopping
sur le Dice MOYEN PAR DOMAINE de validation """
import copy, time, numpy as np, torch, torch.nn as nn, pandas as pd
import segmentation_models_pytorch as smp
from pathlib import Path
import config as C


class BCEDiceLoss(nn.Module):
    """BCE (logits) + Dice"""
    def __init__(self):
        super().__init__()
        self.bce, self.dice = nn.BCEWithLogitsLoss(), smp.losses.DiceLoss(mode="binary")

    def forward(self, logits, y):
        return self.bce(logits, y) + self.dice(logits, y)


class EMA:
    """Moyenne mobile des poids"""
    def __init__(self, model, decay):
        self.module, self.decay = copy.deepcopy(model).eval(), decay
        for p in self.module.parameters():
            p.requires_grad_(False)

    @torch.no_grad()
    def update(self, model):
        msd = model.state_dict()
        for k, v in self.module.state_dict().items():
            if v.dtype.is_floating_point:
                v.mul_(self.decay).add_(msd[k].detach(), alpha=1 - self.decay)
            else:
                v.copy_(msd[k])


@torch.no_grad()
def evaluate(model, loader, device, criterion=None, amp=False, thr=None, dom=None, n_dom=0):
    """Métriques globales (pixels cumulés). Si `dom` (code de domaine par image, même ordre que le loader) est donné,
    ajoute `dice_dom` (Dice de chaque domaine) et `macro` (moyenne des Dice par domaine)."""
    model.eval()
    thr = getattr(C, "THRESHOLD", 0.5) if thr is None else thr
    tp = fp = fn = 0
    if dom is not None:
        tpd, fpd, fnd = np.zeros(n_dom), np.zeros(n_dom), np.zeros(n_dom)
    tot, n, pos = 0.0, 0, 0
    for x, y in loader:
        x, y = x.to(device, non_blocking=True), y.to(device, non_blocking=True)
        with torch.autocast(device_type="cuda", enabled=amp):
            out = model(x)
        out = out.float()
        if criterion is not None:
            tot += float(criterion(out, y)) * len(x); n += len(x)
        p, t = torch.sigmoid(out) >= thr, y >= 0.5
        tpi, fpi, fni = (p & t).sum((1, 2, 3)), (p & ~t).sum((1, 2, 3)), (~p & t).sum((1, 2, 3))
        tp += int(tpi.sum()); fp += int(fpi.sum()); fn += int(fni.sum())
        if dom is not None:
            d = dom[pos:pos + len(x)]
            np.add.at(tpd, d, tpi.cpu().numpy()); np.add.at(fpd, d, fpi.cpu().numpy()); np.add.at(fnd, d, fni.cpu().numpy())
        pos += len(x)
    e = 1e-9
    res = {"dice": 2 * tp / (2 * tp + fp + fn + e), "iou": tp / (tp + fp + fn + e),
           "precision": tp / (tp + fp + e), "recall": tp / (tp + fn + e)}
    if criterion is not None:
        res["loss"] = tot / max(n, 1)
    if dom is not None:
        res["dice_dom"] = 2 * tpd / (2 * tpd + fpd + fnd + e)
        res["macro"] = float(res["dice_dom"].mean())
    return res


def fit(model, train_loader, val_loader, device, val_dom=None, n_dom_val=0, train_eval_loader=None, out_dir=None,
        use_amp=True, log=print):
    """AdamW (lr encodeur / décodeur, weight decay), cosinus, clip du gradient, EMA, early stopping.
    Critère de sélection : Dice moyen par domaine de validation (si val_dom est fourni), sinon Dice global.
    Renvoie (modèle EMA aux meilleurs poids, historique, meilleure époque)."""
    max_epochs, patience = C.MAX_EPOCHS, C.PATIENCE
    min_delta = getattr(C, "MIN_DELTA", 0.0)
    amp = bool(use_amp and device == "cuda")
    crit = BCEDiceLoss()
    enc = [p for p in model.encoder.parameters() if p.requires_grad]
    rest = [p for n, p in model.named_parameters() if not n.startswith("encoder.") and p.requires_grad]
    opt = torch.optim.AdamW([{"params": enc, "lr": C.LR_ENC}, {"params": rest, "lr": C.LR_DEC}], weight_decay=C.WEIGHT_DECAY)
    plateau = getattr(C, "SCHEDULER", "cosine") == "plateau"
    if plateau:
        sched = torch.optim.lr_scheduler.ReduceLROnPlateau(opt, mode="max", factor=C.LR_FACTOR, patience=C.LR_PATIENCE)
    else:
        sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=max_epochs, eta_min=1e-6)
    scaler = torch.amp.GradScaler("cuda", enabled=amp)
    ema = EMA(model, C.EMA_DECAY)
    out_dir = Path(out_dir) if out_dir else None
    if out_dir:
        out_dir.mkdir(parents=True, exist_ok=True)
    best, best_ep, best_state, bad, rows = -1.0, 0, None, 0, []

    for ep in range(1, max_epochs + 1):
        model.train(); t0 = time.time(); run, n = 0.0, 0
        for x, y in train_loader:
            x, y = x.to(device, non_blocking=True), y.to(device, non_blocking=True)
            opt.zero_grad(set_to_none=True)
            with torch.autocast(device_type="cuda", enabled=amp):
                out = model(x)
            loss = crit(out.float(), y)
            scaler.scale(loss).backward(); scaler.unscale_(opt)
            nn.utils.clip_grad_norm_(model.parameters(), C.CLIP)
            scaler.step(opt); scaler.update(); ema.update(model)
            run += loss.item() * len(x); n += len(x)

        v = evaluate(ema.module, val_loader, device, crit, amp, dom=val_dom, n_dom=n_dom_val)
        sel = v["macro"] if val_dom is not None else v["dice"]
        row = {"epoch": ep, "lr": opt.param_groups[0]["lr"], "train_loss": run / n, "val_select": sel,
               **{f"val_{k}": val for k, val in v.items() if not isinstance(val, np.ndarray)}}
        if train_eval_loader is not None:
            tr = evaluate(ema.module, train_eval_loader, device, None, amp)
            row["train_dice"] = tr["dice"]; row["gap"] = tr["dice"] - v["dice"]
        rows.append(row)
        if plateau:
            sched.step(sel)
        else:
            sched.step()
        log(f"ép {ep:02d} | loss tr {row['train_loss']:.4f} val {v['loss']:.4f} | dice val global {v['dice']:.4f}"
            + (f" par domaine {np.round(v['dice_dom'], 2).tolist()} moyen {sel:.4f}" if val_dom is not None else "")
            + (f" | train {row['train_dice']:.4f} (écart {row['gap']:+.3f})" if "gap" in row else "")
            + f" | lr {row['lr']:.1e} | {time.time() - t0:.0f}s")

        if sel > best:
            improved = sel > best + min_delta
            best, best_ep, best_state = sel, ep, copy.deepcopy(ema.module.state_dict())
            bad = 0 if improved else bad + 1
            if out_dir:
                torch.save(best_state, out_dir / "best.pt")
        else:
            bad += 1
        if out_dir:
            pd.DataFrame(rows).to_csv(out_dir / "history.csv", index=False)
        if bad >= patience:
            log(f"early stopping à l'époque {ep} (meilleure : {best_ep}, critère {best:.4f})"); break

    ema.module.load_state_dict(best_state)
    return ema.module, pd.DataFrame(rows), best_ep
