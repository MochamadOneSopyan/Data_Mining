/* Model yang berjalan di browser. Hitungannya mengikuti scikit-learn. */
(() => {
  const D = globalThis.DATA;

  const jumlah = (arr) => arr.reduce((a, b) => a + b, 0);
  const acakBerbenih = (benih) => () => {
    benih = (benih + 0x6d2b79f5) | 0;
    let t = Math.imul(benih ^ (benih >>> 15), 1 | benih);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* Naive Bayes multinomial, alpha = 1 */
  const S = D.spam;
  const daftarKata = S.kata.split(' ');
  const indeksKata = new Map(daftarKata.map((k, i) => [k, i]));
  const V = daftarKata.length;
  const totalHam = jumlah(S.nHam) + V;
  const totalSpam = jumlah(S.nSpam) + V;
  const bobotKata = (i) => Math.log((S.nSpam[i] + 1) / totalSpam) - Math.log((S.nHam[i] + 1) / totalHam);
  const priorSpam = S.prior[1] - S.prior[0];

  const nilaiPesan = (teks) => {
    const hitung = new Map();
    for (const k of teks.toLowerCase().match(/[\p{L}\p{N}_]{2,}/gu) || []) hitung.set(k, (hitung.get(k) || 0) + 1);
    const dikenal = [];
    const asing = [];
    for (const [kata, n] of hitung) {
      const i = indeksKata.get(kata);
      if (i === undefined) asing.push(kata);
      else dikenal.push({ kata, n, bobot: bobotKata(i) * n });
    }
    const skor = priorSpam + jumlah(dikenal.map((k) => k.bobot));
    dikenal.sort((a, b) => Math.abs(b.bobot) - Math.abs(a.bobot));
    return { skor, peluang: 1 / (1 + Math.exp(-skor)), dikenal, asing };
  };

  const kataKhas = (n) =>
    daftarKata
      .map((kata, i) => ({ kata, spam: S.nSpam[i], ham: S.nHam[i], bobot: bobotKata(i) }))
      .sort((a, b) => b.bobot - a.bobot)
      .slice(0, n);

  const matriksSpam = (ambang) => {
    const m = { ts: 0, ls: 0, sh: 0, bh: 0 }; // tahan spam, lolos spam, salah tahan ham, benar ham
    S.uji.forEach((id, j) => {
      const spam = S.label[id] === '1';
      const ditahan = S.skor[j] > ambang;
      m[spam ? (ditahan ? 'ts' : 'ls') : ditahan ? 'sh' : 'bh']++;
    });
    return m;
  };

  const metrik = ({ ts, ls, sh, bh }) => {
    const presisi = ts + sh ? ts / (ts + sh) : 0;
    const recall = ts + ls ? ts / (ts + ls) : 0;
    return {
      akurasi: (ts + bh) / (ts + ls + sh + bh),
      presisi,
      recall,
      f1: presisi + recall ? (2 * presisi * recall) / (presisi + recall) : 0,
    };
  };

  /* Decision Tree */
  const L = D.loyalitas;
  const tebakPohon = (x) => {
    let s = L.pohon;
    const jalur = [s];
    while (s.fitur !== undefined) {
      s = x[s.fitur] <= s.batas ? s.ya : s.tidak;
      jalur.push(s);
    }
    return { loyal: s.kelas === 'Loyal', jalur };
  };

  /* KNN: 15 tetangga, jarak Manhattan pada data yang distandarkan, bobot 1/jarak */
  const tebakKnn = (x, k = 15) => {
    const tetangga = L.latihKnn
      .map((id) => {
        const b = L.baris[id];
        let jarak = 0;
        for (let f = 0; f < 3; f++) jarak += Math.abs(b[f] - x[f]) / L.simpangan[f];
        return { id, jarak, loyal: L.knn[id] === '1' };
      })
      .sort((a, b) => a.jarak - b.jarak)
      .slice(0, k);
    const persis = tetangga.filter((t) => t.jarak < 1e-12);
    const suara = persis.length ? persis.map((t) => [t, 1]) : tetangga.map((t) => [t, 1 / t.jarak]);
    const total = jumlah(suara.map((s) => s[1]));
    const peluang = jumlah(suara.filter(([t]) => t.loyal).map((s) => s[1])) / total;
    return { loyal: peluang < 0.5 ? false : true, peluang, tetangga };
  };

  /* K-Means (algoritma Lloyd) dari titik awal acak */
  const G = D.segmen;
  const titik = G.baris.map((b) => [(b[2] - G.rata[0]) / G.simpangan[0], (b[3] - G.rata[1]) / G.simpangan[1]]);
  const jarak2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  const keAsal = (p) => [p[0] * G.simpangan[0] + G.rata[0], p[1] * G.simpangan[1] + G.rata[1]];

  const langkahKmeans = (k, benih) => {
    const acak = acakBerbenih(benih);
    const pilih = new Set();
    while (pilih.size < k) pilih.add(Math.floor(acak() * titik.length));
    let pusat = [...pilih].map((i) => [...titik[i]]);
    pusat.sort((a, b) => a[0] - b[0]);
    const langkah = [];
    let lama = null;
    for (let it = 0; it < 100; it++) {
      const label = titik.map((p) => {
        let m = 0;
        for (let c = 1; c < k; c++) if (jarak2(p, pusat[c]) < jarak2(p, pusat[m])) m = c;
        return m;
      });
      const inersia = jumlah(titik.map((p, i) => jarak2(p, pusat[label[i]])));
      langkah.push({ label, pusat: pusat.map(keAsal), inersia });
      if (lama && label.every((l, i) => l === lama[i])) break;
      lama = label;
      pusat = pusat.map((c, j) => {
        const isi = titik.filter((_, i) => label[i] === j);
        return isi.length ? [jumlah(isi.map((p) => p[0])) / isi.length, jumlah(isi.map((p) => p[1])) / isi.length] : c;
      });
    }
    return langkah;
  };

  const ringkasKlaster = (label, k) =>
    Array.from({ length: k }, (_, c) => {
      const isi = G.baris.filter((_, i) => label[i] === c);
      const rata = (f) => (isi.length ? jumlah(isi.map((b) => b[f])) / isi.length : 0);
      return { c, n: isi.length, perempuan: rata(0), umur: rata(1), pendapatan: rata(2), belanja: rata(3), isi };
    });

  /* Apriori untuk data kecil */
  const apriori = (transaksi, item, minSupport, minConfidence) => {
    const N = transaksi.filter((t) => t.size).length;
    const support = (set) => (N ? transaksi.filter((t) => set.every((i) => t.has(i))).length / N : 0);
    const himpunan = [];
    for (let m = 1; m < 1 << item.length; m++) {
      const set = item.filter((_, i) => m & (1 << i));
      const s = support(set);
      if (s > 0 && s >= minSupport - 1e-9) himpunan.push({ set, support: s, n: Math.round(s * N) });
    }
    himpunan.sort((a, b) => a.set.length - b.set.length || b.support - a.support);
    const aturan = [];
    for (const h of himpunan) {
      if (h.set.length < 2) continue;
      for (let m = 1; m < (1 << h.set.length) - 1; m++) {
        const kiri = h.set.filter((_, i) => m & (1 << i));
        const kanan = h.set.filter((_, i) => !(m & (1 << i)));
        const confidence = h.support / support(kiri);
        if (confidence >= minConfidence - 1e-9)
          aturan.push({ kiri, kanan, support: h.support, confidence, lift: confidence / support(kanan) });
      }
    }
    aturan.sort((a, b) => b.lift - a.lift || b.confidence - a.confidence);
    return { N, himpunan, aturan };
  };

  globalThis.MODEL = {
    acakBerbenih, nilaiPesan, kataKhas, matriksSpam, metrik, tebakPohon, tebakKnn, langkahKmeans, ringkasKlaster, apriori,
  };
})();
