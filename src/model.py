import torch.nn as nn
import segmentation_models_pytorch as smp
import config as C


def _force_eval(module, inputs):
    module.eval()          # garde les couches gelées en mode eval : leurs statistiques BatchNorm ne bougent plus


def freeze_early_layers(model, layers=None):
    """Gèle les premières couches de l'encodeur (poids + statistiques BatchNorm). Sans effet sur les clés du state_dict."""
    for name in (layers or getattr(C, "FREEZE_LAYERS", ("layer1", "layer2"))):
        mod = getattr(model.encoder, name)
        for p in mod.parameters():
            p.requires_grad_(False)
        mod.register_forward_pre_hook(_force_eval)
    return model


def build_model(pretrained: bool, dropout: float = C.DROPOUT, freeze: bool = None):
    """U-Net ResNet18, décodeur réduit, Dropout2d avant la tête, 1 canal de sortie (logits).
    pretrained=True télécharge les poids ImageNet (Internet activé) et gèle layer1 et layer2 de l'encodeur
    (config.FREEZE_EARLY ; freeze=False pour tout ré-entraîner). dropout=0.0 pour le test d'overfitting."""
    m = smp.Unet(C.ENCODER, encoder_weights="imagenet" if pretrained else None, in_channels=3, classes=1,
                 decoder_channels=C.DECODER_CHANNELS)
    m.segmentation_head = nn.Sequential(nn.Dropout2d(dropout), m.segmentation_head)
    if freeze is None:
        freeze = getattr(C, "FREEZE_EARLY", True)
    if pretrained and freeze:
        freeze_early_layers(m)
    return m
