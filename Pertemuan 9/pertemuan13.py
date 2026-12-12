# Step 1
import pandas as pd
import numpy as np

from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
from sklearn.decomposition import PCA

import matplotlib.pyplot as plt

# Step 2
# Memuat data
data = pd.read_csv('data_pelanggan.csv')

# Melihat 5 data teratas
print(data.head())

# Step 3
# Misalnya kita hanya pakai 2 fitur
features = ['pendapatan', 'pengeluaran']
X = data[features]

# Step 4
# Menghapus baris yang punya missing value di fitur yang digunakan
X = X.dropna()

# Step 5
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)


# Step 6
sse = []
k_values = range(1, 11)  # coba dari 1 sampai 10 klaster

for k in k_values:
    kmeans = KMeans(n_clusters=k, random_state=42)
    kmeans.fit(X_scaled)
    sse.append(kmeans.inertia_)  # inertia_ = SSE

# Visualisasi Elbow
plt.figure()
plt.plot(k_values, sse, marker='o')
plt.xlabel('Jumlah Klaster (k)')
plt.ylabel('SSE')
plt.title('Metode Elbow untuk Menentukan k')
plt.show()


# Step 7
k = 3  # misalnya hasil dari elbow
kmeans = KMeans(n_clusters=k, random_state=42)
kmeans.fit(X_scaled)


# Step 8
labels = kmeans.labels_              # label klaster untuk setiap data
centroids = kmeans.cluster_centers_  # koordinat pusat klaster (dalam skala hasil scaling)

print("Label klaster:", np.unique(labels))
print("Centroid (dalam skala standar):\n", centroids)

# Step 9
data_clustered = X.copy()
data_clustered['cluster'] = labels

print(data_clustered.head())

# Step 10
plt.figure()
plt.scatter(
    X_scaled[:, 0], X_scaled[:, 1],
    c=labels,
    alpha=0.7
)

# Plot centroid
plt.scatter(
    centroids[:, 0], centroids[:, 1],
    s=200,
    marker='X'
)

plt.xlabel('Pendapatan (scaled)')
plt.ylabel('Pengeluaran (scaled)')
plt.title('Visualisasi K-Means Clustering (k=3)')
plt.show()

# Step 11
pca = PCA(n_components=2)
X_pca = pca.fit_transform(X_scaled)

plt.figure()
plt.scatter(
    X_pca[:, 0], X_pca[:, 1],
    c=labels,
    alpha=0.7
)

# Transform centroid ke ruang PCA
centroids_pca = pca.transform(centroids)
plt.scatter(
    centroids_pca[:, 0], centroids_pca[:, 1],
    s=200,
    marker='X'
)

plt.xlabel('PC 1')
plt.ylabel('PC 2')
plt.title('Visualisasi K-Means dengan PCA (k=3)')
plt.show()
