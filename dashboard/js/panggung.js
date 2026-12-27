/* Kanvas grafik titik. Satu butir = satu baris data. Saat Ringkasan ditinggalkan,
   butir berangkat dari letak kristalnya di bumi.js menuju titik di grafik. */
(() => {
  const D = window.DATA;
  const M = window.MODEL;
  const kanvas = document.getElementById('tanah');
  const ctx = kanvas.getContext('2d');
  const info = document.getElementById('info');
  const tenang = matchMedia('(prefers-reduced-motion: reduce)');

  const HALAMAN = ['spam', 'loyalitas', 'segmen', 'asosiasi'];
  const RUANG = '#151a35'; // sama dengan --ruang di gaya.css
  const PERMATA = ['#ffc53d', '#2fa9f5', '#ff6a5c', '#2fc79a', '#c9b6ff'];
  const WARNA = ['#6374b8', '#ffc95c', '#6374b8', '#3fe0b5', ...PERMATA, '#ff93a8'];
  const W = { spamBatu: 0, spamBijih: 1, loyalBatu: 2, loyalBijih: 3, permata: 4, aso: 9 };
  // Bentuk: 1 belah ketupat, 2 bulat, 3 segitiga, 4 kotak, 5 segi enam
  const BENTUK_KLASTER = [1, 2, 3, 4, 5];

  const nSpam = D.spam.total;
  const nLoyal = D.loyalitas.baris.length;
  const nSegmen = D.segmen.baris.length;
  const nAso = 5;
  const AWAL = [0, nSpam, nSpam + nLoyal, nSpam + nLoyal + nSegmen];
  const N = AWAL[3] + nAso;

  const acak = M.acakBerbenih(7);
  const butir = Array.from({ length: N }, () => ({
    x: 0, y: 0, r: 0, sx: 0, sy: 0, sr: 0, tx: 0, ty: 0, tr: 0,
    w: 0, tw: 0, b: 0, tb: 0, kosong: false, tkosong: false,
    tunda: acak(), a: acak(), c: acak(),
  }));
  butir.forEach((g, i) => {
    const lapis = AWAL.findLastIndex((n) => i >= n);
    const id = i - AWAL[lapis];
    const bijih = lapis === 0 ? D.spam.label[id] === '1' : D.loyalitas.dt[id] === '1';
    if (lapis < 2) g.tw = lapis * 2 + (bijih ? 1 : 0);
    else g.tw = lapis === 2 ? W.permata + D.segmen.hasil[4].label[id] : W.aso;
    g.tb = lapis < 2 && !bijih ? 2 : lapis === 2 ? BENTUK_KLASTER[g.tw - W.permata] : 1;
  });

  const keadaan = {
    hal: 'ringkasan', ambang: 0, mode: 'dt', pelanggan: [35, 85, 9], tetangga: [],
    label: D.segmen.hasil[4].label, k: 5, pusat: [],
  };

  let lebar = 0;
  let tinggi = 0;
  let mulai = 0;
  let durasi = 0;
  let bergerak = false;
  let sorot = -1;
  let area = { x: 0, y: 0, w: 0, h: 0 };
  let skala = null;

  const aktif = () => document.querySelector(`.hal[data-hal="${keadaan.hal}"]`);
  const halus = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const batasi = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- Tata letak butir ---------- */

  const sembunyikanSemua = () => {
    for (const g of butir) g.tr = 0;
  };

  const kotakPlot = () => {
    const el = aktif().querySelector('.plot');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const m = kanvas.getBoundingClientRect();
    area = { x: r.left - m.left, y: r.top - m.top, w: r.width, h: r.height };
  };

  const tataSpam = () => {
    const kiri = area.x;
    const w = area.w;
    const dasar = area.y + area.h - 46;
    const h = area.h - 60;
    const kolomDari = (skor, n) => batasi(Math.floor(((batasi(skor, -60, 60) + 60) / 120) * n), 0, n - 1);
    let p = 9;
    let n;
    for (; p > 2; p -= 0.2) {
      n = Math.floor(w / p);
      const isi = new Array(n).fill(0);
      let maks = 0;
      for (const s of D.spam.skor) maks = Math.max(maks, ++isi[kolomDari(s, n)]);
      if (maks * p <= h) break;
    }
    skala = { x: (s) => kiri + ((s + 60) / 120) * w, dasar, atas: area.y };
    const isi = new Array(n).fill(0);
    const urut = D.spam.uji.map((id, j) => ({ id, s: D.spam.skor[j], spam: D.spam.label[id] === '1' }));
    urut.sort((a, b) => b.spam - a.spam || a.s - b.s);
    for (const { id, s, spam } of urut) {
      const k = kolomDari(s, n);
      const g = butir[id];
      g.tx = kiri + ((k + 0.5) * w) / n;
      g.ty = dasar - (isi[k]++ + 0.5) * p;
      g.tr = p * 0.44;
      g.tw = spam ? W.spamBijih : W.spamBatu;
      g.tb = spam ? 1 : 2;
      g.tkosong = false;
    }
  };

  const tataLoyal = () => {
    const kiri = area.x + 34;
    const w = area.w - 44;
    const atas = area.y + 14;
    const h = area.h - 66;
    skala = {
      x: (v) => kiri + ((v - 28) / 94) * w,
      y: (v) => atas + h - ((v - 0.5) / 14) * h,
      kiri, kanan: kiri + w, atas, dasar: atas + h,
    };
    const L = D.loyalitas;
    const r = batasi(Math.min(w / 100, h / 60), 1.9, 4.2);
    const tumpuk = new Map();
    L.baris.forEach((b, i) => {
      const kunci = b[1] * 100 + b[2];
      const ke = tumpuk.get(kunci) || 0;
      tumpuk.set(kunci, ke + 1);
      const g = butir[AWAL[1] + i];
      const geser = (ke % 2 ? -1 : 1) * Math.ceil(ke / 2);
      g.tx = skala.x(b[1]);
      g.ty = skala.y(b[2]) + batasi(geser * r * 1.7, -h / 30, h / 30);
      const ore = keadaan.mode === 'beda' ? L.dt[i] !== L.knn[i] : L[keadaan.mode][i] === '1';
      g.tr = ore ? r * 1.2 : keadaan.mode === 'beda' ? r * 0.7 : r;
      g.tw = ore ? W.loyalBijih : W.loyalBatu;
      g.tb = ore ? 1 : 2;
      g.tkosong = false;
    });
  };

  const tataSegmen = () => {
    const kiri = area.x + 40;
    const w = area.w - 56;
    const atas = area.y + 12;
    const h = area.h - 64;
    skala = {
      x: (v) => kiri + ((v - 10) / 130) * w,
      y: (v) => atas + h - (v / 100) * h,
      kiri, kanan: kiri + w, atas, dasar: atas + h,
    };
    const r = lebar < 760 ? 4.2 : 6;
    D.segmen.baris.forEach((b, i) => {
      const g = butir[AWAL[2] + i];
      const c = keadaan.label[i];
      g.tx = skala.x(b[2]);
      g.ty = skala.y(b[3]);
      g.tr = r;
      g.tw = W.permata + (c % 5);
      g.tb = BENTUK_KLASTER[c % 5];
      g.tkosong = c >= 5;
    });
  };

  const tataAso = () => {
    const m = kanvas.getBoundingClientRect();
    document.querySelectorAll('.struk > div').forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const g = butir[AWAL[3] + i];
      g.tx = r.left - m.left + r.width / 2;
      g.ty = r.top - m.top - 2;
      g.tr = 11;
      g.tw = W.aso;
      g.tb = 1;
      g.tkosong = false;
    });
  };

  /* ---------- Gambar ---------- */

  const SUDUT = { 3: 3, 4: 4, 5: 6 };
  const jejak = (g) => {
    const { x, y, r } = g;
    if (g.b === 2) {
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, 6.2832);
      return;
    }
    if (g.b === 1) {
      const t = r * 1.22;
      ctx.moveTo(x, y - t);
      ctx.lineTo(x + t * 0.86, y);
      ctx.lineTo(x, y + t);
      ctx.lineTo(x - t * 0.86, y);
      ctx.closePath();
      return;
    }
    const n = SUDUT[g.b];
    const awal = g.b === 4 ? Math.PI / 4 : -Math.PI / 2;
    for (let i = 0; i < n; i++) {
      const s = awal + (i * 6.2832) / n;
      ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(s) * r * 1.18, y + Math.sin(s) * r * 1.18);
    }
    ctx.closePath();
  };

  const tulis = (teks, x, y, opsi = {}) => {
    ctx.font = `${opsi.tebal ? 620 : 400} ${opsi.ukuran || 13}px Geologica, sans-serif`;
    ctx.textAlign = opsi.rata || 'center';
    ctx.textBaseline = opsi.dasar || 'alphabetic';
    if (opsi.alas) {
      const w = ctx.measureText(teks).width + 10;
      const x0 = ctx.textAlign === 'center' ? x - w / 2 : ctx.textAlign === 'right' ? x - w + 5 : x - 5;
      ctx.fillStyle = opsi.alas;
      ctx.fillRect(x0, y - 14, w, 19);
    }
    ctx.fillStyle = opsi.warna || '#a9b0cf';
    ctx.fillText(teks, x, y);
  };
  const ruas = (x1, y1, x2, y2, warna, tebal = 1, putus = []) => {
    ctx.strokeStyle = warna;
    ctx.lineWidth = tebal;
    ctx.setLineDash(putus);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const KISI = '#2b335c';

  const sumbu = (xTicks, yTicks, judulX, judulY) => {
    for (const v of yTicks) {
      ruas(skala.kiri, skala.y(v), skala.kanan, skala.y(v), KISI);
      tulis(v, skala.kiri - 10, skala.y(v), { rata: 'right', dasar: 'middle' });
    }
    for (const v of xTicks) tulis(v, skala.x(v), skala.dasar + 20);
    tulis(judulX, skala.kanan, skala.dasar + 42, { rata: 'right' });
    tulis(judulY, skala.kiri - 28, skala.atas - 14, { rata: 'left' });
  };

  const latar = {
    spam() {
      const { x, dasar, atas } = skala;
      const t = x(keadaan.ambang);
      ctx.fillStyle = 'rgba(142,166,255,.09)';
      ctx.fillRect(t, atas, area.x + area.w - t, dasar - atas);
      ruas(area.x, dasar + 1, area.x + area.w, dasar + 1, '#3b4370');
      for (const v of lebar < 760 ? [-60, -30, 0, 30, 60] : [-60, -40, -20, 0, 20, 40, 60]) {
        const teks = v === -60 ? '≤ −60' : v === 60 ? '≥ 60' : String(v).replace('-', '−');
        tulis(teks, x(v), dasar + 20, { rata: v === -60 ? 'left' : v === 60 ? 'right' : 'center' });
      }
      tulis('Skor (0 berarti peluang spam 50%)', area.x + area.w, dasar + 41, { rata: 'right' });
    },
    loyalitas() {
      if (keadaan.mode === 'dt') {
        ctx.fillStyle = 'rgba(142,166,255,.09)';
        ctx.fillRect(skala.x(50.5), skala.atas, skala.kanan - skala.x(50.5), skala.y(7.5) - skala.atas);
      }
      sumbu([30, 50, 70, 90, 110], [2, 4, 6, 8, 10, 12, 14], 'Pendapatan (juta)', 'Jumlah pembelian');
    },
    segmen() {
      sumbu(lebar < 760 ? [20, 60, 100, 140] : [20, 40, 60, 80, 100, 120, 140], [0, 20, 40, 60, 80, 100], 'Pendapatan setahun (ribu dolar)', 'Skor belanja');
    },
  };

  const depan = {
    spam() {
      const t = skala.x(keadaan.ambang);
      ruas(t, skala.atas, t, skala.dasar, '#fff', 1.5, [6, 4]);
      const diKiri = t > area.x + area.w - 110;
      tulis('Ditahan', t + (diKiri ? -10 : 10), skala.atas + 15, { rata: diKiri ? 'right' : 'left', tebal: true, warna: '#fff' });
    },
    loyalitas() {
      const [, p, n] = keadaan.pelanggan;
      const x = skala.x(p);
      const y = skala.y(n);
      if (keadaan.mode === 'dt') {
        ruas(skala.x(50.5), skala.atas, skala.x(50.5), skala.y(7.5), '#fff', 1.5, [6, 4]);
        ruas(skala.x(50.5), skala.y(7.5), skala.kanan, skala.y(7.5), '#fff', 1.5, [6, 4]);
      }
      if (keadaan.mode === 'knn') {
        for (const t of keadaan.tetangga) {
          const g = butir[AWAL[1] + t.id];
          ruas(x, y, g.x, g.y, 'rgba(255,255,255,.75)', 1.2);
        }
      }
      ctx.beginPath();
      ctx.arc(x, y, 10, 0, 6.2832);
      ctx.fillStyle = RUANG;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 6.2832);
      ctx.fillStyle = '#fff';
      ctx.fill();
      const kiri = x > skala.kanan - 130;
      tulis('Pelanggan baru', x + (kiri ? -18 : 18), y + 5, { rata: kiri ? 'right' : 'left', tebal: true, warna: '#fff', alas: 'rgba(21,26,53,.88)' });
    },
    segmen() {
      keadaan.pusat.forEach(([p, s], i) => {
        const x = skala.x(p);
        const y = skala.y(s);
        for (const [warna, tebal] of [[RUANG, 8], ['#fff', 3.4]]) {
          ruas(x - 7, y - 7, x + 7, y + 7, warna, tebal);
          ruas(x + 7, y - 7, x - 7, y + 7, warna, tebal);
        }
        tulis(String.fromCharCode(65 + i), x + 18, y + 5, { tebal: true, ukuran: 15, warna: '#fff', alas: 'rgba(21,26,53,.88)', rata: 'left' });
      });
    },
  };

  const gambarButir = (cincin) => {
    const kelompok = new Map();
    for (let i = 0; i < N; i++) {
      const g = butir[i];
      if (g.r < 0.25) continue;
      const kunci = g.w * 2 + (g.kosong ? 1 : 0);
      if (!kelompok.has(kunci)) kelompok.set(kunci, []);
      kelompok.get(kunci).push(g);
    }
    for (const [kunci, isi] of [...kelompok].sort((a, b) => a[0] - b[0])) {
      const warna = WARNA[kunci >> 1];
      ctx.beginPath();
      for (const g of isi) jejak(g);
      if (cincin) {
        ctx.strokeStyle = cincin;
        ctx.lineWidth = kunci & 1 ? 5 : 3;
        ctx.stroke();
      }
      if (kunci & 1) {
        ctx.strokeStyle = warna;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = warna;
        ctx.fill();
        // Sisi kiri belah ketupat dibuat lebih terang seperti faset permata.
        ctx.beginPath();
        for (const g of isi) {
          if (g.b !== 1 || g.r < 2) continue;
          const t = g.r * 1.22;
          ctx.moveTo(g.x, g.y - t);
          ctx.lineTo(g.x, g.y + t);
          ctx.lineTo(g.x - t * 0.86, g.y);
          ctx.closePath();
        }
        ctx.fillStyle = 'rgba(255,255,255,.34)';
        ctx.fill();
      }
    }
  };

  const gambar = (muncul) => {
    const hal = keadaan.hal;
    ctx.clearRect(0, 0, lebar, tinggi);
    if (latar[hal]) {
      ctx.globalAlpha = muncul;
      latar[hal]();
      ctx.globalAlpha = 1;
    }
    gambarButir(hal === 'segmen' && muncul === 1 ? RUANG : null);
    if (depan[hal]) {
      ctx.globalAlpha = muncul;
      depan[hal]();
      ctx.globalAlpha = 1;
    }
    if (sorot >= 0) {
      const g = butir[sorot];
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r + 5, 0, 6.2832);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
    }
  };

  /* ---------- Gerak ---------- */

  let pindahHalaman = false;
  const langkah = (t) => {
    const total = durasi * (pindahHalaman ? 1.45 : 1);
    const lalu = t - mulai;
    for (const g of butir) {
      const p = batasi((lalu - (pindahHalaman ? g.tunda * durasi * 0.45 : 0)) / durasi, 0, 1);
      const q = halus(p);
      g.x = g.sx + (g.tx - g.sx) * q;
      g.y = g.sy + (g.ty - g.sy) * q;
      g.r = g.sr + (g.tr - g.sr) * q;
      if (p >= 0.5) {
        g.w = g.tw;
        g.b = g.tb;
        g.kosong = g.tkosong;
      }
    }
    const selesai = lalu >= total;
    gambar(pindahHalaman ? batasi((lalu / total - 0.6) / 0.4, 0, 1) : 1);
    if (selesai) {
      bergerak = false;
      pindahHalaman = false;
    } else requestAnimationFrame(langkah);
  };

  const tuju = (lama, pindah = false) => {
    sorot = -1;
    info.hidden = true;
    for (const g of butir) {
      g.sx = g.x;
      g.sy = g.y;
      g.sr = g.r;
    }
    pindahHalaman = pindah || (pindahHalaman && bergerak);
    durasi = tenang.matches ? 0.001 : lama;
    mulai = performance.now();
    if (tenang.matches || lama === 0) {
      durasi = 0.001;
      mulai -= 10;
      bergerak = false;
      langkah(performance.now());
      return;
    }
    if (!bergerak) {
      bergerak = true;
      requestAnimationFrame(langkah);
    }
  };

  const ukur = () => {
    const atas = aktif().querySelector('.atas');
    lebar = atas.offsetWidth;
    tinggi = atas.offsetHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (kanvas.width !== Math.round(lebar * dpr) || kanvas.height !== Math.round(tinggi * dpr)) {
      kanvas.width = Math.round(lebar * dpr);
      kanvas.height = Math.round(tinggi * dpr);
      kanvas.style.width = `${lebar}px`;
      kanvas.style.height = `${tinggi}px`;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const tata = () => {
    ukur();
    const i = HALAMAN.indexOf(keadaan.hal);
    sembunyikanSemua();
    if (i < 0) return;
    kotakPlot();
    [tataSpam, tataLoyal, tataSegmen, tataAso][i]();
  };

  const buka = (hal, langsung, asal) => {
    keadaan.hal = hal;
    kanvas.hidden = hal === 'ringkasan';
    if (kanvas.hidden) {
      for (const g of butir) g.r = 0;
      return;
    }
    tata();
    const m = kanvas.getBoundingClientRect();
    butir.forEach((g, i) => {
      if (asal) {
        g.x = asal[i].x - m.left;
        g.y = asal[i].y - m.top;
        g.r = asal[i].r;
        g.w = g.tw;
        g.b = g.tb;
      } else if (g.r < 0.25) {
        g.x = g.a * lebar;
        g.y = g.c * tinggi;
      }
      // Butir dari topik lain meredup di tempatnya.
      if (!g.tr) {
        g.tx = g.x;
        g.ty = g.y + 30;
      }
    });
    tuju(langsung ? 0 : 900, true);
  };
  const segarkan = (lama = 450) => {
    if (keadaan.hal === 'ringkasan') return;
    tata();
    tuju(lama);
  };
  // Hanya menggambar ulang garis bantu, misalnya saat ambang digeser.
  const lukis = () => {
    if (!bergerak) gambar(1);
  };

  /* ---------- Sorot ---------- */

  const isiInfo = {
    spam(i) {
      const j = D.spam.uji.indexOf(i);
      const s = D.spam.skor[j];
      return [
        D.spam.label[i] === '1' ? 'Spam' : 'Pesan biasa',
        `Skor ${s.toFixed(1).replace('.', ',').replace('-', '−')}, ${s > keadaan.ambang ? 'ditahan' : 'diloloskan'}`,
      ];
    },
    loyalitas(i) {
      const [u, p, n] = D.loyalitas.baris[i];
      const nama = (v) => (v === '1' ? 'Loyal' : 'Tidak Loyal');
      return [`${u} tahun, ${p} juta, ${n} pembelian`, `Decision Tree: ${nama(D.loyalitas.dt[i])}`, `KNN: ${nama(D.loyalitas.knn[i])}`];
    },
    segmen(i) {
      const [w, u, p, s] = D.segmen.baris[i];
      return [`Kelompok ${String.fromCharCode(65 + keadaan.label[i])}`, `Pendapatan ${p} ribu dolar, skor belanja ${s}`, `${w ? 'Perempuan' : 'Laki-laki'}, ${u} tahun`];
    },
  };

  const cari = (e) => {
    const hal = keadaan.hal;
    if (!isiInfo[hal] || bergerak) return;
    const m = kanvas.getBoundingClientRect();
    const x = e.clientX - m.left;
    const y = e.clientY - m.top;
    const i = HALAMAN.indexOf(hal);
    let dekat = 24 * 24;
    let kena = -1;
    for (let j = AWAL[i]; j < AWAL[i + 1]; j++) {
      const g = butir[j];
      if (g.r < 0.25) continue;
      const d = (g.x - x) ** 2 + (g.y - y) ** 2;
      if (d < dekat) {
        dekat = d;
        kena = j;
      }
    }
    if (kena === sorot) return;
    sorot = kena;
    lukis();
    if (kena < 0) {
      info.hidden = true;
      return;
    }
    const [judul, ...baris] = isiInfo[hal](kena - AWAL[i]);
    info.replaceChildren();
    const b = document.createElement('b');
    b.textContent = judul;
    info.append(b, ...baris.flatMap((t, n) => (n ? [document.createElement('br'), t] : [t])));
    info.hidden = false;
    const g = butir[kena];
    const w = info.offsetWidth;
    info.style.left = `${batasi(g.x - w / 2, 8, lebar - w - 8)}px`;
    const diAtas = g.y - info.offsetHeight - 16;
    info.style.top = `${diAtas < 0 ? g.y + 18 : diAtas}px`;
  };
  const lepas = () => {
    if (sorot < 0) return;
    sorot = -1;
    info.hidden = true;
    lukis();
  };
  for (const el of document.querySelectorAll('.plot')) {
    el.addEventListener('pointermove', cari);
    el.addEventListener('pointerdown', cari);
    el.addEventListener('pointerleave', lepas);
  }

  let jeda;
  new ResizeObserver(() => {
    const atas = aktif().querySelector('.atas');
    if (atas.offsetWidth === lebar && atas.offsetHeight === tinggi) return;
    clearTimeout(jeda);
    jeda = setTimeout(() => segarkan(0), bergerak ? 60 : 0);
  }).observe(document.querySelector('main'));
  document.fonts?.ready.then(() => segarkan(0));

  window.PANGGUNG = { keadaan, buka, segarkan, lukis, PERMATA, HALAMAN };
})();
