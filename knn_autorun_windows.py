#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
KNN Trainer (Auto-Run, Windows-friendly)
- Membaca Excel dari folder yang sama dengan file .py ini
- Jika tidak menemukan nama spesifik, ambil .xlsx pertama
"""
import pandas as pd
from sklearn.model_selection import train_test_split, GridSearchCV, StratifiedKFold
from sklearn.neighbors import KNeighborsClassifier
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.pipeline import Pipeline
from pathlib import Path
import joblib

HERE = Path(__file__).resolve().parent

preferred = HERE / "Dataset_Klasifikasi_Loyalitas_1000.xlsx"
if preferred.exists():
    excel_path = preferred
else:
    xlsx_list = sorted(HERE.glob("*.xlsx"))
    if not xlsx_list:
        raise FileNotFoundError("Tidak ditemukan file .xlsx di folder yang sama. Letakkan file Excel di sini.")
    excel_path = xlsx_list[0]

outdir = HERE / "knn_autorun_outputs"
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

df = pd.read_excel(excel_path)

col_umur       = find_col(df, ["umur","age"])
col_income     = find_col(df, ["pendapatan","income","penghasilan"])
col_pembelian  = find_col(df, ["jumlah pembelian","pembelian","purchases"])

target = find_col(df, ["label","kelas","loyalitas","loyal","target"])
proxy_used = False
if target is None:
    target = find_col(df, ["hasil knn","knn","pred_knn","hasil_knn"])
    proxy_used = True
if target is None:
    raise KeyError("Tidak ada kolom label. Tambahkan kolom target atau kolom hasil knn.")

features = [col_umur, col_income, col_pembelian]

X = df[features].apply(pd.to_numeric, errors="coerce")
y_raw = df[target].astype(str)
mask = X.notna().all(axis=1) & y_raw.notna()
X = X.loc[mask]
y_raw = y_raw.loc[mask]

le = LabelEncoder()
y = le.fit_transform(y_raw)

pipe = Pipeline([("scaler", StandardScaler()), ("knn", KNeighborsClassifier())])
param_grid = {
    "knn__n_neighbors": [3,5,7,9,11,15,21],
    "knn__weights": ["uniform","distance"],
    "knn__p": [1,2],
    "knn__leaf_size": [15,30,45],
    "knn__metric": ["minkowski"],
}
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=42)
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
gs = GridSearchCV(pipe, param_grid=param_grid, cv=cv, n_jobs=-1, scoring="accuracy")
gs.fit(X_train, y_train)
best = gs.best_estimator_

y_pred = best.predict(X_test)
acc = accuracy_score(y_test, y_pred)
rep = classification_report(y_test, y_pred, digits=4)
cm = confusion_matrix(y_test, y_pred)

joblib.dump({"model": best, "label_encoder": le, "feature_cols": features}, outdir / "model_knn.joblib")
import pandas as pd
pd.DataFrame(cm).to_csv(outdir / "confusion_matrix.csv", index=False)
pd.DataFrame(gs.cv_results_).to_csv(outdir / "cv_results.csv", index=False)

pred_df = X_test.copy()
pred_df["Prediksi_KNN"] = le.inverse_transform(y_pred)
pred_df.to_csv(outdir / "prediksi_knn.csv", index=False)

with open(outdir / "laporan_knn.txt","w",encoding="utf-8") as f:
    if proxy_used:
        f.write("[PERINGATAN] Menggunakan kolom 'hasil knn' sebagai proxy label.\n\n")
    f.write(f"File Excel: {excel_path.name}\n")
    f.write(f"Akurasi Uji: {acc:.4f}\n")
    f.write(f"Best Params: {gs.best_params_}\n\n")
    f.write(rep)

print("Selesai. Lihat folder:", outdir)
print("File Excel yang dipakai:", excel_path)
