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
  const halo = [];
  let debu;
  let pijar;
  let aktif = false;
  let sorot = -1;
  let awal = 0;
  let siap = false;
  let pertama = true;
  let lamaMasuk = 2800;
  const arah = { x: 0, y: 0, tx: 0, ty: 0 };
  const tarik = { sudut: 0, laju: 0, x: 0, aktif: false, jauh: 0 };

  // Dipakai bersama oleh semua bahan: kemajuan pembukaan, waktu, dan letak senter penambang.
  const U = { uMaju: { value: 0 }, uWaktu: { value: 0 }, uSenter: { value: null }, uTerang: { value: 0 } };
  const senter = { tuju: null, letak: null, lampu: null, dipegang: false };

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
    const m = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.82, metalness: 0.08 });
    // Batu terbentuk dari celah-celahnya, dengan tepi yang menyala.
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, { uNyala: { value: new T.Color(LAPIS[i].bijih) } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAsal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAsal = position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 vAsal;
          uniform float uMaju;
          uniform vec3 uNyala;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float pola = 0.5 + 0.25 * (sin(vAsal.x * 1.9 + sin(vAsal.y * 3.1)) + sin(vAsal.z * 2.3 + vAsal.x * 0.7 + sin(vAsal.x * 4.3)));
          float sisa = smoothstep(0.3, 0.95, uMaju) * 1.15 - pola;
          if (sisa < 0.0) discard;
          totalEmissiveRadiance += uNyala * 1.6 * (1.0 - smoothstep(0.0, 0.09, sisa)) * (1.0 - step(0.999, uMaju));`);
    };
    return new T.Mesh(g, m);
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
    const m = new T.MeshStandardMaterial({ flatShading: true, roughness: 0.2, metalness: 0.12 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 aLepas;
          uniform float uMaju;
          uniform float uWaktu;
          varying vec3 vDunia;
          varying float vKilau;`)
        // Kristal datang dari pusaran di sekitar bongkahan, lalu menempel di batunya.
        .replace('#include <project_vertex>', `
          vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
          float maju = clamp(uMaju * 1.7 - aLepas.w * 0.7, 0.0, 1.0);
          float sisa = pow(1.0 - maju, 3.0);
          float putar = sisa * 2.4 + uWaktu * 0.25 * sisa;
          vec3 dari = aLepas.xyz;
          dari.xz = mat2(cos(putar), -sin(putar), sin(putar), cos(putar)) * dari.xz;
          mvPosition.xyz += (dari - instanceMatrix[3].xyz) * sisa;
          vDunia = (modelMatrix * mvPosition).xyz;
          float denyut = sin(uWaktu * (0.7 + aLepas.w * 0.9) + aLepas.w * 211.0);
          vKilau = pow(max(denyut, 0.0), 36.0) + sisa * 0.5;
          mvPosition = modelViewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`);
      // Kristal menyala dengan warnanya sendiri, dan lebih terang di dekat senter.
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec3 uSenter;
          uniform float uTerang;
          varying vec3 vDunia;
          varying float vKilau;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          vec3 keSenter = vDunia - uSenter;
          float dekat = exp(-dot(keSenter, keSenter) / 1.5) * uTerang;
          totalEmissiveRadiance += diffuseColor.rgb * (0.4 + dekat * 1.5 + vKilau * 2.2);`);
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
      const lepasan = new Float32Array(daftar.length * 4);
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
        const sudut = acak() * 6.283;
        const jauh = 5.5 + acak() ** 0.6 * 9;
        lepasan.set([Math.cos(sudut) * jauh, (acak() - 0.5) * 5 + Math.sin(sudut * 2) * 1.4, Math.sin(sudut) * jauh, acak()], j * 4);
        posisi[t.id] = { p: o.position.clone(), r: s };
        if (bijih) titikCahaya.push([o.position.clone().addScaledVector(new T.Vector3(...t.n), s), t.warna]);
      });
      mesh.geometry.setAttribute('aLepas', new T.InstancedBufferAttribute(lepasan, 4));
      mesh.frustumCulled = false;
      grup.add(mesh);
      if (bijih) {
        const g = new T.BufferGeometry().setFromPoints(titikCahaya.map((t) => t[0]));
        g.setAttribute('color', new T.Float32BufferAttribute(titikCahaya.flatMap((t) => c.set(t[1]).toArray()), 3));
        const redup = new T.PointsMaterial({
          size: r * 7, map: cahaya, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending,
        });
        halo.push({ bahan: redup, penuh: i < 2 ? 0.16 : 0.24 });
        grup.add(new T.Points(g, redup));
      }
    }
    return posisi;
  };

  // Debu tambang yang melayang di sekitar bongkahan.
  const buatDebu = (cahaya) => {
    const n = 240;
    const p = new Float32Array(n * 3);
    const w = new Float32Array(n * 3);
    const c = new T.Color();
    for (let i = 0; i < n; i++) {
      const s = acak() * 6.283;
      const r = 5 + acak() * 5;
      p.set([Math.cos(s) * r, (acak() - 0.45) * 10, Math.sin(s) * r * 0.8], i * 3);
      c.set(LAPIS[Math.floor(acak() * 4)].bijih).multiplyScalar(0.25 + acak() * 0.6).toArray(w, i * 3);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('color', new T.BufferAttribute(w, 3));
    return new T.Points(g, new T.PointsMaterial({ size: 0.24, map: cahaya, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  };

  // Pijar: bagian paling terang diburamkan di ukuran seperempat, lalu ditambahkan ke gambar.
  const buatPijar = () => {
    const seting = { type: T.HalfFloatType, depthBuffer: false };
    const utama = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 });
    const a = new T.WebGLRenderTarget(4, 4, seting);
    const b = new T.WebGLRenderTarget(4, 4, seting);
    const layar = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const bidang = new T.Mesh(new T.PlaneGeometry(2, 2));
    bidang.frustumCulled = false;
    const ruang = new T.Scene();
    ruang.add(bidang);
    const bahan = (uniforms, isi) => new T.ShaderMaterial({
      uniforms, depthTest: false, depthWrite: false, blending: T.NoBlending,
      vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 v; ${isi}`,
    });
    const saring = bahan({ t: { value: null } }, `uniform sampler2D t;
      void main() {
        vec3 c = min(texture2D(t, v).rgb, vec3(6.0));
        float k = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * smoothstep(1.0, 2.6, k), 1.0);
      }`);
    const buram = bahan({ t: { value: null }, d: { value: new T.Vector2() } }, `uniform sampler2D t; uniform vec2 d;
      void main() {
        vec3 c = texture2D(t, v).rgb * 0.1964;
        c += (texture2D(t, v + d * 1.41).rgb + texture2D(t, v - d * 1.41).rgb) * 0.2969;
        c += (texture2D(t, v + d * 3.29).rgb + texture2D(t, v - d * 3.29).rgb) * 0.0945;
        c += (texture2D(t, v + d * 5.18).rgb + texture2D(t, v - d * 5.18).rgb) * 0.0104;
        gl_FragColor = vec4(c, 1.0);
      }`);
    const gabung = bahan({ t: { value: utama.texture }, p: { value: a.texture } }, `uniform sampler2D t; uniform sampler2D p;
      void main() {
        vec4 c = texture2D(t, v);
        vec3 g = texture2D(p, v).rgb * 0.5;
        gl_FragColor = vec4(c.rgb + g, c.a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 h = min(g, vec3(1.0));
        gl_FragColor.a = clamp(max(c.a, max(h.r, max(h.g, h.b))), 0.0, 1.0);
        gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(gl_FragColor.a));
      }`);
    const lukis = (m, tujuan) => {
      bidang.material = m;
      render.setRenderTarget(tujuan);
      render.render(ruang, layar);
    };
    return {
      nyala: true,
      ukur(w, h) {
        utama.setSize(w, h);
        a.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
        b.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
      },
      gambar() {
        render.setRenderTarget(utama);
        render.clear();
        render.render(adegan, kamera);
        saring.uniforms.t.value = utama.texture;
        lukis(saring, a);
        for (const langkah of [1, 2.2, 4]) {
          buram.uniforms.t.value = a.texture;
          buram.uniforms.d.value.set(langkah / a.width, 0);
          lukis(buram, b);
          buram.uniforms.t.value = b.texture;
          buram.uniforms.d.value.set(0, langkah / a.height);
          lukis(buram, a);
        }
        lukis(gabung, null);
      },
    };
  };

  const lukis = () => {
    if (pijar.nyala) pijar.gambar();
    else {
      render.setRenderTarget(null);
      render.render(adegan, kamera);
    }
  };

  const bangun = () => {
    T = window.THREE;
    render = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    render.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    render.setClearColor(0, 0);
    render.toneMapping = T.ACESFilmicToneMapping;
    render.toneMappingExposure = 1.25;
    wadah.append(render.domElement);
    adegan = new T.Scene();
    kamera = new T.PerspectiveCamera(26, 1, 1, 100);
    balok = new T.Group();
    adegan.add(balok, new T.HemisphereLight('#8ea4ff', '#1b1038', 1.05));
    const utama = new T.DirectionalLight('#fff1dc', 2.0);
    utama.position.set(-5, 9, 10);
    const tepi = new T.DirectionalLight('#7f9bff', 2.2);
    tepi.position.set(10, 3, 1);
    adegan.add(utama, tepi);
    U.uSenter.value = new T.Vector3(0, 0, 4);
    senter.tuju = new T.Vector3(0, 0, 4);
    senter.lampu = new T.PointLight('#ffe9c4', 0, 7, 1.5);
    adegan.add(senter.lampu);

    const cahaya = teksturCahaya();
    debu = buatDebu(cahaya);
    adegan.add(debu);
    pijar = buatPijar();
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
    const k = render.getPixelRatio();
    pijar.ukur(Math.round(w * k), Math.round(h * k));
    kamera.aspect = w / h;
    const t = Math.tan((kamera.fov * Math.PI) / 360);
    const jarak = Math.max(5.6 / t, 6.7 / (t * kamera.aspect)) + 3;
    kamera.position.set(0, jarak * 0.36, jarak * 0.93);
    kamera.lookAt(0, -0.1, 0);
    kamera.updateProjectionMatrix();
  };

  const batasi = (v, a, b) => Math.max(a, Math.min(b, v));

  // Tanpa kursor, senter menyusuri sisi depan sendiri.
  const gerakkanSenter = (t) => {
    if (!senter.dipegang) senter.tuju.set(Math.sin(t / 2900) * 3.6, Math.sin(t / 2100 + 1) * 2.6, 3.4).applyAxisAngle(balok.up, balok.rotation.y * 0.55);
    U.uSenter.value.lerp(senter.tuju, tenang.matches ? 1 : 0.1);
    senter.lampu.position.copy(U.uSenter.value).addScaledVector(kamera.position, 0.045);
  };

  const pose = (t) => {
    const maju = tenang.matches ? 1 : Math.min(1, (t - awal) / lamaMasuk);
    const e = 1 - (1 - maju) ** 4;
    const napas = tenang.matches ? 0 : Math.sin(t / 2600);
    U.uMaju.value = maju;
    U.uWaktu.value = tenang.matches ? 0 : t / 1000;
    U.uTerang.value = batasi((maju - 0.7) / 0.3, 0, 1);
    senter.lampu.intensity = 9 * U.uTerang.value;
    for (const h of halo) h.bahan.opacity = h.penuh * U.uTerang.value;
    arah.x += (arah.tx - arah.x) * 0.06;
    arah.y += (arah.ty - arah.y) * 0.06;
    if (!tarik.aktif) {
      tarik.sudut = batasi(tarik.sudut + tarik.laju, -0.62, 0.5);
      tarik.laju *= 0.94;
    }
    balok.rotation.y = batasi(-0.58 + tarik.sudut + arah.x * 0.16, -1.3, -0.05) - (1 - e) * 1.3 + napas * 0.03;
    balok.rotation.x = arah.y * 0.07;
    debu.rotation.y = t / 26000;
    debu.position.y = napas * 0.2;
    lapisan.forEach((l, i) => {
      l.maju += ((sorot === i ? 1 : 0) - l.maju) * (tenang.matches ? 1 : 0.12);
      l.grup.position.set(l.maju * 0.35, l.y0 * (1 + (1 - e) * 0.5) + (tenang.matches ? 0 : Math.sin(t / 1500 + i * 0.9) * 0.035), l.maju * 0.95);
    });
    gerakkanSenter(t);
  };

  // Di perangkat yang lambat, ketajaman lalu pijar dikurangi supaya geraknya tetap mulus.
  const laju = { lalu: 0, jumlah: 0, n: 0 };
  const jagaLaju = (t) => {
    const d = t - laju.lalu;
    laju.lalu = t;
    if (d > 250) return;
    laju.jumlah += d;
    if (++laju.n < 45) return;
    if (laju.jumlah / laju.n > 30) {
      if (render.getPixelRatio() > 1) render.setPixelRatio(1);
      else pijar.nyala = false;
      ukur();
    }
    laju.jumlah = laju.n = 0;
  };

  const putar = (t) => {
    if (!aktif) return;
    if (!document.hidden && scrollY < innerHeight) {
      pose(t);
      lukis();
      if (pijar.nyala) jagaLaju(t);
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

  const kena = (e, arahkan) => {
    const r = render.domElement.getBoundingClientRect();
    const p = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    const sinar = new T.Raycaster();
    sinar.setFromCamera(p, kamera);
    const [h] = sinar.intersectObjects(kotakSentuh);
    if (h && arahkan) {
      senter.tuju.copy(h.point);
      senter.dipegang = true;
    }
    return h ? h.object.userData.i : -1;
  };

  const pasangInteraksi = () => {
    window.addEventListener('pointermove', (e) => {
      if (!aktif || e.pointerType === 'touch') return;
      arah.tx = (e.clientX / innerWidth) * 2 - 1;
      arah.ty = (e.clientY / innerHeight) * 2 - 1;
    });
    const el = render.domElement;
    el.addEventListener('pointerdown', (e) => {
      Object.assign(tarik, { aktif: true, x: e.clientX, laju: 0, jauh: 0 });
      kena(e, true);
    });
    el.addEventListener('pointermove', (e) => {
      if (tarik.aktif) {
        const d = (e.clientX - tarik.x) / 260;
        tarik.x = e.clientX;
        tarik.jauh += Math.abs(d);
        tarik.laju = d;
        tarik.sudut = batasi(tarik.sudut + d, -0.62, 0.5);
        if (tarik.jauh > 0.025 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
      }
      const i = kena(e, true);
      if (e.pointerType !== 'touch') pilih(tarik.jauh > 0.025 && tarik.aktif ? -1 : i);
      el.style.cursor = tarik.aktif ? 'grabbing' : i < 0 ? 'grab' : 'pointer';
      sekali();
    });
    const lepaskan = () => { tarik.aktif = false; };
    window.addEventListener('pointerup', lepaskan);
    window.addEventListener('pointercancel', lepaskan);
    el.addEventListener('pointerleave', () => {
      senter.dipegang = false;
      pilih(-1);
    });
    el.addEventListener('click', (e) => {
      if (tarik.jauh > 0.025) return;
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
      if (aktif) lukis();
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
    lamaMasuk = pertama ? 2800 : 1500;
    pertama = false;
    awal = performance.now();
    laju.lalu = laju.jumlah = laju.n = 0;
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
