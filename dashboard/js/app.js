/* Isi halaman, kendali, dan grafik kecil. */
(() => {
  const D = window.DATA;
  const M = window.MODEL;
  const P = window.PANGGUNG;
  const st = P.keadaan;
  const $ = (s, akar = document) => akar.querySelector(s);
  const $$ = (s, akar = document) => [...akar.querySelectorAll(s)];

  const angka = (v, d = 0) => v.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d }).replace('-', '−');
  const persen = (v, d = 1) => `${angka(v * 100, d)}%`;
  const buat = (tag, atribut = {}, ...anak) => {
    const el = document.createElement(tag);
    pasang(el, atribut, anak);
    return el;
  };
  const pasang = (el, atribut, anak) => {
    for (const [k, v] of Object.entries(atribut)) {
      if (k === 'style') el.style.cssText = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v !== null && v !== false) el.setAttribute(k, v);
    }
    el.append(...anak.flat().filter((a) => a !== null && a !== undefined));
  };
  const svg = (tag, atribut = {}, ...anak) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    pasang(el, atribut, anak);
    return el;
  };
  const tabel = (kepala, baris) =>
    buat('table', {},
      buat('thead', {}, buat('tr', {}, kepala.map((h) => buat('th', { scope: 'col', class: h.a ? 'a' : null }, h.t ?? h)))),
      buat('tbody', {}, baris.map((b) => buat('tr', {}, b.map((s, i) => buat('td', { class: kepala[i].a ? 'a' : null }, s))))));

  const batang = (wadah, baris, maks, { nama = '112px', acuan } = {}) => {
    // Lebar batang menyisakan ruang untuk angka di ujungnya.
    const lebar = (v) => `calc((100% - 64px) * ${v / maks})`;
    wadah.replaceChildren(buat('div', { class: 'batang', style: `--nama:${nama}` },
      baris.map((b) => buat('div', { title: b.judul || null },
        buat('span', { class: 'n' }, b.nama),
        buat('span', { class: 'r' },
          buat('i', { style: `left:0;width:${lebar(b.v)};border-radius:0 4px 4px 0` }),
          acuan === undefined ? null : buat('u', { style: `left:${lebar(acuan)}` }),
          buat('b', { style: `left:calc(${lebar(b.v)} + 8px)` }, b.teks))))));
  };

  const matriks = (wadah, kolom, baris, sel) => {
    const total = sel.flat().reduce((a, b) => a + b, 0);
    wadah.replaceChildren(buat('div', { class: 'matriks' }, buat('table', {},
      buat('thead', {}, buat('tr', {}, buat('td', { style: 'background:none' }), kolom.map((k) => buat('th', { scope: 'col' }, k)))),
      buat('tbody', {}, sel.map((r, i) => buat('tr', {},
        buat('th', { scope: 'row' }, baris[i]),
        r.map((v, j) => buat('td', { class: i === j ? 'benar' : null }, buat('b', {}, angka(v)), buat('span', {}, i === j ? 'benar' : 'salah'))))))),
    ), buat('p', {}, `Benar ${angka(sel[0][0] + sel[1][1])} dari ${angka(total)}, akurasi ${persen((sel[0][0] + sel[1][1]) / total)}.`));
  };

  /* Keterangan yang mengikuti kursor untuk grafik SVG */
  const info = $('#info');
  const denganInfo = (el, judul, ...isi) => {
    const tampil = () => {
      info.replaceChildren(buat('b', {}, judul), ...isi.flatMap((t, i) => (i ? [buat('br'), t] : [t])));
      info.hidden = false;
      const r = el.getBoundingClientRect();
      const m = $('main').getBoundingClientRect();
      const w = info.offsetWidth;
      info.style.left = `${Math.max(8, Math.min(m.width - w - 8, r.left + r.width / 2 - m.left - w / 2))}px`;
      info.style.top = `${r.top - m.top - info.offsetHeight - 6}px`;
    };
    const tutup = () => { info.hidden = true; };
    el.addEventListener('pointerenter', tampil);
    el.addEventListener('pointerleave', tutup);
    el.addEventListener('focus', tampil);
    el.addEventListener('blur', tutup);
    return el;
  };

  const permata = (c, ukuran = 18) => {
    const w = P.PERMATA[c % 5];
    const kosong = c >= 5;
    const bentuk = [
      ['path', { d: 'M9 1 16 9 9 17 2 9z' }], ['circle', { cx: 9, cy: 9, r: 7 }], ['path', { d: 'M9 2 17 16H1z' }],
      ['path', { d: 'M3 3h12v12H3z' }], ['path', { d: 'm9 1 7 4v8l-7 4-7-4V5z' }],
    ][c % 5];
    return svg('svg', { width: ukuran, height: ukuran, viewBox: '-1 -1 20 20', 'aria-hidden': 'true' },
      svg(bentuk[0], { ...bentuk[1], fill: kosong ? 'none' : w, stroke: kosong ? w : 'none', 'stroke-width': 3 }));
  };
  const huruf = (c) => String.fromCharCode(65 + c);

  /* ---------- Spam ---------- */

  const perbaruiSpam = () => {
    const m = M.matriksSpam(st.ambang);
    const n = M.metrik(m);
    $('#spam-judul').textContent = `${m.ts} dari ${m.ts + m.ls} spam tertahan, ${m.sh || 'tidak ada'} pesan biasa ikut tertahan`;
    $('#ambang-nilai').textContent = angka(st.ambang);
    $('#spam-angka').replaceChildren(
      ...[['Akurasi', n.akurasi], ['Presisi', n.presisi], ['Recall', n.recall], ['F1', n.f1]].map(([k, v]) =>
        buat('div', {}, buat('dt', {}, k), buat('dd', {}, persen(v)))));
    matriks($('#matriks-spam'), ['Ditahan', 'Diloloskan'], ['Spam', 'Pesan biasa'], [[m.ts, m.ls], [m.sh, m.bh]]);
  };

  const CONTOH = [
    ['Hadiah palsu', 'Congratulations! You have won a free prize. Call now to claim your 1000 cash reward'],
    ['Janji makan', 'Are we still meeting for lunch tomorrow? I will be late, sorry'],
    ['Penipuan halus', 'Hi, your parcel is waiting. Please pay the small fee today'],
  ];

  const nilaiPesan = () => {
    const teks = $('#pesan').value.trim();
    const wadah = $('#hasil-pesan');
    const h = M.nilaiPesan(teks);
    st.pesan = h.dikenal.length ? h.skor : null;
    P.lukis();
    if (!teks || !h.dikenal.length) {
      wadah.replaceChildren(
        buat('p', { class: 'putusan' }, teks ? 'Belum bisa dinilai' : 'Tulis pesan dulu'),
        buat('p', {}, teks ? 'Tidak ada kata yang dikenal model. Coba kalimat berbahasa Inggris.' : 'Atau pilih salah satu contoh.'));
      return;
    }
    const ditahan = h.skor > st.ambang;
    const p = h.peluang > 0.999 ? 'lebih dari 99,9%' : h.peluang < 0.001 ? 'kurang dari 0,1%' : persen(h.peluang);
    const utama = h.dikenal.slice(0, 8);
    const maks = Math.max(...utama.map((k) => Math.abs(k.bobot)));
    wadah.replaceChildren(
      buat('p', { class: 'putusan' }, ditahan ? 'Ditahan sebagai spam' : 'Diloloskan'),
      buat('p', {}, `Peluang spam ${p}, skor ${angka(h.skor, 1)}. Kata yang paling berpengaruh:`),
      buat('div', { class: 'batang', style: '--nama:136px' }, utama.map((k) => {
        const w = `calc((50% - 44px) * ${Math.abs(k.bobot) / maks})`;
        const kanan = k.bobot > 0;
        return buat('div', {},
          buat('span', { class: 'n' }, k.kata),
          buat('span', { class: 'r' },
            buat('i', { style: `--w:${kanan ? 'var(--tua)' : 'var(--muda)'};${kanan ? 'left' : 'right'}:50%;width:${w};border-radius:${kanan ? '0 4px 4px 0' : '4px 0 0 4px'}` }),
            buat('u', { style: 'left:50%' }),
            buat('b', { style: `${kanan ? 'left' : 'right'}:calc(50% + ${w} + 6px)` }, `${kanan ? '+' : ''}${angka(k.bobot, 1)}`)));
      })),
      buat('p', {}, `Batang ke kanan mendorong ke spam, ke kiri mendorong ke pesan biasa.${h.asing.length ? ` Kata yang belum dikenal model: ${h.asing.slice(0, 6).join(', ')}.` : ''}`));
  };

  const siapkanSpam = () => {
    $('#ambang').addEventListener('input', (e) => {
      st.ambang = +e.target.value;
      perbaruiSpam();
      nilaiPesan();
      P.lukis();
    });
    $('#contoh').append(...CONTOH.map(([nama, isi]) =>
      buat('button', { type: 'button', onclick: () => { $('#pesan').value = isi; nilaiPesan(); } }, nama)));
    $('#pesan').value = CONTOH[0][1];
    $('#pesan').addEventListener('input', nilaiPesan);

    const khas = M.kataKhas(12);
    batang($('#kata-khas'), khas.map((k) => ({
      nama: k.kata, v: Math.exp(k.bobot), teks: `${angka(Math.exp(k.bobot))}×`,
      judul: `${k.spam} kali di spam, ${k.ham} kali di pesan biasa`,
    })), Math.exp(khas[0].bobot));

    const [[bh, sh], [ls, ts]] = D.spam.tanpaDuplikat.matriks;
    const u = M.metrik({ ts, ls, sh, bh });
    $('#catatan-duplikat').textContent =
      `Dataset ini berisi ${D.spam.tanpaDuplikat.duplikat} pesan kembar, jadi pesan yang sama bisa muncul saat latihan dan saat uji. Setelah kembarannya dibuang, akurasinya tetap ${persen(u.akurasi)} dan recall ${persen(u.recall)}.`;

    const daftar = (id, isi) => $(id).append(...isi.map((t) => buat('li', {}, t, buat('small', {}, `Skor ${angka(M.nilaiPesan(t).skor, 1)}`))));
    daftar('#salah-tahan', D.spam.salahTahan);
    daftar('#lolos', D.spam.contohLolos);
    perbaruiSpam();
    nilaiPesan();
  };

  /* ---------- Loyalitas ---------- */

  const L = D.loyalitas;
  const KOLOM = ['Umur', 'Pendapatan', 'Jumlah pembelian'];
  const jumlahBeda = [...L.dt].filter((v, i) => v !== L.knn[i]).length;

  const perbaruiMode = () => {
    const judul = {
      dt: 'Pelanggan loyal belanja lebih dari 7\u00a0kali dan berpendapatan di atas 50\u00a0juta',
      knn: 'KNN menebak dari 15 pelanggan yang paling mirip',
      beda: `Kedua hasil berbeda pada ${jumlahBeda} dari 1.000 pelanggan`,
    };
    const sub = {
      dt: 'Label Decision Tree di file Excel. Garis putus-putus membatasi daerah loyal yang ditemukan pohon keputusan.',
      knn: 'Label KNN di file Excel. Garis dari pelanggan baru menuju 15 tetangga terdekatnya, dengan umur ikut dihitung.',
      beda: 'Butir yang menyala adalah pelanggan yang dinilai loyal oleh satu metode saja.',
    };
    $('#loyal-judul').textContent = judul[st.mode];
    $('#loyal-sub').textContent = sub[st.mode];
    const w = st.mode === 'beda' ? ['Hasil berbeda', 'Hasil sama'] : ['Loyal', 'Tidak Loyal'];
    $('#legenda-loyal').replaceChildren(...w.map((t, i) => buat('span', {}, buat('i', { class: i ? 'bulat' : null, style: `--w:var(--loyal-${i ? 'batu' : 'bijih'})` }), t)));
  };

  const lebarGrafik = (id, maks) => Math.min(maks, $(id).clientWidth || maks);

  const gambarPohon = (jalur) => {
    const W = lebarGrafik('#pohon', 820);
    const tegak = W < 560; // Di layar sempit pohonnya turun ke bawah, bukan ke kanan.
    const wKotak = tegak ? Math.min(210, W - 124) : W * 0.255;
    const kotak = [];
    const garis = [];
    const dilalui = new Set(jalur);
    const tanya = (s) => (s.fitur === undefined ? s.kelas : `${s.fitur === 2 ? 'Pembelian' : 'Pendapatan'} > ${Math.floor(s.batas)}?`);
    const gambarKotak = (s, x, y) => {
      const kena = dilalui.has(s);
      kotak.push(svg('g', {},
        svg('rect', { x, y: y - 29, width: wKotak, height: 58, rx: 12, fill: kena ? 'var(--tua)' : 'var(--ruang-2)' }),
        svg('text', { x: x + 14, y: y - 3, style: `fill:${kena ? 'var(--malam)' : 'var(--tinta)'};font-weight:600;font-size:15px` }, tanya(s)),
        svg('text', { x: x + 14, y: y + 16, style: `fill:${kena ? 'var(--malam)' : 'var(--tinta-2)'}` }, `${s.n} pelanggan`)));
    };
    const cabang = (d, anak, label, tx, ty) => {
      const lewat = dilalui.has(anak);
      garis[lewat ? 'push' : 'unshift'](svg('path', { d, fill: 'none', stroke: lewat ? 'var(--tua)' : 'var(--garis)', 'stroke-width': lewat ? 4 : 2 }));
      kotak.push(svg('text', { x: tx, y: ty, style: lewat ? 'fill:var(--tinta);font-weight:600' : '' }, label));
    };
    let baris = 0;
    const node = (s, x, y) => {
      gambarKotak(s, x, y);
      if (s.fitur === undefined) return;
      for (const [anak, dy, label] of [[s.tidak, -62, 'Ya'], [s.ya, 62, 'Tidak']]) {
        if (tegak) {
          baris++;
          const y2 = 30 + baris * 74;
          const x2 = x + 62;
          cabang(`M${x + 12} ${y + 29}V${y2}H${x2}`, anak, label, x + 19, y2 - 7);
          node(anak, x2, y2);
        } else {
          const x2 = x + (W - wKotak) / 2;
          const x1 = x + wKotak;
          cabang(`M${x1} ${y}h18V${y + dy}H${x2}`, anak, label, x1 + 28, y + dy + (dy < 0 ? -7 : 17));
          node(anak, x2, y + dy);
        }
      }
    };
    node(L.pohon, 0, tegak ? 30 : 154);
    const H = tegak ? 356 : 246;
    $('#pohon').replaceChildren(svg('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, class: 'grafik', style: 'display:block', role: 'img', 'aria-label': `Pohon keputusan. Jalurnya berakhir di ${jalur.at(-1).kelas}` }, garis, kotak));
  };

  const perbaruiSimulator = () => {
    const f = $('#simulator');
    const x = ['umur', 'pendapatan', 'pembelian'].map((n) => +f.elements[n].value);
    const satuan = [`${x[0]} tahun`, `${x[1]} juta`, `${x[2]} kali`];
    $$('output', f).forEach((o, i) => { o.textContent = satuan[i]; });
    const dt = M.tebakPohon(x);
    const knn = M.tebakKnn(x);
    st.pelanggan = x;
    st.tetangga = knn.tetangga;
    const nama = (v) => (v ? 'Loyal' : 'Tidak Loyal');
    const loyal = knn.tetangga.filter((t) => t.loyal).length;
    $('#tebakan').replaceChildren(
      buat('div', {}, buat('dt', {}, 'Decision Tree'), buat('dd', {}, nama(dt.loyal))),
      buat('div', {}, buat('dt', {}, `KNN (${loyal} dari 15 loyal)`), buat('dd', {}, nama(knn.loyal))));
    gambarPohon(dt.jalur);
  };

  const kurvaKnn = () => {
    const W = lebarGrafik('#kurva-knn', 1400);
    const H = 260;
    const x = (k) => 56 + ((k - 3) / 18) * (W - 90);
    const y = (v) => 16 + ((0.89 - v) / 0.03) * (H - 60);
    const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, style: 'display:block', role: 'img', 'aria-label': 'Akurasi KNN menurut jumlah tetangga' });
    for (const v of [0.86, 0.87, 0.88, 0.89])
      g.append(svg('line', { x1: 56, x2: W - 34, y1: y(v), y2: y(v), stroke: 'var(--garis)' }), svg('text', { x: 46, y: y(v) + 4, 'text-anchor': 'end' }, `${v * 100}%`));
    for (const [k] of L.kurvaKnn.distance) g.append(svg('text', { x: x(k), y: H - 22, 'text-anchor': 'middle' }, k));
    g.append(svg('text', { x: W - 34, y: H - 3, 'text-anchor': 'end' }, 'Jumlah tetangga (k)'));
    for (const [seri, warna] of [['uniform', 'var(--muda)'], ['distance', 'var(--tua)']]) {
      const t = L.kurvaKnn[seri];
      g.append(svg('path', { d: `M${t.map(([k, v]) => `${x(k)} ${y(v)}`).join('L')}`, fill: 'none', stroke: warna, 'stroke-width': 2, 'stroke-linejoin': 'round' }));
      for (const [k, v] of t) g.append(svg('circle', { cx: x(k), cy: y(v), r: 5, fill: warna, stroke: 'var(--ruang)', 'stroke-width': 2 }));
    }
    g.append(svg('text', { x: x(15), y: y(0.8863) - 12, 'text-anchor': 'middle', class: 'kuat' }, 'k = 15, 88,6%'));
    L.kurvaKnn.distance.forEach(([k, v], i) => {
      const el = svg('g', { class: 'titik', tabindex: 0, role: 'img', 'aria-label': `k ${k}: bobot jarak ${persen(v)}, bobot sama ${persen(L.kurvaKnn.uniform[i][1])}` },
        svg('rect', { class: 'kena', x: x(k) - Math.min(22, (x(5) - x(3)) / 2), y: 6, width: Math.min(44, x(5) - x(3)), height: H - 46, fill: 'transparent' }));
      g.append(denganInfo(el, `k = ${k}`, `Bobot jarak ${persen(v)}`, `Bobot sama ${persen(L.kurvaKnn.uniform[i][1])}`));
    });
    $('#kurva-knn').replaceChildren(g);
  };

  const siapkanLoyal = () => {
    $('#mode-loyal').addEventListener('change', (e) => {
      st.mode = e.target.value;
      perbaruiMode();
      P.segarkan(500);
    });
    $('#simulator').addEventListener('input', () => {
      perbaruiSimulator();
      P.lukis();
    });
    batang($('#penting'), L.penting.map((v, i) => ({ nama: KOLOM[i], v, teks: persen(v, 0) })).sort((a, b) => b.v - a.v), L.penting[2], { nama: '140px' });
    matriks($('#matriks-dt'), ['Ditebak loyal', 'Ditebak tidak'], ['Loyal', 'Tidak Loyal'], L.matriksDt);
    matriks($('#matriks-knn'), ['Ditebak loyal', 'Ditebak tidak'], ['Loyal', 'Tidak Loyal'], L.matriksKnn);
    kurvaKnn();
    perbaruiMode();
    perbaruiSimulator();
  };

  /* ---------- Segmen ---------- */

  const G = D.segmen;
  const BILANGAN = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh'];
  let pewaktu;

  const sebutan = (r) => {
    const p = r.pendapatan < 45 ? 'rendah' : r.pendapatan > 70 ? 'tinggi' : 'sedang';
    const b = r.belanja < 40 ? 'rendah' : r.belanja > 60 ? 'tinggi' : 'sedang';
    return `Pendapatan ${p}, belanja ${b}`;
  };

  const gambarUmur = (ringkas) => {
    const W = lebarGrafik('#umur', 760);
    const jarak = 44;
    const H = ringkas.length * jarak + 40;
    const x = (u) => 40 + ((u - 15) / 58) * (W - 56);
    const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, style: 'display:block', role: 'img', 'aria-label': 'Sebaran umur tiap kelompok' });
    for (const u of [20, 30, 40, 50, 60, 70])
      g.append(svg('line', { x1: x(u), x2: x(u), y1: 4, y2: H - 32, stroke: 'var(--garis)' }), svg('text', { x: x(u), y: H - 12, 'text-anchor': 'middle' }, u));
    ringkas.forEach((r, i) => {
      const y = i * jarak + 26;
      const tumpuk = {};
      g.append(svg('text', { x: 6, y: y + 5, class: 'kuat', style: 'font-size:15px' }, huruf(r.c)));
      for (const b of r.isi) {
        const n = (tumpuk[b[1]] = (tumpuk[b[1]] || 0) + 1);
        g.append(svg('circle', { cx: x(b[1]), cy: y + (n % 2 ? 1 : -1) * Math.floor(n / 2) * 6, r: 3.4, fill: 'var(--muda)' }));
      }
      if (r.n) g.append(svg('line', { x1: x(r.umur), x2: x(r.umur), y1: y - 17, y2: y + 17, stroke: 'var(--tinta)', 'stroke-width': 3 }));
    });
    $('#umur').replaceChildren(g);
  };

  const gambarElbow = () => {
    const W = lebarGrafik('#elbow', 760);
    const H = 290;
    const x = (k) => 50 + ((k - 1) / 9) * (W - 76);
    const y = (v) => 14 + (1 - v / 400) * (H - 66);
    const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, style: 'display:block', role: 'group', 'aria-label': 'Grafik elbow' });
    for (const v of [0, 100, 200, 300, 400])
      g.append(svg('line', { x1: 50, x2: W - 16, y1: y(v), y2: y(v), stroke: 'var(--garis)' }), svg('text', { x: 40, y: y(v) + 4, 'text-anchor': 'end' }, v));
    g.append(svg('path', { d: `M${G.hasil.map((h, i) => `${x(i + 1)} ${y(h.inersia)}`).join('L')}`, fill: 'none', stroke: 'var(--tua)', 'stroke-width': 2 }));
    G.hasil.forEach((h, i) => {
      const k = i + 1;
      const pilih = k === st.k;
      const el = svg('g', { class: 'titik', tabindex: 0, role: 'button', 'aria-pressed': pilih, 'aria-label': `K ${k}, inersia ${angka(h.inersia, 1)}`, onclick: () => pilihK(k, true), onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pilihK(k, true); } } },
        svg('rect', { class: 'kena', x: x(k) - (x(2) - x(1)) / 2, y: 4, width: x(2) - x(1), height: H - 26, fill: 'transparent' }),
        svg('circle', { cx: x(k), cy: y(h.inersia), r: pilih ? 9 : 5, fill: pilih ? 'var(--tinta)' : 'var(--tua)', stroke: 'var(--ruang)', 'stroke-width': 2 }),
        svg('text', { x: x(k), y: H - 30, 'text-anchor': 'middle', class: pilih ? 'kuat' : null }, k));
      if (pilih) el.append(svg('text', { x: x(k), y: y(h.inersia) - 18, 'text-anchor': k === 1 ? 'start' : 'middle', class: 'kuat' }, angka(h.inersia, 1)));
      g.append(denganInfo(el, `K = ${k}`, `Inersia ${angka(h.inersia, 1)}`));
    });
    g.append(svg('text', { x: W - 16, y: H - 8, 'text-anchor': 'end' }, 'Jumlah kelompok (K)'), svg('text', { x: 74, y: 26 }, 'Inersia'));
    $('#elbow').replaceChildren(g);
  };

  const pakaiLabel = (label, lama = 450) => {
    st.label = label;
    const ringkas = M.ringkasKlaster(label, st.k);
    st.pusat = ringkas.filter((r) => r.n).map((r) => [r.pendapatan, r.belanja]);
    $('#profil').replaceChildren(tabel(
      ['Kelompok', { t: 'Orang', a: 1 }, { t: 'Pendapatan', a: 1 }, { t: 'Skor belanja', a: 1 }, { t: 'Umur', a: 1 }, { t: 'Perempuan', a: 1 }],
      ringkas.map((r) => [
        buat('span', { class: 'permata' }, permata(r.c), `${huruf(r.c)}. ${sebutan(r)}`),
        r.n, `$${angka(r.pendapatan)} ribu`, angka(r.belanja), `${angka(r.umur)} tahun`, persen(r.perempuan, 0),
      ])));
    $('#anggota').replaceChildren(...ringkas.map((r) => buat('li', {}, permata(r.c), buat('span', {}, `${huruf(r.c)}. ${sebutan(r)}`), buat('b', {}, r.n))));
    gambarUmur(ringkas);
    if (st.hal === 'segmen') P.segarkan(lama);
  };

  const pilihK = (k, fokus) => {
    clearTimeout(pewaktu);
    st.k = k;
    $('#k').value = k;
    $('#k-nilai').textContent = k;
    $('#segmen-judul').textContent = k === 1 ? 'Satu kelompok berisi semua pengunjung mal' : `${BILANGAN[k]} kelompok pengunjung mal`;
    $('#status-putar').textContent = k === 5 ? 'K = 5 adalah pilihan di tugas UAS.' : `Inersia ${angka(G.hasil[k - 1].inersia, 1)}. Tugas UAS memakai K = 5.`;
    gambarElbow();
    if (fokus) $$('#elbow .titik')[k - 1].focus({ preventScroll: true });
    pakaiLabel(G.hasil[k - 1].label);
  };

  const putarUlang = () => {
    clearTimeout(pewaktu);
    const langkah = M.langkahKmeans(st.k, Math.floor(Math.random() * 1e9));
    const terbaik = G.hasil[st.k - 1].inersia;
    const status = $('#status-putar');
    let i = 0;
    const maju = () => {
      const l = langkah[i];
      const akhir = i === langkah.length - 1;
      st.label = l.label;
      st.pusat = l.pusat;
      if (akhir) {
        pakaiLabel(l.label, 350);
        const selisih = l.inersia - terbaik;
        status.textContent = `Selesai dalam ${langkah.length} putaran dengan inersia ${angka(l.inersia, 1)}. ${
          selisih > 0.5 ? `Hasil tugas lebih rapat (${angka(terbaik, 1)}), jadi titik awal memang berpengaruh.`
            : selisih < -0.5 ? `Ini lebih rapat daripada hasil tugas (${angka(terbaik, 1)}).` : 'Sama dengan hasil tugas.'}`;
        return;
      }
      P.segarkan(350);
      status.textContent = `Putaran ${i + 1}, inersia ${angka(l.inersia, 1)}`;
      i++;
      pewaktu = setTimeout(maju, 750);
    };
    maju();
  };

  const siapkanSegmen = () => {
    $('#k').addEventListener('input', (e) => pilihK(+e.target.value));
    $('#acak').addEventListener('click', putarUlang);
    pilihK(5);
  };

  /* ---------- Asosiasi ---------- */

  const BARANG = ['Susu', 'Roti', 'Kopi', 'Mentega'];
  // Disusun dari tabel frekuensi di lembar jawaban UAS.
  const TRANSAKSI = [['Susu', 'Roti', 'Mentega'], ['Susu', 'Kopi'], ['Susu', 'Roti', 'Kopi'], ['Susu', 'Roti'], ['Roti', 'Mentega']];
  let transaksi;

  // Barang sebagai permata, aturan satu ke satu sebagai lengkung yang mengalir.
  const gambarPeta = (h) => {
    const W = lebarGrafik('#peta', 1300);
    const sempit = W < 560;
    const H = sempit ? 400 : 330;
    const letak = sempit
      ? [[W * 0.24, 90], [W * 0.76, 90], [W * 0.24, 300], [W * 0.76, 300]]
      : [[W * 0.36, 82], [W * 0.64, 82], [W * 0.15, 238], [W * 0.85, 238]];
    const frekuensi = Object.fromEntries(h.himpunan.filter((x) => x.set.length === 1).map((x) => [x.set[0], x]));
    const garis = [];
    const tanda = [];
    for (const a of h.aturan) {
      if (a.kiri.length > 1 || a.kanan.length > 1) continue;
      const [x1, y1] = letak[BARANG.indexOf(a.kiri[0])];
      const [x2, y2] = letak[BARANG.indexOf(a.kanan[0])];
      const d = Math.hypot(x2 - x1, y2 - y1);
      const [nx, ny] = [-(y2 - y1) / d, (x2 - x1) / d];
      const lengkung = Math.min(46, d * 0.2);
      const [tx, ty] = [(x1 + x2) / 2 + nx * lengkung, (y1 + y2) / 2 + ny * lengkung];
      const kuat = a.lift > 1.0001;
      const jalan = `M${x1} ${y1}Q${tx} ${ty} ${x2} ${y2}`;
      const tebal = 1.5 + a.confidence * 4;
      const judul = `${a.kiri[0]} ke ${a.kanan[0]}`;
      const isi = [`Lift ${angka(a.lift, 2)}`, `Confidence ${persen(a.confidence, 0)}, support ${persen(a.support, 0)}`];
      const g = svg('g', {},
        svg('path', { d: jalan, fill: 'none', stroke: kuat ? 'var(--tua)' : 'var(--muda)', 'stroke-width': tebal, opacity: kuat ? 0.42 : 0.4 }),
        kuat ? svg('path', { d: jalan, class: 'mengalir', fill: 'none', stroke: '#fff', 'stroke-width': tebal }) : null,
        svg('path', { d: jalan, fill: 'none', stroke: 'transparent', 'stroke-width': 22 }));
      garis[kuat ? 'push' : 'unshift'](denganInfo(g, judul, ...isi));
      if (kuat) {
        const [lx, ly] = [(x1 + x2) / 4 + tx / 2, (y1 + y2) / 4 + ty / 2];
        tanda.push(svg('g', { style: 'pointer-events:none' },
          svg('rect', { x: lx - 24, y: ly - 13, width: 48, height: 26, rx: 9, fill: 'var(--ruang-2)' }),
          svg('text', { x: lx, y: ly + 5, 'text-anchor': 'middle', class: 'kuat' }, angka(a.lift, 2))));
      }
    }
    const simpul = BARANG.map((b, i) => {
      const [x, y] = letak[i];
      const f = frekuensi[b];
      const r = 19 + (f ? f.support : 0) * 19;
      const w = f ? 'var(--tua)' : 'var(--garis)';
      return svg('g', { transform: `translate(${x} ${y})` },
        svg('circle', { r: r * 2, fill: 'url(#sinar-peta)', opacity: f ? 0.75 : 0 }),
        svg('path', { d: `M0 ${-r * 1.2}L${r} 0L0 ${r * 1.2}L${-r} 0z`, fill: w, stroke: 'var(--ruang)', 'stroke-width': 4 }),
        svg('path', { d: `M0 ${-r * 1.2}L0 ${r * 1.2}L${-r} 0z`, fill: '#fff', opacity: f ? 0.36 : 0.08 }),
        svg('text', { y: i < 2 ? -r * 1.2 - 32 : r * 1.2 + 26, 'text-anchor': 'middle', class: 'kuat', style: 'font-size:16px' }, b),
        svg('text', { y: i < 2 ? -r * 1.2 - 14 : r * 1.2 + 44, 'text-anchor': 'middle' }, f ? `di ${f.n} transaksi` : 'di bawah minimum'));
    });
    $('#peta').replaceChildren(svg('svg', { class: 'peta', viewBox: `0 0 ${W} ${H}`, width: W, height: H, style: 'display:block;overflow:visible', role: 'img', 'aria-label': 'Peta aturan antarbarang. Rinciannya ada di tabel di bawah.' },
      svg('defs', {}, svg('radialGradient', { id: 'sinar-peta' },
        svg('stop', { offset: 0, 'stop-color': 'var(--tua)', 'stop-opacity': 0.6 }), svg('stop', { offset: 1, 'stop-color': 'var(--tua)', 'stop-opacity': 0 }))),
      garis, tanda, simpul));
  };

  const perbaruiAso = () => {
    const sup = +$('#sup').value / 100;
    const conf = +$('#conf').value / 100;
    $('#sup-nilai').textContent = persen(sup, 0);
    $('#conf-nilai').textContent = persen(conf, 0);
    const h = M.apriori(transaksi, BARANG, sup, conf);
    const gabung = (s) => s.join(' dan ');
    const naik = h.aturan.filter((a) => a.lift > 1.0001);
    const utama = naik[0];
    $('#aso-judul').textContent = utama
      ? utama.confidence > 0.9999
        ? `Pembeli ${gabung(utama.kiri).toLowerCase()} selalu membeli ${gabung(utama.kanan).toLowerCase()}`
        : `${persen(utama.confidence, 0)} pembeli ${gabung(utama.kiri).toLowerCase()} juga membeli ${gabung(utama.kanan).toLowerCase()}`
      : 'Belum ada aturan yang lebih kuat dari kebetulan';

    const maksLift = Math.max(2, ...h.aturan.map((a) => a.lift));
    $('#aso-catatan').textContent = h.aturan.length
      ? `${h.aturan.length} aturan lolos, ${naik.length} di antaranya punya lift di atas 1. Garis tegak di kolom lift menandai angka 1.`
      : 'Tidak ada aturan yang lolos. Turunkan support atau confidence minimum.';
    $('#aturan').replaceChildren(...(h.aturan.length ? [tabel(
      ['Kalau membeli', 'Maka membeli', 'Lift', { t: 'Support', a: 1 }, { t: 'Confidence', a: 1 }],
      h.aturan.map((a) => [gabung(a.kiri), gabung(a.kanan),
        buat('div', { class: 'batang', style: 'margin:0;min-width:130px' }, buat('span', { class: 'r' },
          buat('i', { style: `--w:${a.lift > 1.0001 ? 'var(--tua)' : 'var(--muda)'};left:0;width:calc((100% - 48px) * ${a.lift / maksLift});border-radius:0 4px 4px 0` }),
          buat('u', { style: `left:calc((100% - 48px) * ${1 / maksLift})` }),
          buat('b', { style: `left:calc((100% - 48px) * ${Math.max(a.lift, 1) / maksLift} + 8px)` }, angka(a.lift, 2)))),
        persen(a.support, 0), persen(a.confidence, 0)]))] : []));

    gambarPeta(h);
    batang($('#himpunan'), h.himpunan.map((s) => ({ nama: gabung(s.set), v: s.support, teks: persen(s.support, 0) })), 1, { nama: '150px' });
    if (!h.himpunan.length) $('#himpunan').append(buat('p', {}, 'Tidak ada yang mencapai support minimum.'));
  };

  const isiStruk = () => {
    transaksi = TRANSAKSI.map((t) => new Set(t));
    $('#struk').replaceChildren(...transaksi.map((t, i) => buat('div', { role: 'group', 'aria-label': `Transaksi ${i + 1}` },
      buat('h2', {}, `Transaksi ${i + 1}`),
      BARANG.map((b) => {
        const kotak = buat('input', { type: 'checkbox', onchange: (e) => { t[e.target.checked ? 'add' : 'delete'](b); perbaruiAso(); } });
        kotak.checked = t.has(b);
        return buat('label', {}, kotak, buat('span', {}, b));
      }))));
    $('#sup').value = 40;
    $('#conf').value = 60;
    perbaruiAso();
  };

  const siapkanAso = () => {
    isiStruk();
    $('#sup').addEventListener('input', perbaruiAso);
    $('#conf').addEventListener('input', perbaruiAso);
    $('#ulang-aso').addEventListener('click', () => { isiStruk(); P.segarkan(0); });
  };

  /* ---------- Tabel data ---------- */

  const TABEL = {
    spam() {
      const baris = [];
      for (let a = -60; a < 60; a += 10) {
        const isi = D.spam.uji.filter((_, j) => {
          const s = Math.max(-60, Math.min(59.99, D.spam.skor[j]));
          return s >= a && s < a + 10;
        });
        const spam = isi.filter((id) => D.spam.label[id] === '1').length;
        const nama = a === -60 ? 'Di bawah −50' : a === 50 ? '50 ke atas' : `${angka(a)} sampai ${angka(a + 10)}`;
        baris.push([nama, spam, isi.length - spam]);
      }
      return tabel(['Skor', { t: 'Spam', a: 1 }, { t: 'Pesan biasa', a: 1 }], baris);
    },
    loyalitas() {
      const n = (v) => (v === '1' ? 'Loyal' : 'Tidak Loyal');
      return tabel([{ t: 'ID', a: 1 }, { t: 'Umur', a: 1 }, { t: 'Pendapatan (juta)', a: 1 }, { t: 'Pembelian', a: 1 }, 'Decision Tree', 'KNN'],
        L.baris.map((b, i) => [i + 1, ...b, n(L.dt[i]), n(L.knn[i])]));
    },
    segmen() {
      return tabel([{ t: 'ID', a: 1 }, 'Kelompok', 'Jenis kelamin', { t: 'Umur', a: 1 }, { t: 'Pendapatan (ribu dolar)', a: 1 }, { t: 'Skor belanja', a: 1 }],
        G.baris.map((b, i) => [i + 1, huruf(st.label[i]), b[0] ? 'Perempuan' : 'Laki-laki', b[1], b[2], b[3]]));
    },
  };
  for (const d of $$('details.tabel')) {
    d.addEventListener('toggle', () => {
      if (d.open) $('div', d).replaceChildren(TABEL[d.dataset.tabel]());
    });
  }

  /* ---------- Tampilan 3D atau 2D ---------- */

  const perbaruiDimensi = () => {
    document.body.classList.toggle('ruang3', st.tiga);
    for (const el of $$('.dimensi input')) el.checked = (el.value === '3') === st.tiga;
    $('#arti-pusat').textContent = st.tiga ? 'Garis putih adalah pusat kelompok.' : 'Tanda silang adalah pusat kelompok.';
  };
  for (const el of $$('.dimensi')) {
    el.addEventListener('change', (e) => {
      const v = e.target.value === '3';
      P.ubahDimensi(v);
      perbaruiDimensi();
    });
  }
  perbaruiDimensi();

  /* ---------- Pindah halaman ---------- */

  const HAL = ['ringkasan', ...P.HALAMAN];
  const gambarGrafik = (hal) => {
    if (hal === 'loyalitas') {
      kurvaKnn();
      perbaruiSimulator();
    }
    if (hal === 'segmen') {
      gambarElbow();
      gambarUmur(M.ringkasKlaster(st.label, st.k));
    }
    if (hal === 'asosiasi') perbaruiAso();
  };
  let lebarLama = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lebarLama) return;
    lebarLama = window.innerWidth;
    gambarGrafik(st.hal);
  });
  let pertama = true;
  const pindah = () => {
    const minta = location.hash.slice(1);
    if (minta === 'isi') return;
    const hal = HAL.includes(minta) ? minta : 'ringkasan';
    clearTimeout(pewaktu);
    // Letak kristal dibaca sebelum halaman depan ditutup.
    const asal = st.hal === 'ringkasan' && !pertama ? window.BUMI.lepas() : null;
    window.scrollTo(0, 0);
    document.body.dataset.hal = hal;
    for (const s of $$('.hal')) s.hidden = s.dataset.hal !== hal;
    for (const a of $$('.atap a')) {
      if (a.dataset.ke === hal) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    document.title = hal === 'ringkasan' ? 'Tambang Data' : `${$(`.menu a[data-ke="${hal}"]`).textContent} | Tambang Data`;
    if (hal === 'segmen') pilihK(st.k);
    gambarGrafik(hal);
    P.buka(hal, pertama, asal);
    if (hal === 'ringkasan') window.BUMI.tampil();
    if (!pertama) $('main').focus({ preventScroll: true });
    pertama = false;
  };

  siapkanSpam();
  siapkanLoyal();
  siapkanSegmen();
  siapkanAso();
  window.addEventListener('hashchange', pindah);
  pindah();
})();
