# DeepSea Vision

Binary segmentation of underwater debris on the SeaClear dataset with a U-Net (ResNet18 encoder).

- **Live demo:** https://deepseaclear-vision-app-sea.deepsea-vision.workers.dev/
- **Report:** [SeaClear.pdf](SeaClear.pdf)

## Pipeline

```mermaid
flowchart TD
    subgraph Data
        A["SeaClear Dataset"] --> B["Domain-Based Split"]
        B --> C["Train"]
        B --> D["Validation"]
        B --> E["Test"]
        C --> F["CLAHE, Flips, Crops,<br/>Copy-Paste, Domain Sampler"]
    end

    subgraph Training["Training: U-Net + ResNet18"]
        F --> M1["M1: Baseline"]
        F --> M2["M2: ImageNet Pretrained"]
        F --> M3["M3: Light Absorption"]
        F --> M4["M4: ImageNet + Light Absorption"]
    end

    subgraph Evaluation
        M1 & M2 & M3 & M4 --> H["Model and Threshold Selection"]
        D --> H
        H --> I["Test: Clean and Degraded Images"]
        E --> I
        H --> K["M2 + M4 Ensemble + TTA"]
        K --> I
        I --> J["Dice, IoU, Precision, Recall"]
    end

    subgraph Deployment
        M2 & M4 --> N["ONNX Export"]
        N --> P["React Web App:<br/>Browser Inference"]
        P --> R["Cloudflare"]
    end

    classDef data fill:#E3F2FD,stroke:#64B5F6,color:#153B5B
    classDef model fill:#F3E5F5,stroke:#BA68C8,color:#51245E
    classDef evaluation fill:#FFF3E0,stroke:#FFB74D,color:#704214
    classDef deployment fill:#E0F2F1,stroke:#4DB6AC,color:#174D48
    class A,B,C,D,E,F data
    class M1,M2,M3,M4 model
    class H,I,J,K evaluation
    class N,P,R deployment
```

## Results (clean test set)

| Model | Description | Dice |
|---|---|---|
| M1 | Baseline | 0.392 |
| M2 | ImageNet-pretrained encoder | 0.484 |
| M3 | Physics-based augmentation | 0.364 |
| M4 | ImageNet + physics augmentation | 0.469 |
| Ensemble + TTA | | 0.548 |

## Repository structure

```
src/         config, data, augmentation, model, training, reporting
notebooks/   data exploration and experiments
tools/       export scripts for the web app
app_sea/     React web application (models in public/models/)
docs/        report
```

## Reproduce the work

### 1. Requirements

Python 3.11, Node.js 20.19 or later, Git. A GPU is recommended for training.

```bash
git clone https://github.com/khaoula1-lab/DeepSeaClear-Vision.git
cd DeepSeaClear-Vision
python -m venv .venv
# Windows: .venv\Scripts\activate    Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
```

### 2. Data

Download SeaClear from ADD_DATASET_LINK into `seaclear_data/`, then check the paths in `src/config.py`.

### 3. Training and evaluation

Everything is in **one notebook**: `notebooks/seaclearversion-finale.ipynb`.
Open it on a GPU (for example Kaggle or Colab), set the dataset path and run all cells.
It writes its own code, trains the four models, evaluates them on the validation and test sets
(clean and degraded) and produces the tables and figures of the report.

Data exploration: `notebooks/eda-seaclear.ipynb`.

## Method

- U-Net with ResNet18 encoder (`segmentation_models_pytorch`), same loss, optimizer and early stopping for all four models.
- Domain-based split and domain sampler; model and threshold selected on validation only.
- Regularization: weight decay 5e-2, dropout 0.3, EMA, gradient clipping, cosine schedule.
- CLAHE, flips, crops, copy-paste; light absorption augmentation (M3, M4).
- Test: Dice, IoU, precision, recall with confidence intervals, per domain, plus degraded conditions.
- TTA and M2 + M4 ensemble; AdaBN (transductive) reported separately.

### 4. Web application

The M2 and M4 models run in the browser with ONNX Runtime Web: no server is needed.
The model files (split in two parts each) are already in `app_sea/public/models/`.

```bash
cd app_sea
npm install
npm run dev
```

Open http://localhost:8080

To deploy on Cloudflare (requires a free account):

```bash
npm run build
npx nitro deploy --prebuilt
```

## Using the demo

Open the live demo, go to the image test section, choose an underwater image and start the analysis.

## Team

Khaoula Anjroum, Khadija Elouarad, Loubna Souali

## Course

Deep Learning, ENSA Tétouan.