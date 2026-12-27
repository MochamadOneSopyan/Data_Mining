# Tambang Data

Dashboard interaktif untuk tugas mata kuliah Data Mining. Isinya empat topik dari repo ini: penyaring spam, loyalitas pelanggan, segmentasi pengunjung mal, dan aturan asosiasi.

![Halaman ringkasan: bongkahan tambang 3D berisi 6.777 kristal](docs/tangkapan-layar/ringkasan.webp)

![Kristal beterbangan lalu menyusun bongkahan](docs/tangkapan-layar/pembukaan.webp)

Temanya tambang di malam hari. Satu kristal di bongkahan 3D adalah satu baris data asli, totalnya 6.777. Bongkahannya bisa diputar, dan kristal di dekat kursor menyala seperti terkena senter penambang. Saat sebuah topik dibuka, kristal yang sama terbang menjadi titik di grafiknya. Tiap topik punya satu warna permata sendiri.

## Tentang proyek ini

| | |
|---|---|
| Pembuat | **Mochamad One Sopyan**, Teknik Informatika, Universitas Pamulang |
| Mata kuliah | Data Mining, dosen Ir. Tri Prasetyo, S.Kom., S.T., M.Kom. |
| Bagian spam | Kelompok 7: Lucy Worowaty Suharno, Miranda Rahma Oktaviani, Mochamad One Sopyan |

## Hasil

| Topik | Metode | Data | Hasil |
|---|---|---|---|
| Spam | Naive Bayes | 5.572 pesan, 1.672 untuk uji | Akurasi 98,2%, presisi 97,5%, recall 88,6%, F1 92,8% |
| Loyalitas | Decision Tree | 1.000 pelanggan, 200 untuk uji | Akurasi 100% |
| Loyalitas | KNN, k = 15 | 1.000 pelanggan, 200 untuk uji | Akurasi 88,0% |
| Segmen | K-Means, K = 5 | 200 pengunjung mal | Inersia 65,6 |
| Asosiasi | Apriori | 5 transaksi contoh soal UAS | Kopi → Susu dan Mentega → Roti, confidence 100%, lift 1,25 |

Tiga hal yang perlu diingat saat membaca hasilnya:

- **Akurasi 100% pada Decision Tree** terjadi karena label di file Excel mengikuti satu aturan: pembelian lebih dari 7 dan pendapatan di atas 50 juta. Pohon keputusan menemukan kembali aturan itu.
- **Dataset spam berisi 403 pesan kembar.** Setelah kembarannya dibuang, akurasinya 98,5% dan recall 91,4%.
- **Aturan Susu → Roti** punya confidence 75%, tetapi lift-nya 0,94. Roti sudah dibeli di 80% transaksi, jadi susu tidak menaikkan peluangnya.

## Menjalankan dashboard

Unduh atau clone repo ini, lalu buka `dashboard/index.html` di browser. Tidak perlu server, instalasi, atau internet. Bongkahan 3D butuh WebGL. Kalau browser tidak mendukungnya, bongkahan disembunyikan dan bagian lain tetap berjalan.

```bash
git clone https://github.com/MochamadOneSopyan/Data_Mining.git
```

## Fitur

### Spam

![Sebaran skor 1.672 pesan uji](docs/tangkapan-layar/spam.webp)

Geser ambang penyaring, dan akurasi, presisi, recall, F1, serta matriksnya dihitung ulang. Pesan sendiri juga bisa diuji, dan letak skornya langsung muncul di grafik. Dashboard menunjukkan kata mana yang mendorong ke spam dan mana yang mendorong ke pesan biasa. Datanya SMS berbahasa Inggris, jadi pesannya perlu berbahasa Inggris.

![Menguji pesan sendiri](docs/tangkapan-layar/uji-pesan.webp)

### Loyalitas

![Daerah loyal Decision Tree dalam ruang 3D](docs/tangkapan-layar/loyalitas.webp)

Atur umur, pendapatan, dan jumlah pembelian seorang pelanggan baru, lalu bandingkan tebakan Decision Tree dan KNN. Grafiknya berupa ruang 3D dengan sumbu pendapatan, jumlah pembelian, dan umur. Seret untuk memutarnya, atau pilih 2D untuk tampilan datar. Pada mode KNN, garis menunjukkan 15 tetangga terdekatnya. Mode "Yang berbeda" menampilkan 108 pelanggan yang dinilai berbeda oleh kedua metode.

![15 tetangga terdekat pada KNN](docs/tangkapan-layar/knn.webp)

### Segmen

![Lima kelompok pengunjung mal](docs/tangkapan-layar/segmen.webp)

Ubah K dari 1 sampai 10, atau jalankan K-Means dari titik awal acak dan lihat pusat kelompoknya bergerak di tiap putaran. Tampilan 3D menambahkan umur sebagai sumbu ketiga. Di bawahnya ada profil kelompok, grafik elbow, dan sebaran umur.

### Asosiasi

![Lima transaksi yang bisa diubah](docs/tangkapan-layar/asosiasi.webp)

Centang barang di tiap transaksi, lalu atur support dan confidence minimum. Aturan dan lift-nya dihitung ulang, lalu digambar sebagai peta antarbarang.

![Peta aturan antarbarang](docs/tangkapan-layar/peta-aturan.webp)

Isi kelima transaksi disusun dari tabel frekuensi di lembar jawaban UAS.

### Di HP

<p>
  <img src="docs/tangkapan-layar/hp-ringkasan.webp" width="260" alt="Ringkasan di layar HP">
  <img src="docs/tangkapan-layar/hp-spam.webp" width="260" alt="Spam di layar HP">
  <img src="docs/tangkapan-layar/hp-segmen.webp" width="260" alt="Segmen di layar HP">
</p>

## Menyusun ulang data

`dashboard/js/data.js` dibuat dari dataset di repo ini dengan setelan yang sama seperti tugas aslinya. Jalankan ini kalau datasetnya berubah:

```bash
pip install -r requirements.txt
python dashboard/bangun_data.py
```

Naive Bayes, KNN, dan Decision Tree berjalan di browser lewat `dashboard/js/model.js`. Hasilnya sudah dicocokkan dengan scikit-learn: matriks kesalahannya sama untuk ketiga model.

Beberapa angka di teks halaman ditulis langsung di `dashboard/index.html`, misalnya akurasi 98,2% di Ringkasan. Kalau datasetnya berubah, periksa lagi teks itu.

## Skrip tugas

| File | Isi | Cara menjalankan |
|---|---|---|
| `decision_tree_autorun_windows.py` | Decision Tree dan GridSearchCV | Dari folder utama. Hasilnya di `dt_autorun_outputs/` |
| `knn_autorun_windows.py` | KNN dan GridSearchCV | Dari folder utama. Hasilnya di `knn_autorun_outputs/` |
| `UAS/Kmeans.py` | K-Means pada data mal | Dari folder `UAS`, karena CSV dibaca dari folder itu |
| `Pertemuan 9/pertemuan13.py` | Latihan K-Means dan PCA | Butuh `data_pelanggan.csv`, yang belum ada di repo |

## Struktur folder

```text
Data_Mining/
├── dashboard/
│   ├── index.html            # Halaman dashboard
│   ├── css/gaya.css
│   ├── js/data.js            # Data, dibuat oleh bangun_data.py
│   ├── js/model.js           # Naive Bayes, Decision Tree, KNN, K-Means, Apriori
│   ├── js/bumi.js            # Bongkahan tambang 3D di Ringkasan
│   ├── js/panggung.js        # Kanvas grafik titik dan gerak butirnya
│   ├── js/app.js             # Kendali dan grafik lain
│   ├── js/vendor/            # Three.js, lisensi MIT
│   ├── font/                 # Geologica, lisensi SIL OFL 1.1
│   └── bangun_data.py
├── docs/tangkapan-layar/     # Gambar untuk README ini
├── UAS/                      # K-Means dan lembar jawaban
├── Pertemuan 9/              # Latihan K-Means
├── dt_autorun_outputs/       # Hasil Decision Tree
├── knn_autorun_outputs/      # Hasil KNN
├── spam.csv                  # Data pesan
└── Dataset_Klasifikasi_Loyalitas_1000.xlsx
```

## Teknologi

Python, pandas, dan scikit-learn untuk menyusun data. HTML, CSS, JavaScript, Canvas, dan SVG untuk dashboard, tanpa framework. Three.js dipakai hanya untuk bongkahan 3D di Ringkasan.

## Sumber data

- `spam.csv`: kumpulan pesan SMS spam dari Kaggle.
- `UAS/OriMall_Customers.csv`: Mall Customers dari Kaggle.
- `Dataset_Klasifikasi_Loyalitas_1000.xlsx`: file dari tugas klasifikasi. Sumber aslinya tidak tercatat di repo.
