"""Menyusun js/data.js untuk dashboard dari dataset di repo ini.

Jalankan dari folder mana saja:
    python dashboard/bangun_data.py

Setelan model sama dengan tugas aslinya:
- Naive Bayes: slide kelompok 7 (70:30, CountVectorizer, MultinomialNB, random_state=42)
- Decision Tree dan KNN: decision_tree_autorun_windows.py dan knn_autorun_windows.py
- K-Means: UAS/Kmeans.py (StandardScaler, random_state=42)
"""
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.metrics import confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier

SINI = Path(__file__).resolve().parent
REPO = SINI.parent
BENIH = 42


# Contoh spam yang lolos untuk halaman Spam. Dipilih dari 25 pesan karena tidak vulgar.
CONTOH_LOLOS = ("Ur balance is now", "INTERFLORA", "Missed call alert", "Do you ever notice", "Email AlertFrom")


def bulat(nilai, angka=4):
    return np.round(np.asarray(nilai, dtype=float), angka).tolist()


def latih_spam(data):
    X_latih, X_uji, y_latih, y_uji = train_test_split(
        data["teks"], data["spam"], test_size=0.3, random_state=BENIH
    )
    vektor = CountVectorizer()
    model = MultinomialNB().fit(vektor.fit_transform(X_latih), y_latih)
    log_peluang = model.predict_log_proba(vektor.transform(X_uji))
    skor = log_peluang[:, 1] - log_peluang[:, 0]
    return vektor, model, X_uji, y_uji, skor


def data_spam():
    data = pd.read_csv(REPO / "spam.csv", encoding="latin-1")[["v1", "v2"]]
    data.columns = ["label", "teks"]
    data["spam"] = (data["label"] == "spam").astype(int)
    vektor, model, X_uji, y_uji, skor = latih_spam(data)

    kata = vektor.get_feature_names_out()
    jumlah = model.feature_count_.astype(int)

    # Pesan yang sama persis bisa muncul di data latih dan data uji sekaligus.
    unik = data.drop_duplicates("teks")
    _, _, _, y_unik, skor_unik = latih_spam(unik)

    uji = pd.DataFrame({"teks": X_uji, "spam": y_uji, "skor": skor})
    return {
        "total": len(data),
        "totalSpam": int(data["spam"].sum()),
        "label": "".join(data["spam"].astype(str)),
        "uji": [int(i) for i in uji.index],
        "skor": bulat(uji["skor"], 2),
        "kata": " ".join(kata),
        "nHam": jumlah[0].tolist(),
        "nSpam": jumlah[1].tolist(),
        "prior": bulat(model.class_log_prior_, 6),
        "salahTahan": uji[(uji.spam == 0) & (uji.skor > 0)].teks.str.strip().tolist(),
        "contohLolos": uji[
            (uji.spam == 1) & (uji.skor <= 0) & uji.teks.str.strip().str.startswith(CONTOH_LOLOS)
        ].teks.str.strip().tolist(),
        "tanpaDuplikat": {
            "duplikat": len(data) - len(unik),
            "matriks": confusion_matrix(y_unik, (skor_unik > 0).astype(int)).tolist(),
        },
    }


def simpul(pohon, kelas, i=0):
    isi = pohon.value[i][0] * pohon.n_node_samples[i]
    hasil = {
        "n": int(pohon.n_node_samples[i]),
        "loyal": int(round(isi[kelas.index("Loyal")])),
        "kelas": kelas[int(np.argmax(isi))],
    }
    if pohon.children_left[i] != -1:
        hasil["fitur"] = int(pohon.feature[i])
        hasil["batas"] = float(pohon.threshold[i])
        hasil["ya"] = simpul(pohon, kelas, pohon.children_left[i])
        hasil["tidak"] = simpul(pohon, kelas, pohon.children_right[i])
    return hasil


def data_loyalitas():
    data = pd.read_excel(REPO / "Dataset_Klasifikasi_Loyalitas_1000.xlsx")
    data.columns = ["id", "umur", "pendapatan", "pembelian", "dt", "knn"]
    X = data[["umur", "pendapatan", "pembelian"]].to_numpy(float)

    def bagi(kolom):
        return train_test_split(
            np.arange(len(data)), data[kolom], test_size=0.2, stratify=data[kolom], random_state=BENIH
        )

    latih, uji, y_latih, y_uji = bagi("dt")
    pohon = DecisionTreeClassifier(random_state=BENIH).fit(X[latih], y_latih)
    matriks_dt = confusion_matrix(y_uji, pohon.predict(X[uji]))

    latih, uji, y_latih, y_uji = bagi("knn")
    skala = StandardScaler().fit(X[latih])
    # Parameter terbaik dari knn_autorun_outputs/laporan_knn.txt
    knn = make_pipeline(
        StandardScaler(), KNeighborsClassifier(n_neighbors=15, p=1, weights="distance", leaf_size=15)
    ).fit(X[latih], y_latih)
    matriks_knn = confusion_matrix(y_uji, knn.predict(X[uji]))

    cv = pd.read_csv(REPO / "knn_autorun_outputs" / "cv_results.csv")
    cv = cv[(cv.param_knn__leaf_size == 15) & (cv.param_knn__p == 1)]
    kurva = {
        bobot: [[int(r.param_knn__n_neighbors), round(r.mean_test_score, 4)] for r in grup.itertuples()]
        for bobot, grup in cv.groupby("param_knn__weights")
    }
    penting = pd.read_csv(REPO / "dt_autorun_outputs" / "feature_importances.csv")
    return {
        "baris": data[["umur", "pendapatan", "pembelian"]].astype(int).to_numpy().tolist(),
        "dt": "".join((data.dt == "Loyal").astype(int).astype(str)),
        "knn": "".join((data.knn == "Loyal").astype(int).astype(str)),
        "latihKnn": [int(i) for i in latih],
        "rata": skala.mean_.tolist(),
        "simpangan": skala.scale_.tolist(),
        "pohon": simpul(pohon.tree_, list(pohon.classes_)),
        "matriksDt": matriks_dt.tolist(),
        "matriksKnn": matriks_knn.tolist(),
        "kurvaKnn": kurva,
        "penting": bulat(penting["importance"]),
    }


def data_segmen():
    data = pd.read_csv(REPO / "UAS" / "OriMall_Customers.csv")
    fitur = data[["Annual Income (k$)", "Spending Score (1-100)"]]
    skala = StandardScaler().fit(fitur)
    X = skala.transform(fitur)
    hasil = []
    for k in range(1, 11):
        km = KMeans(n_clusters=k, random_state=BENIH).fit(X)
        # Klaster diurutkan dari pendapatan terendah supaya hurufnya tetap.
        urutan = np.argsort(km.cluster_centers_[:, 0])
        posisi = np.argsort(urutan)
        hasil.append({
            "inersia": round(float(km.inertia_), 2),
            "label": [int(posisi[i]) for i in km.labels_],
        })
    return {
        "baris": [
            [int(r[1] == "Female"), r[2], r[3], r[4]]
            for r in data.itertuples(index=False, name=None)
        ],
        "rata": skala.mean_.tolist(),
        "simpangan": skala.scale_.tolist(),
        "hasil": hasil,
    }


def main():
    data = {"spam": data_spam(), "loyalitas": data_loyalitas(), "segmen": data_segmen()}
    isi = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    tujuan = SINI / "js" / "data.js"
    tujuan.write_text(
        "/* Dibuat oleh bangun_data.py. Jangan diubah langsung. */\nwindow.DATA=" + isi + ";\n", encoding="utf-8"
    )
    s, l = data["spam"], data["loyalitas"]
    print("Selesai:", tujuan)
    print("Pesan:", s["total"], "| uji:", len(s["uji"]), "| kata:", len(s["nHam"]))
    print("Matriks DT:", l["matriksDt"], "| KNN:", l["matriksKnn"])
    print("Inersia K=5:", data["segmen"]["hasil"][4]["inersia"])


if __name__ == "__main__":
    main()
