/* Kanvas lapisan tanah. Satu butir = satu baris data, dan butir yang sama
   dipakai di semua halaman: dari lapisan di Ringkasan sampai titik di grafik. */
(() => {
  const D = window.DATA;
  const M = window.MODEL;
  const kanvas = document.getElementById('tanah');
  const ctx = kanvas.getContext('2d');
  const info = document.getElementById('info');
  const tenang = matchMedia('(prefers-reduced-motion: reduce)');

  const HALAMAN = ['spam', 'loyalitas', 'segmen', 'asosiasi'];
  const TANAH = ['#12236b', '#07443a', '#35165f', '#6b1220'];
  const PERMATA = ['#ffc53d', '#2fa9f5', '#ff6a5c', '#2fc79a', '#c9b6ff'];
  const WARNA = ['#7f95ea', '#ffd12e', '#5fb3a1', '#ff9350', ...PERMATA, '#ffc2b5'];
  const W = { spamBatu: 0, spamBijih: 1, loyalBatu: 2, loyalBijih: 3, permata: 4, aso: 9 };
  // Bentuk: 0 batu tak beraturan, 1 belah ketupat, 2 bulat, 3 segitiga, 4 kotak, 5 segi enam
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
    putar: acak() * 6.28, tunda: acak(), a: acak(), c: acak(),
  }));

  const keadaan = {
    hal: 'ringkasan', ambang: 0, mode: 'dt', pelanggan: [35, 85, 9], tetangga: [],
    label: D.segmen.hasil[4].label, k: 5, pusat: [],
  };

  let lebar = 0;
  let tinggi = 0;
  let pita = [0, 0, 0, 0, 0]; // batas atas tiap lapisan, lalu batas paling bawah
  let pitaDari = pita;
  let pitaKe = pita;
  let gelombang = 1;
  let gelDari = 1;
  let gelKe = 1;
  let mulai = 0;
  let durasi = 0;
  let bergerak = false;
  let sorot = -1;
  let area = { x: 0, y: 0, w: 0, h: 0 };
  let skala = null;

  const aktif = () => document.querySelector(`.hal[data-hal="${keadaan.hal}"]`);
  const lipatan = (i, x) => {
    const u = x / Math.max(lebar, 700);
    return (Math.sin(u * 5.1 + i * 1.3) * 11 + Math.sin(u * 11.7 + i * 2.1) * 4) * gelombang;
  };
  const halus = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const batasi = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- Tata letak butir ---------- */

  const sembunyikanSemua = () => {
    for (const g of butir) g.tr = 0;
  };

  // Butir ditebar di kisi. Bijihnya mengumpul di sekitar urat yang miring.
  const tebarLapisan = (lapis, kotak, bijih, batu, wBijih, wBatu) => {
    const sempit = window.innerWidth <= 900; // sama dengan batas di gaya.css
    const x0 = sempit ? 6 : Math.min(kotak.x + 370, lebar * 0.42) + 20;
    const y0 = kotak.y + (sempit ? 128 : 20);
    const w = lebar - x0 - 6;
    const h = kotak.y + kotak.h - 8 - y0;
    const total = bijih.length + batu.length;
    const petak = Math.sqrt((w * h) / total);
    const kolom = Math.max(1, Math.floor(w / petak));
    const baris = Math.ceil(total / kolom);
    const sel = [];
    for (let i = 0; i < kolom * baris; i++) {
      const u = ((i % kolom) + 0.5) / kolom;
      const v = (Math.floor(i / kolom) + 0.5) / baris;
      const g = butir[AWAL[lapis] + (i % total)];
      const urat = 0.5 + 0.34 * Math.sin(u * 5.2 + lapis * 2) * (0.55 + 0.45 * Math.sin(u * 2.1 + 1));
      sel.push({ u, v, dekat: Math.abs(v - urat) + (g.a - 0.5) * 0.42, acak: g.c });
    }
    // Sel lebih buang secara acak, lalu sel terdekat dengan urat diisi bijih.
    sel.sort((a, b) => a.acak - b.acak);
    sel.length = total;
    sel.sort((a, b) => a.dekat - b.dekat);
    const r = batasi(petak * 0.36, 1, lapis === 0 ? 3.4 : 4.6);
    [...bijih, ...batu].forEach((id, i) => {
      const g = butir[id];
      const s = sel[i];
      const ore = i < bijih.length;
      // Tepi kiri dibuat bergerigi seperti batuan yang patah.
      const patah = sempit ? 0 : 34 * Math.sin(s.v * 6 + lapis * 2.4) + 16 * Math.sin(s.v * 17 + lapis) + 10;
      const px = x0 + s.u * w + (1 - s.u) * patah + (g.a - 0.5) * petak * 0.6;
      g.tx = px;
      g.ty = y0 + s.v * h + (g.c - 0.5) * petak * 0.6 + lipatan(lapis, px) * 0.6;
      g.tr = ore ? r * 1.3 : r;
      g.tw = ore ? wBijih : wBatu;
      g.tb = ore ? 1 : 0;
      g.tkosong = false;
    });
  };

  const pisah = (n, awal, uji) => {
    const ya = [];
    const tidak = [];
    for (let i = 0; i < n; i++) (uji(i) ? ya : tidak).push(awal + i);
    return [ya, tidak];
  };

  const tataRingkasan = () => {
    const lama = gelombang;
    gelombang = 1;
    const kotak = [...document.querySelectorAll('.lapis')].map((el) => {
      const r = el.getBoundingClientRect();
      const m = kanvas.getBoundingClientRect();
      return { x: 0, y: r.top - m.top, h: r.height };
    });
    pitaKe = [...kotak.map((k) => k.y), tinggi];
    gelKe = 1;
    const [sB, sR] = pisah(nSpam, AWAL[0], (i) => D.spam.label[i] === '1');
    tebarLapisan(0, kotak[0], sB, sR, W.spamBijih, W.spamBatu);
    const [lB, lR] = pisah(nLoyal, AWAL[1], (i) => D.loyalitas.dt[i] === '1');
    tebarLapisan(1, kotak[1], lB, lR, W.loyalBijih, W.loyalBatu);

    // Segmen: lima kantong permata berdampingan
    const label = D.segmen.hasil[4].label;
    const urut = D.segmen.baris.map((_, i) => i).sort((a, b) => label[a] - label[b] || a - b);
    tebarLapisan(2, kotak[2], [], urut.map((i) => AWAL[2] + i), 0, 0);
    const posisi = urut.map((i) => [butir[AWAL[2] + i].tx, butir[AWAL[2] + i].ty]).sort((a, b) => a[0] + a[1] * 0.4 - b[0] - b[1] * 0.4);
    urut.forEach((i, j) => {
      const g = butir[AWAL[2] + i];
      [g.tx, g.ty] = posisi[j];
      g.tw = W.permata + label[i];
      g.tb = BENTUK_KLASTER[label[i]];
      g.tr = 4.6;
    });
    const sempit = window.innerWidth <= 900; // sama dengan batas di gaya.css
    for (let i = 0; i < nAso; i++) {
      const g = butir[AWAL[3] + i];
      const x0 = sempit ? 30 : Math.min(400, lebar * 0.44);
      g.tx = x0 + ((lebar - x0 - 30) * (i + 0.5)) / nAso;
      g.ty = kotak[3].y + (sempit ? 145 : kotak[3].h * 0.55) + (i % 2 ? 9 : -9) * (sempit ? 0.5 : 1);
      g.tr = 8;
      g.tw = W.aso;
      g.tb = 1;
      g.tkosong = false;
    }
    gelombang = lama;
  };

  const kotakPlot = () => {
    const el = aktif().querySelector('.plot');
    if (!el) return;
    const r = el.getBoundingClientRect();
    const m = kanvas.getBoundingClientRect();
    area = { x: r.left - m.left, y: r.top - m.top, w: r.width, h: r.height };
  };

  const bukaLapisan = (i) => {
    pitaKe = [0, 1, 2, 3].map((j) => (j <= i ? 0 : tinggi));
    pitaKe.push(tinggi);
    gelKe = 0;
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
    const n = g.b === 0 ? 5 : SUDUT[g.b];
    const mulaiSudut = g.b === 0 ? g.putar : g.b === 4 ? Math.PI / 4 : -Math.PI / 2;
    const R = g.b === 0 ? r : r * 1.18;
    for (let i = 0; i < n; i++) {
      const s = mulaiSudut + (i * 6.2832) / n;
      const q = g.b === 0 ? R * (0.78 + 0.34 * ((i * 0.37 + g.a) % 1)) : R;
      if (i) ctx.lineTo(x + Math.cos(s) * q, y + Math.sin(s) * q);
      else ctx.moveTo(x + Math.cos(s) * q, y + Math.sin(s) * q);
    }
    ctx.closePath();
  };

  const garisLipatan = (i, y) => {
    ctx.moveTo(0, y + lipatan(i, 0));
    for (let x = 12; x <= lebar + 12; x += 12) ctx.lineTo(x, y + lipatan(i, x));
  };

  const gambarTanah = () => {
    ctx.clearRect(0, 0, lebar, tinggi);
    for (let i = 0; i < 4; i++) {
      const y = pita[i];
      const h = pita[i + 1] - y;
      if (h < 0.5) continue;
      ctx.fillStyle = TANAH[i];
      ctx.beginPath();
      garisLipatan(i, y);
      ctx.lineTo(lebar + 12, tinggi);
      ctx.lineTo(0, tinggi);
      ctx.fill();
      if (gelombang < 0.02) continue;
      ctx.strokeStyle = 'rgba(255,255,255,.09)';
      ctx.lineWidth = 1;
      ctx.globalAlpha = gelombang;
      for (let s = 1; s < 4; s++) {
        ctx.beginPath();
        garisLipatan(i + s * 0.12, y + (h * s) / 4);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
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
    ctx.fillStyle = opsi.warna || 'rgba(255,255,255,.82)';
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
  const KISI = 'rgba(255,255,255,.16)';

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
      ctx.fillStyle = 'rgba(255,255,255,.07)';
      ctx.fillRect(t, atas, area.x + area.w - t, dasar - atas);
      ruas(area.x, dasar + 1, area.x + area.w, dasar + 1, 'rgba(255,255,255,.4)');
      for (const v of lebar < 760 ? [-60, -30, 0, 30, 60] : [-60, -40, -20, 0, 20, 40, 60]) {
        const teks = v === -60 ? '≤ −60' : v === 60 ? '≥ 60' : String(v).replace('-', '−');
        tulis(teks, x(v), dasar + 20, { rata: v === -60 ? 'left' : v === 60 ? 'right' : 'center' });
      }
      tulis('Skor (0 berarti peluang spam 50%)', area.x + area.w, dasar + 41, { rata: 'right' });
    },
    loyalitas() {
      if (keadaan.mode === 'dt') {
        ctx.fillStyle = 'rgba(255,255,255,.08)';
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
      ctx.fillStyle = TANAH[1];
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#fff';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 6.2832);
      ctx.fillStyle = '#fff';
      ctx.fill();
      const kiri = x > skala.kanan - 130;
      tulis('Pelanggan baru', x + (kiri ? -18 : 18), y + 5, { rata: kiri ? 'right' : 'left', tebal: true, warna: '#fff', alas: 'rgba(7,68,58,.88)' });
    },
    segmen() {
      keadaan.pusat.forEach(([p, s], i) => {
        const x = skala.x(p);
        const y = skala.y(s);
        for (const [warna, tebal] of [[TANAH[2], 8], ['#fff', 3.4]]) {
          ruas(x - 7, y - 7, x + 7, y + 7, warna, tebal);
          ruas(x + 7, y - 7, x - 7, y + 7, warna, tebal);
        }
        tulis(String.fromCharCode(65 + i), x + 18, y + 5, { tebal: true, ukuran: 15, warna: '#fff', alas: 'rgba(53,22,95,.88)', rata: 'left' });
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
      }
    }
  };

  const gambar = (muncul) => {
    const hal = keadaan.hal;
    gambarTanah();
    if (latar[hal]) {
      ctx.globalAlpha = muncul;
      latar[hal]();
      ctx.globalAlpha = 1;
    }
    gambarButir(hal === 'segmen' && muncul === 1 ? TANAH[2] : null);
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
    const e = halus(batasi(lalu / durasi, 0, 1));
    pita = pitaKe.map((v, i) => pitaDari[i] + (v - pitaDari[i]) * e);
    gelombang = gelDari + (gelKe - gelDari) * e;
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
    pitaDari = pita;
    gelDari = gelombang;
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
    if (i < 0) return tataRingkasan();
    kotakPlot();
    bukaLapisan(i);
    [tataSpam, tataLoyal, tataSegmen, tataAso][i]();
  };

  const buka = (hal, langsung) => {
    keadaan.hal = hal;
    tata();
    tuju(langsung ? 0 : 900, true);
  };
  const segarkan = (lama = 450) => {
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
