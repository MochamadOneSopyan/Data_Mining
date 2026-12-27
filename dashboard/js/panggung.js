/* Kanvas grafik titik. Satu butir = satu baris data. Saat Ringkasan ditinggalkan,
   butir berangkat dari letak kristalnya di bumi.js menuju titik di grafik.
   Loyalitas dan Segmen juga punya tampilan 3D, dihitung di sini tanpa WebGL. */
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
    x0: 0, y0: 0, z: 0, d3: [0, 0, 0], r3: 0, w: 0, tw: 0, b: 0, tb: 0, kosong: false, tkosong: false,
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
    label: D.segmen.hasil[4].label, k: 5, pusat: [], tiga: true, pesan: null,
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

  window.addEventListener('scroll', () => berayun() && jalan(), { passive: true });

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
      g.r3 = g.tr * 0.95;
      g.d3 = [b[1], b[2] + (g.c - 0.5) * 0.55, b[0] + (g.a - 0.5) * 0.7];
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
      g.r3 = r;
      g.d3 = [b[2], b[3], b[1]];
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

  /* ---------- Ruang 3D ---------- */

  // Sumbu x, y (tegak), dan z (umur) untuk tiap halaman yang punya tampilan 3D.
  const RUANG3 = {
    loyalitas: {
      x: { batas: [28, 122], garis: [30, 50, 70, 90, 110], nama: 'Pendapatan (juta)' },
      y: { batas: [0.5, 14.5], garis: [2, 5, 8, 11, 14], nama: 'Jumlah pembelian' },
      z: { batas: [18, 62], garis: [20, 30, 40, 50, 60], nama: 'Umur' },
    },
    segmen: {
      x: { batas: [10, 140], garis: [20, 60, 100, 140], nama: 'Pendapatan (ribu dolar)' },
      y: { batas: [0, 100], garis: [0, 25, 50, 75, 100], nama: 'Skor belanja' },
      z: { batas: [15, 73], garis: [20, 30, 40, 50, 60, 70], nama: 'Umur' },
    },
  };
  const DUDUK = { yaw: 0.5, pitch: 0.26 };
  const mata = { yaw: DUDUK.yaw, pitch: DUDUK.pitch, waktu: 0, lalu: 0, tarik: null };
  const kubus = { cx: 0, cy: 0, a: 1, b: 1, c: 1, jauh: 1, cy1: 1, sy1: 0, cp: 1, sp: 0 };
  const tiga = () => keadaan.tiga && Boolean(RUANG3[keadaan.hal]);

  const siapkanKubus = () => {
    const { w, h } = area;
    kubus.a = Math.min(w * 0.335, h * 0.72);
    kubus.b = h * (lebar < 760 ? 0.33 : 0.29);
    kubus.c = kubus.a * 0.74;
    kubus.cx = area.x + w / 2 + 8;
    kubus.cy = area.y + h * 0.465;
    kubus.jauh = kubus.a * 6;
    const yaw = mata.yaw + (tenang.matches ? 0 : Math.sin(mata.waktu / 4200) * 0.26);
    kubus.cy1 = Math.cos(yaw);
    kubus.sy1 = Math.sin(yaw);
    kubus.cp = Math.cos(mata.pitch);
    kubus.sp = Math.sin(mata.pitch);
    // Saat dimiringkan, kubus dikecilkan supaya tetap muat di bidangnya.
    const separuh = kubus.b * kubus.cp + (kubus.a * Math.abs(kubus.sy1) + kubus.c * Math.abs(kubus.cy1)) * kubus.sp;
    const muat = Math.min(1, (h * 0.46) / separuh);
    for (const k of ['a', 'b', 'c', 'jauh']) kubus[k] *= muat;
  };
  // Dari satuan kubus (-1 sampai 1) ke layar. Hasil z positif berarti lebih jauh.
  const layar = (u, v, n) => {
    const X = u * kubus.a;
    const Y = v * kubus.b;
    const Z = n * kubus.c;
    const x1 = X * kubus.cy1 - Z * kubus.sy1;
    const z1 = X * kubus.sy1 + Z * kubus.cy1;
    const y2 = Y * kubus.cp + z1 * kubus.sp;
    const z2 = z1 * kubus.cp - Y * kubus.sp;
    const f = kubus.jauh / (kubus.jauh + z2);
    return { x: kubus.cx + x1 * f, y: kubus.cy - y2 * f, z: z2 / kubus.a, f };
  };
  const satuan = (s, v) => ((v - s.batas[0]) / (s.batas[1] - s.batas[0])) * 2 - 1;
  const titik3 = (x, y, z) => {
    const s = RUANG3[keadaan.hal];
    return layar(satuan(s.x, x), satuan(s.y, y), satuan(s.z, z));
  };
  const tataTiga = () => {
    siapkanKubus();
    const i = HALAMAN.indexOf(keadaan.hal);
    for (let j = AWAL[i]; j < AWAL[i + 1]; j++) {
      const g = butir[j];
      const p = titik3(...g.d3);
      g.tx = p.x;
      g.ty = p.y;
      g.tr = g.r3 * p.f ** 2;
      g.z = p.z;
    }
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

  const jalur = (titik, warna, tebal, putus = [], isi = null) => {
    ctx.beginPath();
    titik.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y));
    if (isi) {
      ctx.closePath();
      ctx.fillStyle = isi;
      ctx.fill();
    }
    if (!warna) return;
    ctx.strokeStyle = warna;
    ctx.lineWidth = tebal;
    ctx.setLineDash(putus);
    ctx.stroke();
    ctx.setLineDash([]);
  };

  // Lantai, dua dinding belakang, dan angka sumbu di sisi yang menghadap pembaca.
  const latarTiga = () => {
    const s = RUANG3[keadaan.hal];
    const belakangX = layar(1, 0, 0).z > layar(-1, 0, 0).z ? 1 : -1;
    const belakangZ = layar(0, 0, 1).z > layar(0, 0, -1).z ? 1 : -1;
    const bidang = (sudut, isi) => jalur([...sudut, sudut[0]].map((t) => layar(...t)), KISI, 1, [], isi);
    bidang([[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], 'rgba(142,166,255,.07)');
    bidang([[belakangX, -1, -1], [belakangX, 1, -1], [belakangX, 1, 1], [belakangX, -1, 1]], 'rgba(142,166,255,.035)');
    bidang([[-1, -1, belakangZ], [-1, 1, belakangZ], [1, 1, belakangZ], [1, -1, belakangZ]], 'rgba(142,166,255,.035)');
    for (const v of s.x.garis) {
      const u = satuan(s.x, v);
      jalur([layar(u, -1, -belakangZ), layar(u, -1, belakangZ), layar(u, 1, belakangZ)], KISI, 1);
      const p = layar(u, -1.0, -belakangZ * 1.16);
      tulis(v, p.x, p.y, { dasar: 'middle' });
    }
    const sempit = lebar < 760;
    for (const v of s.z.garis.filter((_, i) => !sempit || i % 2 === 0)) {
      const n = satuan(s.z, v);
      jalur([layar(-belakangX, -1, n), layar(belakangX, -1, n), layar(belakangX, 1, n)], KISI, 1);
      const p = layar(-belakangX * 1.12, -1.0, n);
      tulis(v, p.x, p.y, { dasar: 'middle' });
    }
    for (const v of s.y.garis) {
      const t = satuan(s.y, v);
      jalur([layar(-belakangX, t, belakangZ), layar(belakangX, t, belakangZ), layar(belakangX, t, -belakangZ)], KISI, 1);
      const [p, rata] = belakangX > 0 ? [layar(-1, t, belakangZ), 'right'] : [layar(1, t, belakangZ), 'left'];
      tulis(v, p.x + (rata === 'right' ? -10 : 10), p.y, { rata, dasar: 'middle' });
    }
    const nx = layar(0, -1, -belakangZ * 1.42);
    const nz = layar(-belakangX * 1.36, -1, 0);
    // Judul sumbu ditahan di dalam bidang supaya tidak terpotong di layar sempit.
    const judul = (teks, x, y) => {
      ctx.font = '400 13px Geologica, sans-serif';
      const p = ctx.measureText(teks).width / 2;
      tulis(teks, batasi(x, area.x + p, area.x + area.w - p), Math.min(y, area.y + area.h - 4), { warna: '#d5d9f0', dasar: 'middle' });
    };
    judul(s.x.nama, nx.x, nx.y + (sempit ? 26 : 16));
    judul(s.z.nama, nz.x, nz.y + (sempit ? 26 : 16));
    const ny = layar(belakangX > 0 ? -1 : 1, 1, belakangZ);
    judul(s.y.nama, ny.x, ny.y - 18);
    if (keadaan.hal === 'loyalitas' && keadaan.mode === 'dt') {
      const [x0, x1, y0, y1] = [50.5, 122, 7.5, 14.5];
      const kaca = 'rgba(63,224,181,.09)';
      for (const [q, isi] of [
        [[[x0, y0, 18], [x0, y1, 18], [x0, y1, 62], [x0, y0, 62]], kaca],
        [[[x0, y0, 18], [x1, y0, 18], [x1, y0, 62], [x0, y0, 62]], kaca],
      ]) jalur(q.map((t) => titik3(...t)), null, 0, [], isi);
    }
  };

  const lencana = (p, teks) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10, 0, 6.2832);
    ctx.fillStyle = RUANG;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fff';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, 6.2832);
    ctx.fillStyle = '#fff';
    ctx.fill();
    const kiri = p.x > area.x + area.w - 150;
    tulis(teks, p.x + (kiri ? -18 : 18), p.y + 5, { rata: kiri ? 'right' : 'left', tebal: true, warna: '#fff', alas: 'rgba(21,26,53,.88)' });
  };

  const depanTiga = {
    loyalitas() {
      const [u, p, n] = keadaan.pelanggan;
      const aku = titik3(p, n, u);
      if (keadaan.mode === 'dt') {
        const [x0, x1, y0, y1] = [50.5, 122, 7.5, 14.5];
        const g = (...q) => jalur(q.map((t) => titik3(...t)), '#fff', 1.5, [6, 4]);
        g([x0, y0, 18], [x0, y0, 62], [x1, y0, 62], [x1, y0, 18], [x0, y0, 18], [x0, y1, 18], [x0, y1, 62], [x0, y0, 62]);
      }
      if (keadaan.mode === 'knn') {
        for (const t of keadaan.tetangga) {
          const g = butir[AWAL[1] + t.id];
          ruas(aku.x, aku.y, g.x, g.y, 'rgba(255,255,255,.8)', 1.4);
        }
      }
      // Garis tegak ke lantai membantu membaca letak pelanggan.
      const lantai = titik3(p, 0.5, u);
      ruas(aku.x, aku.y, lantai.x, lantai.y, 'rgba(255,255,255,.55)', 1.2, [2, 4]);
      lencana(aku, 'Pelanggan baru');
    },
    // Umur tidak dipakai K-Means, jadi pusatnya berupa garis di sepanjang sumbu umur.
    segmen() {
      const [z0, z1] = RUANG3.segmen.z.batas;
      keadaan.pusat.forEach(([p, s], i) => {
        const ujung = [titik3(p, s, z0), titik3(p, s, z1)].sort((a, b) => a.z - b.z);
        ruas(ujung[0].x, ujung[0].y, ujung[1].x, ujung[1].y, RUANG, 5);
        ruas(ujung[0].x, ujung[0].y, ujung[1].x, ujung[1].y, 'rgba(255,255,255,.8)', 2);
        tulis(String.fromCharCode(65 + i), ujung[0].x, ujung[0].y + 5, { tebal: true, ukuran: 15, warna: '#fff', alas: 'rgba(21,26,53,.92)' });
      });
    },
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
      if (keadaan.pesan === null) return;
      const x = batasi(skala.x(keadaan.pesan), area.x + 8, area.x + area.w - 8);
      const y = skala.atas + 52;
      ruas(x, y, x, skala.dasar, 'rgba(255,255,255,.5)', 1.2, [2, 4]);
      ctx.drawImage(cahaya(WARNA[W.spamBijih]), x - 26, y - 26, 52, 52);
      ctx.beginPath();
      jejak({ x, y, r: 9, b: 1 });
      ctx.fillStyle = '#fff';
      ctx.fill();
      const balik = x > area.x + area.w - 160;
      tulis('Pesan yang diuji', x + (balik ? -16 : 16), y + 5, { rata: balik ? 'right' : 'left', tebal: true, warna: '#fff', alas: 'rgba(28,34,68,.88)' });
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

  // Sinar lembut di belakang permata, digambar sekali untuk tiap warna.
  const sinar = new Map();
  const cahaya = (warna) => {
    if (!sinar.has(warna)) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const k = c.getContext('2d');
      const g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, `${warna}a0`);
      g.addColorStop(0.35, `${warna}38`);
      g.addColorStop(1, `${warna}00`);
      k.fillStyle = g;
      k.fillRect(0, 0, 64, 64);
      sinar.set(warna, c);
    }
    return sinar.get(warna);
  };
  const gambarSinar = () => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.5;
    for (const g of butir) {
      if (g.r < 1.4 || g.w === W.spamBatu || g.w === W.loyalBatu) continue;
      const r = g.r * 3.4;
      ctx.drawImage(cahaya(WARNA[g.w]), g.x - r, g.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  // Ekor cahaya saat butir terbang ke halaman lain.
  const gambarEkor = () => {
    const kelompok = new Map();
    for (const g of butir) {
      if (g.r < 0.4 || Math.abs(g.x - g.x0) + Math.abs(g.y - g.y0) < 4) continue;
      if (!kelompok.has(g.w)) kelompok.set(g.w, []);
      kelompok.get(g.w).push(g);
    }
    ctx.lineCap = 'round';
    for (const [w, isi] of kelompok) {
      for (const [panjang, alfa] of [[3.2, 0.16], [1.5, 0.3]]) {
        ctx.beginPath();
        for (const g of isi) {
          ctx.moveTo(g.x, g.y);
          ctx.lineTo(g.x - (g.x - g.x0) * panjang, g.y - (g.y - g.y0) * panjang);
        }
        ctx.globalAlpha = alfa;
        ctx.strokeStyle = WARNA[w];
        ctx.lineWidth = w === W.spamBatu || w === W.loyalBatu ? 1.4 : 2.6;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
  };

  const LAPIS_JAUH = 5;
  const gambarButir = (cincin) => {
    const dalam = tiga();
    const kelompok = new Map();
    for (let i = 0; i < N; i++) {
      const g = butir[i];
      if (g.r < 0.25) continue;
      // Di ruang 3D, butir yang jauh digambar lebih dulu dan lebih redup.
      const dekat = dalam ? batasi(Math.floor((0.5 - g.z * 0.42) * LAPIS_JAUH), 0, LAPIS_JAUH - 1) : 0;
      const kunci = dekat * 100 + g.w * 2 + (g.kosong ? 1 : 0);
      if (!kelompok.has(kunci)) kelompok.set(kunci, []);
      kelompok.get(kunci).push(g);
    }
    for (const [kunci, isi] of [...kelompok].sort((a, b) => a[0] - b[0])) {
      const warna = WARNA[(kunci % 100) >> 1];
      ctx.globalAlpha = dalam ? 0.42 + (0.58 * Math.floor(kunci / 100)) / (LAPIS_JAUH - 1) : 1;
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
    ctx.globalAlpha = 1;
  };

  const gambar = (muncul) => {
    const hal = keadaan.hal;
    ctx.clearRect(0, 0, lebar, tinggi);
    const dalam = tiga();
    const [bawah, atas] = dalam ? [latarTiga, depanTiga[hal]] : [latar[hal], depan[hal]];
    if (bawah) {
      ctx.globalAlpha = muncul;
      bawah();
      ctx.globalAlpha = 1;
    }
    if (pindahHalaman) gambarEkor();
    gambarSinar();
    gambarButir(hal === 'segmen' && muncul === 1 ? RUANG : null);
    if (atas) {
      ctx.globalAlpha = muncul;
      atas();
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
  let bingkai = 0;
  const jalan = () => {
    bingkai ||= requestAnimationFrame(langkah);
  };
  // Ruang 3D terus berayun pelan selama grafiknya terlihat dan tidak sedang dibaca.
  const berayun = () => tiga() && !tenang.matches && window.scrollY < area.y + area.h;

  const langkah = (t) => {
    bingkai = 0;
    if (tiga()) {
      const lewat = Math.min(50, t - mata.lalu);
      mata.lalu = t;
      if (sorot < 0 && !mata.tarik) mata.waktu += lewat;
      tataTiga();
    }
    const total = durasi * (pindahHalaman ? 1.45 : 1);
    const lalu = t - mulai;
    for (const g of butir) {
      const p = batasi((lalu - (pindahHalaman ? g.tunda * durasi * 0.45 : 0)) / durasi, 0, 1);
      const q = halus(p);
      g.x0 = g.x;
      g.y0 = g.y;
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
    }
    if (bergerak || berayun()) jalan();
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
    bergerak = true;
    jalan();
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
    if (tiga()) tataTiga();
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
    if (!bergerak && !bingkai) gambar(1);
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
    if (!isiInfo[hal] || bergerak || mata.tarik?.jauh > 6) return;
    const m = kanvas.getBoundingClientRect();
    const x = e.clientX - m.left;
    const y = e.clientY - m.top;
    const i = HALAMAN.indexOf(hal);
    let dekat = 24 * 24;
    let kena = -1;
    for (let j = AWAL[i]; j < AWAL[i + 1]; j++) {
      const g = butir[j];
      if (g.r < 0.25) continue;
      // Di ruang 3D, butir yang lebih dekat ke pembaca didahulukan.
      const d = (g.x - x) ** 2 + (g.y - y) ** 2 + (tiga() ? (g.z + 1.5) * 14 : 0);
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
    // Seret untuk memutar ruang 3D.
    el.addEventListener('pointerdown', (e) => {
      if (!tiga()) return;
      mata.tarik = { x: e.clientX, y: e.clientY, jauh: 0, id: e.pointerId };
    });
    el.addEventListener('pointermove', (e) => {
      const k = mata.tarik;
      if (!k) return;
      const [dx, dy] = [e.clientX - k.x, e.clientY - k.y];
      Object.assign(k, { x: e.clientX, y: e.clientY, jauh: k.jauh + Math.abs(dx) + Math.abs(dy) });
      if (k.jauh < 6) return;
      if (!el.hasPointerCapture(k.id)) el.setPointerCapture(k.id);
      lepas();
      mata.yaw += dx / 170;
      mata.pitch = batasi(mata.pitch + (e.pointerType === 'touch' ? 0 : dy / 260), 0.06, 0.95);
      jalan();
    });
  }
  const selesaiTarik = () => { mata.tarik = null; };
  window.addEventListener('pointerup', selesaiTarik);
  window.addEventListener('pointercancel', selesaiTarik);

  const ubahDimensi = (v) => {
    keadaan.tiga = v;
    Object.assign(mata, DUDUK, { waktu: 0 });
    if (!RUANG3[keadaan.hal]) return;
    tata();
    tuju(900, true);
  };

  let jeda;
  new ResizeObserver(() => {
    const atas = aktif().querySelector('.atas');
    if (atas.offsetWidth === lebar && atas.offsetHeight === tinggi) return;
    clearTimeout(jeda);
    jeda = setTimeout(() => segarkan(0), bergerak ? 60 : 0);
  }).observe(document.querySelector('main'));
  document.fonts?.ready.then(() => segarkan(0));

  window.PANGGUNG = { keadaan, buka, segarkan, lukis, ubahDimensi, PERMATA, HALAMAN };
})();
