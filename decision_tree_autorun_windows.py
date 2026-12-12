#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Decision Tree Trainer (Auto-Run, Windows-friendly)
- Membaca Excel dari folder yang sama dengan file .py ini
- Jika tidak menemukan nama spesifik, ambil .xlsx pertama
"""
import pandas as pd
from sklearn.model_selection import train_test_split, GridSearchCV, StratifiedKFold
from sklearn.tree import DecisionTreeClassifier, plot_tree
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.preprocessing import LabelEncoder
import matplotlib.pyplot as plt
import joblib
from pathlib import Path

HERE = Path(__file__).resolve().parent

# Cari file Excel
preferred = HERE / "Dataset_Klasifikasi_Loyalitas_1000.xlsx"
if preferred.exists():
    excel_path = preferred
else:
    xlsx_list = sorted(HERE.glob("*.xlsx"))
    if not xlsx_list:
        raise FileNotFoundError("Tidak ditemukan file .xlsx di folder yang sama. Letakkan file Excel di sini.")
    excel_path = xlsx_list[0]

outdir = HERE / "dt_autorun_outputs"
outdir.mkdir(parents=True, exist_ok=True)

def find_col(df, candidates):
    cols = {c.lower().strip(): c for c in df.columns}
    for cand in candidates:
        key = cand.lower().strip()
        if key in cols:
            return cols[key]
    for c in df.columns:
        cl = c.lower().strip()
        if any(cand.lower().strip() in cl for cand in candidates):
            return c
    return None

# 1) Load
df = pd.read_excel(excel_path)

# 2) Columns
col_umur       = find_col(df, ["umur","age"])
col_income     = find_col(df, ["pendapatan","income","penghasilan"])
col_pembelian  = find_col(df, ["jumlah pembelian","pembelian","purchases"])

target = find_col(df, ["label","kelas","loyalitas","loyal","target"])
proxy_used = False
if target is None:
    target = find_col(df, ["hasil decision tree","decision tree","hasil_dt","pred_dt"])
    proxy_used = True
if target is None:
    raise KeyError("Tidak ada kolom label. Tambahkan kolom target atau kolom hasil decision tree.")

features = [col_umur, col_income, col_pembelian]

# 3) Prep
X = df[features].apply(pd.to_numeric, errors="coerce")
y_raw = df[target].astype(str)
mask = X.notna().all(axis=1) & y_raw.notna()
X = X.loc[mask]
y_raw = y_raw.loc[mask]

le = LabelEncoder()
y = le.fit_transform(y_raw)

# 4) Train
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
param_grid = {
    "criterion": ["gini","entropy","log_loss"],
    "max_depth": [None,3,5,7,10],
    "min_samples_split": [2,5,10],
    "min_samples_leaf": [1,2,4],
}
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
gs = GridSearchCV(DecisionTreeClassifier(random_state=42), param_grid, cv=cv, scoring="accuracy", n_jobs=-1)
gs.fit(X_train, y_train)
best = gs.best_estimator_

# 5) Eval
from sklearn.metrics import accuracy_score
y_pred = best.predict(X_test)
acc = accuracy_score(y_test, y_pred)
rep = classification_report(y_test, y_pred, digits=4)
cm = confusion_matrix(y_test, y_pred)

# 6) Save
joblib.dump({"model": best, "label_encoder": le, "feature_cols": features}, outdir / "model_decision_tree.joblib")
import pandas as pd
pd.DataFrame(cm).to_csv(outdir / "confusion_matrix.csv", index=False)
pd.DataFrame({"feature": features, "importance": best.feature_importances_}).to_csv(outdir / "feature_importances.csv", index=False)

# plot tree
import matplotlib.pyplot as plt
plt.figure(figsize=(16,9))
plot_tree(best, feature_names=features, class_names=le.classes_.tolist(), filled=True, rounded=True, fontsize=9)
plt.tight_layout()
plt.savefig(outdir / "decision_tree_plot.png", dpi=150)
plt.close()

# prediksi
pred_df = X_test.copy()
pred_df["Prediksi_DT"] = le.inverse_transform(y_pred)
pred_df.to_csv(outdir / "prediksi_dt.csv", index=False)

# laporan
with open(outdir / "laporan_dt.txt","w",encoding="utf-8") as f:
    if proxy_used:
        f.write("[PERINGATAN] Menggunakan kolom 'hasil decision tree' sebagai proxy label.\n\n")
    f.write(f"File Excel: {excel_path.name}\n")
    f.write(f"Akurasi Uji: {acc:.4f}\n")
    f.write(f"Best Params: {gs.best_params_}\n\n")
    f.write(rep)

print("Selesai. Lihat folder:", outdir)
print("File Excel yang dipakai:", excel_path)
