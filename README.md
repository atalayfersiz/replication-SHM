# CIVIL-DT — Bridge Structural Health Monitoring Digital Twin

A scientific replication and interactive web-based Digital Twin dashboard for the structural health monitoring (SHM) of reinforced concrete bridges, replicating and extending **Hielscher et al. (2023)** (*"A neural network based digital twin model for the structural health monitoring of reinforced concrete bridges,"* *Structures*, Vol. 57, 105248 — [DOI: 10.1016/j.istruc.2023.105248](https://doi.org/10.1016/j.istruc.2023.105248)).

> **Live Interactive Demo:** [https://atalayfersiz.github.io/replication-SHM/](https://atalayfersiz.github.io/replication-SHM/)

> **Data Provenance Note:** Because the original field Fibre Bragg Grating (FBG) dataset from the Sydney Footbridge is proprietary, this repository implements a **physically-informed simulation** grounded in the published bridge geometry (`17.9 m` two-span continuous deck, `b = 2.6 m`, `d = 0.28 m`, midspan pier at `x = 8.95 m`), sensor layout (`64` FBG strain channels across Arrays A and B + `4` temperature sensors), and moving load (`1.1 t` pallet jack) to reconstruct and evaluate the complete data-to-mechanics pipeline.

---

## What Reviewers Can Test in the Live Demo

- **3D Digital Twin Viewport (`Three.js`):** Interactive bridge deck, midspan pier, support bearings, `64` top/bottom FBG sensor nodes, exaggerated deflection ribbon (`100×`–`5000×`), camera presets (`Iso`, `Side`, `Top`, `Pier`), `X-Ray Deck` mode, hover telemetry HUD, and click-to-inspect sensor linking to the time-series plot.
- **Moving-Load Scrubbing:** Play, step, and scrub across the `16-minute` (`960 s`) load pass (`x = 2.0 m` to `17.0 m`), including a one-click **`14m Benchmark`** jump (`t = 12:48` / `768 s`) matching the paper's reference calibration step.
- **Thermal Baseline & Sensor-Density Controls:** Switch live between `ANN (MLP)`, `Linear`, `Ridge`, and `Lasso` baseline models, toggle `Array A` / `Array B`, and compare `16` (Full), `8` (Reduced), and `4` (Sparse) sensor configurations.
- **Dynamic Concrete Cracking (`Branson's Equation`):** Real-time effective flexural stiffness retention (`I_eff / I_g`) curve along the span whenever `|M(x)| > M_cr = 5.0 kNm`.
- **ISA-101 Serviceability Limit State (SLS) Alerting:** Two-tier warning (`≥ 80%`) and critical (`> 100%`) indicators with user-adjustable thresholds (`±5.0 kNm`, `±0.15 mm`), clickable timestamped alert logs, and 3D node highlighting.
- **Publication Utilities:** Toggle **Dark / Light (Publication)** themes, export frame profiles and alert logs as CSV, and export any 2D chart or 3D viewport frame as PNG.

---

## Key Technical Results

### 1. Thermal Baseline ML Comparison (64 FBG Channels)

Trained on `1,000` load-free diurnal temperature–strain samples and evaluated on `200` held-out test samples (averaged across all 64 strain channels):

| Model | Train MAE (µε) | Test MAE (µε) | Test RMSE (µε) | Test R² |
| :--- | ---: | ---: | ---: | ---: |
| **ANN (MLP, 16–8 `tanh`, L-BFGS)** | **0.748** | **0.761** | **0.949** | **0.9997** |
| Linear Regression | 3.250 | 3.272 | 4.101 | 0.9951 |
| Ridge Regression (`λ = 1.0`) | 3.252 | 3.274 | 4.104 | 0.9951 |
| Lasso Regression (`λ = 0.01`) | 3.271 | 3.293 | 4.127 | 0.9950 |

The MLP reduces Test MAE by **76.7%** relative to the linear baselines (`~3.27 µε → 0.761 µε`) by capturing non-linear thermal drift, leaving zero-mean approximately Gaussian residuals.

### 2. Structural Reconstruction (`t = 13 min`, Load at `x = 14 m`)

After subtracting predicted baseline thermal strains, flexural curvature `κ(x) = (ε_bot − ε_top) / h × 10⁻⁶` is fitted with a polynomial and piecewise double-integrated enforcing continuous-beam boundary conditions (`w(0) = w(8.95 m) = w(17.9 m) = 0`):

- **Bending Moment MAD:** `1.05 kNm` vs. reference DT curve (peak `6.72 kNm` calculated vs. `7.56 kNm` paper DT).
- **Vertical Deflection MAD:** `0.054 mm` vs. reference curve (peak `-0.23 mm` calculated vs. `-0.22 mm` paper FE).

### 3. Extension Studies

1. **Sensor-Density Sensitivity Analysis** (`t = 768 s`, load at `x = 14 m`):

   | Configuration | Sensors | Poly Degree | Moment MAE (kNm) | Deflection MAE (mm) | Peak Moment (kNm) |
   | :--- | ---: | ---: | ---: | ---: | ---: |
   | Full Array | 16 (`1.0 m`) | 4 | 1.05 | 0.054 | 6.72 |
   | Reduced Array | 8 (`2.0 m`) | 4 | 1.15 | 0.050 | 10.01 |
   | Sparse Array | 4 (`4.0 m`) | 2 | 3.32 | 0.105 | 15.26 |

   A 4-sensor layout restricts the fit to a quadratic polynomial, which cannot capture double curvature over the central pier support (`x = 8.95 m`), demonstrating why at least 5 spatial stations are needed for continuous-span reconstruction.

2. **Dynamic Concrete Cracking (Branson's Equation):** Computes `I_eff(x) = (M_cr / |M|)³ I_g + [1 − (M_cr / |M|)³] I_cr` with `M_cr = 5.0 kNm` and `I_cr = 0.35 I_g`. At the peak moment of `6.72 kNm`, local stiffness retention drops to **`61.8%`**.
3. **Real-Time SLS Anomaly Detection:** Continuously monitors span-wide bending moment and deflection against configurable thresholds (default `±5.0 kNm` and `±0.15 mm`), flagging approaching warnings (`≥ 80%`) and limit exceedances (`> 100%`) across KPIs, charts, alert history, and the 3D scene.

---

## Diagnostic Plots

| ANN Baseline Tracking (`STR_A_Bot_02m`) | Residual Error Density | Normal Q-Q Plot |
| :---: | :---: | :---: |
| ![ANN Baseline Strain Prediction](assets/baseline_prediction.png) | ![Residual Error Density Plots](assets/error_density.png) | ![Normal Q-Q Plots](assets/qq_plot.png) |

---

## Repository Structure

```text
replication-SHM/
├── index.html                  # Interactive Digital Twin dashboard (GitHub Pages entry point)
├── tokens.css                  # Shared Dark / Light publication design tokens
├── style.css                   # Responsive ISA-101 HMI dashboard stylesheet
├── app.js                      # Three.js viewport, Chart.js overlays, streaming loader, schema v2 accessors
├── assets/                     # Diagnostic figures embedded in the dashboard & README
│   ├── baseline_prediction.png
│   ├── error_density.png
│   └── qq_plot.png
├── backend/
│   ├── generate_data.py        # Physically-informed synthetic thermal + moving-load data generator
│   ├── train_models.py         # ANN (MLP), Linear, Ridge, and Lasso training + diagnostic plots
│   ├── structural_analysis.py  # Curvature fit, piecewise double integration, schema v2 JSON export
│   ├── training_data.csv       # Synthetic load-free thermal training set (1,000 samples)
│   ├── load_test_data.csv      # Synthetic moving-load evaluation set (960 samples)
│   ├── ann_model.pkl           # Trained MLP model and scalers
│   ├── all_models.pkl          # All trained baseline models and scalers
│   └── frontend_data.json      # Compact schema v2 telemetry (~2.3 MiB gzipped) for the web app
└── Replication_Report.tex      # Full LaTeX scientific replication report (IEEEtran)
```

---

## Reproduce Locally

### 1. Run the Python ML & Mechanics Pipeline

```bash
pip install numpy pandas scikit-learn scipy matplotlib
python backend/generate_data.py
python backend/train_models.py
python backend/structural_analysis.py
```

### 2. Launch the Interactive Dashboard

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000) in a modern browser.

*(Note: `backend/frontend_data.json` is stored in a compact `schema_version: 2` format — deduplicated `raw`/`base` matrices with client-side Branson stiffness computation — cutting gzipped transfer size by ~91% from `25.84 MiB` to `2.28 MiB`.)*

---

## Authors & Academic Context

- **Atalay Fersiz** (with Behailu Temesgen Habe)
- Chair of Civil Systems Engineering, Faculty VI, **Technische Universität Berlin**
- Prepared for **Prof. Dr.-Ing. Timo Hartmann** (May 2026)

### Primary Reference

T. Hielscher, S. Khalil, N. Virgona, and S. A. Hadigheh, *"A neural network based digital twin model for the structural health monitoring of reinforced concrete bridges,"* **Structures**, vol. 57, p. 105248, 2023. DOI: [https://doi.org/10.1016/j.istruc.2023.105248](https://doi.org/10.1016/j.istruc.2023.105248)
