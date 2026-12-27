/* Halaman depan: potongan tanah 3D (three.js). Tiap kristal adalah satu baris
   data, dengan urutan yang sama seperti butir di panggung.js. */
(() => {
  const D = window.DATA;
  const acak = window.MODEL.acakBerbenih(11);
  const tenang = matchMedia('(prefers-reduced-motion: reduce)');
  const PERMATA = ['#ffc53d', '#2fa9f5', '#ff6a5c', '#2fc79a', '#c9b6ff'];

  const LEBAR = 10;
  const DALAM = 6.4;
  const CELAH = 0.5;
  const LAPIS = [
    { tinggi: 2.3, batu: '#26336f', bijih: '#ffc95c', kerikil: '#6f82cc', rBijih: 0.088, rBatu: 0.044 },
    { tinggi: 1.55, batu: '#1b4359', bijih: '#3fe0b5', kerikil: '#5b8fa6', rBijih: 0.112, rBatu: 0.068 },
    { tinggi: 1.3, batu: '#382e74', bijih: '#c9b6ff', kerikil: '#c9b6ff', rBijih: 0.17, rBatu: 0.17 },
    { tinggi: 1.05, batu: '#542c56', bijih: '#ff93a8', kerikil: '#ff93a8', rBijih: 0.36, rBatu: 0.36 },
  ];

  let T;
  let wadah;
  let render;
  let kamera;
  let adegan;
  let balok;
  let lapisan = [];
  let kotakSentuh = [];
  let aktif = false;
  let sorot = -1;
  let awal = 0;
  let siap = false;
  const arah = { x: 0, y: 0, tx: 0, ty: 0 };

  // Pergeseran yang sama untuk batu dan kristal, supaya kristal menempel di permukaan.
  const geser = (x, y, z, i) => {
    const s = i * 3.7;
    return [
      0.13 * Math.sin(y * 2.7 + z * 1.9 + s) + 0.07 * Math.sin(z * 5.3 + y * 4.1 + s),
      0.12 * Math.sin(x * 1.1 + z * 0.8 + s) + 0.06 * Math.sin(x * 3.9 - z * 3.1 + s),
      0.13 * Math.sin(x * 1.7 + y * 2.3 + s) + 0.07 * Math.sin(x * 4.7 + y * 5.1 + s),
    ];
  };

  const buatBatu = (i) => {
    const l = LAPIS[i];
    const g = new T.BoxGeometry(LEBAR, l.tinggi, DALAM, 46, Math.max(5, Math.round(l.tinggi * 5)), 30).toNonIndexed();
    const p = g.attributes.position;
    const warna = new Float32Array(p.count * 3);
    const dasar = new T.Color(l.batu);
    const c = new T.Color();
    for (let v = 0; v < p.count; v++) {
      const [x, y, z] = [p.getX(v), p.getY(v), p.getZ(v)];
      const [a, b, d] = geser(x, y, z, i);
      p.setXYZ(v, x + a, y + b, z + d);
    }
    for (let f = 0; f < p.count; f += 3) {
      const y = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3;
      const garis = 0.9 + 0.16 * Math.sin(y * 11 + p.getX(f) * 0.5) + (acak() - 0.5) * 0.16;
      c.copy(dasar).multiplyScalar(garis);
      for (let k = 0; k < 3; k++) c.toArray(warna, (f + k) * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(warna, 3));
    g.computeVertexNormals();
    return new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82, metalness: 0.08 }));
  };

  // Titik tersebar merata di sisi yang terlihat: depan, kanan, dan atas untuk lapisan pertama.
  const sebar = (i, n) => {
    const h = LAPIS[i].tinggi;
    const sisi = [
      { a: LEBAR, b: h, buat: (u, v) => [u, v, DALAM / 2], n: [0, 0, 1] },
      { a: DALAM, b: h, buat: (u, v) => [LEBAR / 2, v, -u], n: [1, 0, 0] },
    ];
    if (i === 0) sisi.push({ a: LEBAR, b: DALAM, buat: (u, v) => [u, h / 2, v], n: [0, 1, 0] });
    let jarak = Math.sqrt(sisi.reduce((t, s) => t + s.a * s.b, 0) / n);
    for (;;) {
      const titik = [];
      for (const s of sisi) {
        const ka = Math.max(1, Math.round((s.a - 0.1) / jarak));
        const kb = Math.max(1, Math.round((s.b - 0.1) / jarak));
        for (let x = 0; x < ka; x++) {
          for (let y = 0; y < kb; y++) {
            const u = ((x + 0.5 + (acak() - 0.5) * 0.75) / ka - 0.5) * (s.a - 0.1);
            const v = ((y + 0.5 + (acak() - 0.5) * 0.75) / kb - 0.5) * (s.b - 0.1);
            titik.push({ p: s.buat(u, v), n: s.n, acak: acak() });
          }
        }
      }
      if (titik.length >= n) {
        titik.sort((a, b) => a.acak - b.acak);
        return titik.slice(0, n);
      }
      jarak *= 0.985;
    }
  };

  const dekatUrat = ({ p: [x, y, z], n, acak: r }, i) => {
    const h = LAPIS[i].tinggi;
    const d = n[1]
      ? Math.abs(z * 0.32 - 0.62 * Math.sin(x * 0.62 + 0.6) - 0.2)
      : Math.abs(y / h - 0.27 * Math.sin((n[2] ? x : 5 - z) * 0.75 + i * 1.9));
    return d + (r - 0.5) * 0.26;
  };

  const bahanKristal = () => {
    const m = new T.MeshStandardMaterial({ flatShading: true, roughness: 0.22, metalness: 0.12 });
    // Kristal ikut menyala dengan warnanya sendiri.
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.42;');
    };
    return m;
  };

  const teksturCahaya = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const k = c.getContext('2d');
    const g = k.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,.9)');
    g.addColorStop(0.3, 'rgba(255,255,255,.28)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    k.fillStyle = g;
    k.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  };

  // Mengembalikan daftar {id, warna, bijih} per lapisan, urut sesuai titik yang sudah diurutkan.
  const isiLapisan = (i) => {
    if (i === 3) {
      return [[-3.6, 0.05], [-1.3, -0.1], [1.1, 0.12], [3.5, -0.05], [6.6, 0.05]].map(([u, y], id) => ({
        id, bijih: true, warna: LAPIS[3].bijih,
        p: u > 5 ? [LEBAR / 2, y, DALAM / 2 - (u - 4)] : [u, y, DALAM / 2], n: u > 5 ? [1, 0, 0] : [0, 0, 1],
      }));
    }
    const n = [D.spam.total, D.loyalitas.baris.length, D.segmen.baris.length][i];
    const titik = sebar(i, n);
    if (i === 2) {
      const label = D.segmen.hasil[4].label;
      const urut = label.map((c, id) => ({ c, id })).sort((a, b) => a.c - b.c);
      const u = (t) => (t.n[2] ? t.p[0] : 5 + DALAM / 2 - t.p[2]) + t.p[1] * 0.5;
      titik.sort((a, b) => u(a) - u(b));
      return titik.map((t, j) => ({ ...t, id: urut[j].id, bijih: true, warna: PERMATA[urut[j].c] }));
    }
    const label = i === 0 ? D.spam.label : D.loyalitas.dt;
    const ids = [...label].map((v, id) => ({ id, ya: v === '1' })).sort((a, b) => b.ya - a.ya || a.id - b.id);
    for (const t of titik) t.d = dekatUrat(t, i);
    titik.sort((a, b) => a.d - b.d);
    return titik.map((t, j) => ({ ...t, id: ids[j].id, bijih: ids[j].ya, warna: ids[j].ya ? LAPIS[i].bijih : LAPIS[i].kerikil }));
  };

  const buatKristal = (i, grup, cahaya) => {
    const isi = isiLapisan(i);
    const o = new T.Object3D();
    const c = new T.Color();
    const posisi = new Array(isi.length);
    for (const bijih of [true, false]) {
      const daftar = isi.filter((t) => t.bijih === bijih);
      if (!daftar.length) continue;
      const mesh = new T.InstancedMesh(bijih ? new T.OctahedronGeometry(1) : new T.IcosahedronGeometry(1), bahanKristal(), daftar.length);
      const r = LAPIS[i][bijih ? 'rBijih' : 'rBatu'];
      const titikCahaya = [];
      daftar.forEach((t, j) => {
        const g = geser(...t.p, i);
        o.position.set(t.p[0] + g[0], t.p[1] + g[1], t.p[2] + g[2]);
        const s = r * (0.8 + acak() * 0.45);
        if (bijih) {
          o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...t.n));
          o.rotateX((acak() - 0.5) * 1.1);
          o.rotateZ((acak() - 0.5) * 1.1);
          o.rotateY(acak() * 6.28);
          o.scale.set(s * 0.78, s * 1.5, s * 0.78);
        } else {
          o.rotation.set(acak() * 6, acak() * 6, 0);
          o.scale.setScalar(s);
        }
        o.updateMatrix();
        mesh.setMatrixAt(j, o.matrix);
        mesh.setColorAt(j, c.set(t.warna));
        posisi[t.id] = { p: o.position.clone(), r: s };
        if (bijih) titikCahaya.push([o.position.clone().addScaledVector(new T.Vector3(...t.n), s), t.warna]);
      });
      grup.add(mesh);
      if (bijih) {
        const g = new T.BufferGeometry().setFromPoints(titikCahaya.map((t) => t[0]));
        g.setAttribute('color', new T.Float32BufferAttribute(titikCahaya.flatMap((t) => c.set(t[1]).toArray()), 3));
        grup.add(new T.Points(g, new T.PointsMaterial({
          size: r * 7, map: cahaya, vertexColors: true, transparent: true, opacity: i < 2 ? 0.2 : 0.3, depthWrite: false, blending: T.AdditiveBlending,
        })));
      }
    }
    return posisi;
  };

  const bangun = () => {
    T = window.THREE;
    render = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    render.toneMapping = T.ACESFilmicToneMapping;
    render.toneMappingExposure = 1.25;
    wadah.append(render.domElement);
    adegan = new T.Scene();
    kamera = new T.PerspectiveCamera(26, 1, 1, 100);
    balok = new T.Group();
    adegan.add(balok, new T.HemisphereLight('#8ea4ff', '#1b1038', 1.5));
    const utama = new T.DirectionalLight('#fff1dc', 2.7);
    utama.position.set(-5, 9, 10);
    const tepi = new T.DirectionalLight('#7f9bff', 2.2);
    tepi.position.set(10, 3, 1);
    adegan.add(utama, tepi);

    const cahaya = teksturCahaya();
    const total = LAPIS.reduce((t, l) => t + l.tinggi, 0) + CELAH * 3;
    let y = total / 2;
    lapisan = LAPIS.map((l, i) => {
      const grup = new T.Group();
      const y0 = y - l.tinggi / 2;
      y -= l.tinggi + CELAH;
      grup.add(buatBatu(i));
      const posisi = buatKristal(i, grup, cahaya);
      const sentuh = new T.Mesh(new T.BoxGeometry(LEBAR + 0.5, l.tinggi + CELAH, DALAM + 0.5), new T.MeshBasicMaterial({ visible: false }));
      sentuh.userData.i = i;
      grup.add(sentuh);
      kotakSentuh.push(sentuh);
      // Cahaya permata yang keluar dari celah di bawah lapisan.
      if (i < 3) {
        for (const [x, z] of [[-3, 2.6], [2.6, 2.6], [4.4, -1]]) {
          const lampu = new T.PointLight(LAPIS[i + 1].bijih, 5, 4.2, 1.6);
          lampu.position.set(x, -l.tinggi / 2 - CELAH / 2, z);
          grup.add(lampu);
        }
      }
      balok.add(grup);
      return { grup, y0, posisi, maju: 0 };
    });
    siap = true;
  };

  const ukur = () => {
    const w = wadah.clientWidth;
    const h = wadah.clientHeight;
    if (!w || !h) return;
    render.setSize(w, h);
    kamera.aspect = w / h;
    const t = Math.tan((kamera.fov * Math.PI) / 360);
    const jarak = Math.max(5.6 / t, 6.7 / (t * kamera.aspect)) + 3;
    kamera.position.set(0, jarak * 0.36, jarak * 0.93);
    kamera.lookAt(0, -0.1, 0);
    kamera.updateProjectionMatrix();
  };

  const pose = (t) => {
    const e = tenang.matches ? 1 : 1 - (1 - Math.min(1, (t - awal) / 1700)) ** 4;
    const napas = tenang.matches ? 0 : Math.sin(t / 2600);
    arah.x += (arah.tx - arah.x) * 0.06;
    arah.y += (arah.ty - arah.y) * 0.06;
    balok.rotation.y = -0.58 - (1 - e) * 1.1 + arah.x * 0.22 + napas * 0.025;
    balok.rotation.x = arah.y * 0.07;
    lapisan.forEach((l, i) => {
      l.maju += ((sorot === i ? 1 : 0) - l.maju) * (tenang.matches ? 1 : 0.12);
      l.grup.position.set(l.maju * 0.35, l.y0 * (1 + (1 - e) * 1.5) + (tenang.matches ? 0 : Math.sin(t / 1500 + i * 0.9) * 0.035), l.maju * 0.95);
    });
  };

  const putar = (t) => {
    if (!aktif) return;
    if (!document.hidden) {
      pose(t);
      render.render(adegan, kamera);
    }
    if (!tenang.matches) requestAnimationFrame(putar);
  };
  const sekali = () => {
    if (aktif && tenang.matches) putar(performance.now());
  };

  const muat = () => new Promise((ya, tidak) => {
    if (window.THREE) return ya();
    const s = document.createElement('script');
    s.src = 'js/vendor/three.min.js';
    s.onload = ya;
    s.onerror = tidak;
    document.head.append(s);
  });

  const pilih = (i) => {
    if (i === sorot) return;
    sorot = i;
    document.querySelectorAll('.topik').forEach((el, j) => el.classList.toggle('sorot', j === i));
    sekali();
  };

  const kena = (e) => {
    const r = render.domElement.getBoundingClientRect();
    const p = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    const sinar = new T.Raycaster();
    sinar.setFromCamera(p, kamera);
    const [h] = sinar.intersectObjects(kotakSentuh);
    return h ? h.object.userData.i : -1;
  };

  const pasangInteraksi = () => {
    window.addEventListener('pointermove', (e) => {
      if (!aktif || e.pointerType === 'touch') return;
      arah.tx = (e.clientX / innerWidth) * 2 - 1;
      arah.ty = (e.clientY / innerHeight) * 2 - 1;
    });
    render.domElement.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const i = kena(e);
      pilih(i);
      render.domElement.style.cursor = i < 0 ? '' : 'pointer';
    });
    render.domElement.addEventListener('pointerleave', () => pilih(-1));
    render.domElement.addEventListener('click', (e) => {
      const i = kena(e);
      if (i >= 0) location.hash = document.querySelectorAll('.topik')[i].hash;
    });
    document.querySelectorAll('.topik').forEach((el, i) => {
      el.addEventListener('pointerenter', () => pilih(i));
      el.addEventListener('pointerleave', () => pilih(-1));
      el.addEventListener('focus', () => pilih(i));
      el.addEventListener('blur', () => pilih(-1));
    });
    new ResizeObserver(() => {
      ukur();
      if (aktif) render.render(adegan, kamera);
    }).observe(wadah);
  };

  const tampil = async () => {
    wadah = document.getElementById('bumi');
    aktif = true;
    if (!siap) {
      try {
        await muat();
        if (!siap) {
          bangun();
          pasangInteraksi();
        }
      } catch {
        wadah.hidden = true; // Tanpa WebGL, daftar topik tetap bisa dipakai.
        aktif = false;
        return;
      }
      if (!aktif) return;
    }
    pilih(-1);
    ukur();
    awal = performance.now();
    requestAnimationFrame(putar);
  };

  // Letak tiap kristal di layar, untuk diteruskan ke butir di grafik.
  const lepas = () => {
    aktif = false;
    if (!siap) return null;
    const k = render.domElement.getBoundingClientRect();
    if (!k.width) return null;
    const v = new T.Vector3();
    const skala = k.height / (2 * Math.tan((kamera.fov * Math.PI) / 360));
    return lapisan.map((l) => {
      l.grup.updateWorldMatrix(true, false);
      return l.posisi.map(({ p, r }) => {
        v.copy(p).applyMatrix4(l.grup.matrixWorld);
        const jauh = v.distanceTo(kamera.position);
        v.project(kamera);
        return { x: k.left + ((v.x + 1) / 2) * k.width, y: k.top + ((1 - v.y) / 2) * k.height, r: (r * skala) / jauh };
      });
    }).flat();
  };

  window.BUMI = { tampil, lepas };
})();
