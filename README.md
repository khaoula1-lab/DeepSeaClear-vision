# DeepSea Vision
Underwater debris segmentation (U-Net, ResNet18) on the SeaClear dataset.

## Results (clean test, Dice)
M1 0.392 | M2 (ImageNet) 0.484 | M3 (physics aug.) 0.364 | M4 (both) 0.469 | Ensemble + TTA 0.548

## Installation
pip install -r requirements.txt

## Data
SeaClear (CC BY 4.0): https://doi.org/10.4121/4f1dff25-e157-4399-a5d4-478055461689.v1

## Reproduce
Run the notebooks in `notebooks/` on Kaggle (GPU T4).

## Demo
Download `poids.zip` from Releases, unzip into `demo/`, then run `python demo/app.py`

## Authors
Khaoula Anjroum, Khadija Elouarad, Loubna Souali