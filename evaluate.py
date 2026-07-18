"""
NETRIQ V2 - Comprehensive Model Evaluation Suite
=================================================
Evaluates all 10 trained Random Forest models against their
held-out test sets (same 80/20 stratified split used at training time).

Metrics computed per model:
  - Accuracy
  - Precision (weighted)
  - Recall    (weighted)
  - F1 Score  (weighted)
  - ROC-AUC   (OvR, weighted)

Also outputs: per-class breakdown, confusion matrix summary,
feature importance top-5, and a final summary table.
"""

import sys
import os
import json
import time
import warnings
warnings.filterwarnings("ignore")

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.chdir(os.path.dirname(os.path.abspath(__file__)))

import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    classification_report,
    confusion_matrix,
)
from src.preprocessing import DataPreprocessor

# ─────────────────────────────────────────────────────────────
# MODEL ↔ DATASET MAPPING
# ─────────────────────────────────────────────────────────────
MODELS = [
    {
        "name":    "network_traffic_RandomForest",
        "dataset": "data_sheets/network_traffic_dataset_100000.csv",
        "target":  "Label",
    },
    {
        "name":    "auth_logs_RandomForest",
        "dataset": "data_sheets/authentication_logs_dataset_100000.csv",
        "target":  "Label",
    },
    {
        "name":    "dns_logs_RandomForest",
        "dataset": "data_sheets/dns_logs_dataset_100000.csv",
        "target":  "Label",
    },
    {
        "name":    "email_phishing_RandomForest",
        "dataset": "data_sheets/email_phishing_logs_dataset_100000.csv",
        "target":  "Label",
    },
    {
        "name":    "endpoint_logs_RandomForest",
        "dataset": "data_sheets/endpoint_edr_logs_dataset_100000.csv",
        "target":  "Label",
    },
    {
        "name":    "firewall_RandomForest",
        "dataset": "data_sheets/firewall_logs_dataset_100000.csv",
        "target":  "Label",
    },
    {
        "name":    "http_logs_RandomForest",
        "dataset": "data_sheets/http_https_logs_dataset_100000.csv",
        "target":  "Label",
    },
    {
        "name":    "malware_RandomForest",
        "dataset": "data_sheets/malware_behavior_dataset_100000.csv",
        "target":  "Label",
    },
    {
        "name":    "system_logs_RandomForest",
        "dataset": "data_sheets/system_logs_dataset_100000.csv",
        "target":  "Label",
    },
    {
        "name":    "threat_intel_RandomForest",
        "dataset": "data_sheets/threat_intelligence_dataset_100000.csv",
        "target":  "Label",
    },
]

SEP  = "=" * 72
SEP2 = "-" * 72

def fmt(v):
    return f"{v * 100:.4f}%"

all_results = []

print(SEP)
print("  NETRIQ V2 — MODEL EVALUATION SUITE")
print(f"  Evaluating {len(MODELS)} models | Metrics: Accuracy, Precision, Recall, F1, ROC-AUC")
print(SEP)

for idx, cfg in enumerate(MODELS, 1):
    model_name  = cfg["name"]
    dataset_path = cfg["dataset"]
    target_col  = cfg["target"]

    print(f"\n[{idx}/{len(MODELS)}] {model_name}")
    print(SEP2)

    # ── 1. Load model bundle ─────────────────────────────────
    model_path = f"models/{model_name}.joblib"
    if not os.path.exists(model_path):
        print(f"  [SKIP] Model file not found: {model_path}")
        continue

    bundle     = joblib.load(model_path)
    model      = bundle["model"]
    scaler     = bundle["scaler"]
    # Handle two bundle schemas (newer uses 'target_encoder', older uses 'label_encoder')
    t_encoder  = bundle.get("target_encoder") or bundle.get("label_encoder")
    f_encoders = bundle.get("feature_encoders", {})
    feat_names = bundle["feature_names"]

    # ── 2. Load & preprocess dataset (mirror train.py exactly) ─
    t0 = time.time()
    preprocessor = DataPreprocessor()

    df = preprocessor.load_dataset(dataset_path)
    df = preprocessor.clean_dataset(df)
    df = preprocessor.encode_features(df, target_col)
    X, y = preprocessor.split_features_target(df, target_col)

    # Align columns to what the saved model was trained on
    for col in feat_names:
        if col not in X.columns:
            X[col] = 0
    X = X[feat_names]

    # ── 3. Reproduce the exact same 80/20 stratified split ───
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    # Scale using the saved scaler (transform only — not refit)
    X_test_scaled = pd.DataFrame(
        scaler.transform(X_test), columns=feat_names
    )

    n_test = len(y_test)
    classes = t_encoder.classes_
    n_classes = len(classes)

    # ── 4. Predict ───────────────────────────────────────────
    y_pred      = model.predict(X_test_scaled)
    y_pred_proba = model.predict_proba(X_test_scaled)

    # ── 5. Core Metrics ──────────────────────────────────────
    accuracy  = accuracy_score(y_test, y_pred)
    precision = precision_score(y_test, y_pred, average="weighted", zero_division=0)
    recall    = recall_score(y_test, y_pred,    average="weighted", zero_division=0)
    f1        = f1_score(y_test, y_pred,        average="weighted", zero_division=0)

    # ROC-AUC: use OvR with weighted average for multiclass
    try:
        if n_classes == 2:
            roc_auc = roc_auc_score(y_test, y_pred_proba[:, 1])
        else:
            roc_auc = roc_auc_score(
                y_test, y_pred_proba,
                multi_class="ovr",
                average="weighted"
            )
    except Exception as e:
        roc_auc = float("nan")

    elapsed = time.time() - t0

    # ── 6. Print results ─────────────────────────────────────
    print(f"  Test samples : {n_test:,}   |   Classes : {n_classes}   |   Eval time : {elapsed:.1f}s")
    print()
    print(f"  Accuracy   : {fmt(accuracy)}")
    print(f"  Precision  : {fmt(precision)}  (weighted)")
    print(f"  Recall     : {fmt(recall)}  (weighted)")
    print(f"  F1 Score   : {fmt(f1)}  (weighted)")
    print(f"  ROC-AUC    : {fmt(roc_auc) if not np.isnan(roc_auc) else 'N/A'}  (OvR weighted)")

    # ── 7. Per-class breakdown ────────────────────────────────
    print()
    print("  Per-class Breakdown:")
    report = classification_report(
        y_test, y_pred,
        target_names=[str(c) for c in classes],
        output_dict=True,
        zero_division=0
    )
    print(f"  {'Class':<22} {'Precision':>10} {'Recall':>10} {'F1':>10} {'Support':>10}")
    print(f"  {'-'*22} {'-'*10} {'-'*10} {'-'*10} {'-'*10}")
    for cls in [str(c) for c in classes]:
        if cls in report:
            r = report[cls]
            print(f"  {cls:<22} {r['precision']:>10.4f} {r['recall']:>10.4f} {r['f1-score']:>10.4f} {int(r['support']):>10,}")

    # ── 8. Confusion Matrix summary ───────────────────────────
    cm = confusion_matrix(y_test, y_pred)
    correct  = cm.trace()
    total    = cm.sum()
    print(f"\n  Confusion Matrix: {correct:,} correct / {total:,} total ({correct/total*100:.2f}%)")

    # ── 9. Top-5 Feature Importances ─────────────────────────
    importances = model.feature_importances_
    top5_idx = np.argsort(importances)[::-1][:5]
    print(f"\n  Top-5 Feature Importances:")
    for rank, fi in enumerate(top5_idx, 1):
        print(f"    {rank}. {feat_names[fi]:<35} {importances[fi]:.4f}")

    # ── 10. Store for summary table ───────────────────────────
    all_results.append({
        "Model":     model_name.replace("_RandomForest", "").replace("_", " ").title(),
        "Accuracy":  accuracy,
        "Precision": precision,
        "Recall":    recall,
        "F1":        f1,
        "ROC-AUC":   roc_auc,
        "Test N":    n_test,
        "Classes":   n_classes,
    })

# ─────────────────────────────────────────────────────────────
# FINAL SUMMARY TABLE
# ─────────────────────────────────────────────────────────────
print(f"\n\n{SEP}")
print("  FINAL SUMMARY — ALL MODELS")
print(SEP)

header = f"  {'Model':<30} {'Accuracy':>10} {'Precision':>10} {'Recall':>10} {'F1':>10} {'ROC-AUC':>10}"
print(header)
print(f"  {'-'*30} {'-'*10} {'-'*10} {'-'*10} {'-'*10} {'-'*10}")

for r in all_results:
    roc = f"{r['ROC-AUC']*100:.2f}%" if not np.isnan(r['ROC-AUC']) else "   N/A"
    print(
        f"  {r['Model']:<30} "
        f"{r['Accuracy']*100:>9.2f}% "
        f"{r['Precision']*100:>9.2f}% "
        f"{r['Recall']*100:>9.2f}% "
        f"{r['F1']*100:>9.2f}% "
        f"{r['ROC-AUC']*100:>9.2f}%"
    )

# Averages
if all_results:
    avg_acc  = np.mean([r["Accuracy"]  for r in all_results])
    avg_prec = np.mean([r["Precision"] for r in all_results])
    avg_rec  = np.mean([r["Recall"]    for r in all_results])
    avg_f1   = np.mean([r["F1"]        for r in all_results])
    valid_roc = [r["ROC-AUC"] for r in all_results if not np.isnan(r["ROC-AUC"])]
    avg_roc  = np.mean(valid_roc) if valid_roc else float("nan")

    print(f"  {'-'*30} {'-'*10} {'-'*10} {'-'*10} {'-'*10} {'-'*10}")
    roc_str = f"{avg_roc*100:>9.2f}%" if not np.isnan(avg_roc) else "   N/A"
    print(
        f"  {'AVERAGE':<30} "
        f"{avg_acc*100:>9.2f}% "
        f"{avg_prec*100:>9.2f}% "
        f"{avg_rec*100:>9.2f}% "
        f"{avg_f1*100:>9.2f}% "
        f"{roc_str}"
    )

print(SEP)
print(f"\n  Models evaluated : {len(all_results)}")
print(f"  Evaluation complete.")
print(SEP)

# ─────────────────────────────────────────────────────────────
# SAVE JSON RESULTS
# ─────────────────────────────────────────────────────────────
output = []
for r in all_results:
    output.append({k: (round(v, 6) if isinstance(v, float) else v) for k, v in r.items()})

out_path = "reports/evaluation_results.json"
os.makedirs("reports", exist_ok=True)
with open(out_path, "w") as f:
    json.dump(output, f, indent=2)

print(f"\n  Results saved to: {out_path}")
