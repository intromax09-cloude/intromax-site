/* Рукостискання на /partners. Модель: "Handshake L" by stefanorivera, CC BY 4.0
   (https://sketchfab.com/3d-models/handshake-l-36cb6156674044a7987023dbe4b37b8d).
   Змінено: два тони, згладжування сітки, запечена тінь; манжети, рукави та світіння додані кодом.
   window.HandScene.create(THREE, RoomEnvironment, canvas, gltf, {glow}) -> { size, render(t) }
   size() повертає false, поки в полотна немає розміру. render(0) - та сама поза, що на запасному кадрі.
   Після зміни цього файлу або handshake.glb оновити ?v= у partners.html. */
(function () {
  var COL = {
    cream: '#eadfc6', blue: '#2542b4',
    shirtL: '#f7f3ea', shirtR: '#e8ecf6',
    jacketL: '#bfae8e', jacketR: '#17276b',
    insideL: '#9a9486', insideR: '#969cae',                    /* дно манжети в тон тканини в тіні, щоб не читалось як дірка */
    glowL: '#f2a93c', glowR: '#4d86ff'
  };
  /* кольори світіння в sRGB: пишуться в кадр без перетворень */
  var HALO_L = [0.95, 0.64, 0.22], HALO_R = [0.22, 0.46, 1.0], HALO_STRENGTH = 1.25, HALO_SCALE = 3;

  function create(THREE, RoomEnvironment, canvas, gltf, opts) {
    opts = opts || {};
    var src = null;
    gltf.scene.traverse(function (o) { if (o.isMesh) src = o; });
    var geo = src.geometry;
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.keep, powerPreference: 'high-performance' });
    renderer.setPixelRatio(opts.dpr || Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.autoClear = false;

    var scene = new THREE.Scene();
    var pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();

    var key = new THREE.DirectionalLight(0xfff1dc, 1.55); key.position.set(-1.6, 2.4, 2.2); scene.add(key);
    var fill = new THREE.DirectionalLight(0xbfd0ff, 0.35); fill.position.set(2.2, -0.4, 1.4); scene.add(fill);
    var backW = new THREE.DirectionalLight(0xffb457, 1.9); backW.position.set(-2.2, 0.8, -1.6); scene.add(backW);
    var backC = new THREE.DirectionalLight(0x4d7dff, 3.0); backC.position.set(2.2, 0.9, -1.6); scene.add(backC);

    /* крайка: тепла ліворуч, холодна праворуч */
    function rim(mat, strength) {
      var prev = mat.onBeforeCompile;
      mat.onBeforeCompile = function (s, r) {
        if (prev) prev.call(mat, s, r);
        s.uniforms.uRim = { value: strength };
        s.fragmentShader = 'uniform float uRim;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n{ float f = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);\n' +
          '  vec3 rc = mix(vec3(0.95,0.50,0.10), vec3(0.07,0.24,1.0), smoothstep(-0.35, 0.35, normal.x));\n' +
          '  totalEmissiveRadiance += rc * f * uRim; }');
      };
      mat.customProgramCacheKey = function () { return 'rim' + (prev ? 'h' : ''); };
      return mat;
    }

    /* руки: колір за бічним полем (чиста межа з fwidth) + запечена тінь у складках */
    var skin = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.52, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.45, envMapIntensity: 0.55, side: THREE.DoubleSide });
    skin.extensions = { derivatives: true };
    skin.onBeforeCompile = function (s) {
      s.uniforms.uCream = { value: new THREE.Color(COL.cream) };
      s.uniforms.uBlue = { value: new THREE.Color(COL.blue) };
      s.vertexShader = 'attribute vec2 _sideao;\nvarying vec2 vSA;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSA = _sideao;');
      s.fragmentShader = 'uniform vec3 uCream;\nuniform vec3 uBlue;\nvarying vec2 vSA;\n' + s.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n{ float e = fwidth(vSA.x) * 0.8 + 0.001; float k = smoothstep(-e, e, vSA.x);\n' +
        '  float ao = mix(0.16, 1.0, pow(clamp(vSA.y, 0.0, 1.0), 1.7));\n' +
        '  float seam = mix(0.72, 1.0, smoothstep(0.0, 0.75, abs(vSA.x)));\n' +
        '  diffuseColor.rgb *= mix(uBlue, uCream, k) * ao * seam; }');
    };
    rim(skin, 0.75);

    /* ---------- матеріали силуету для світіння ---------- */
    var vec = function (c) { return new THREE.Vector3(c[0], c[1], c[2]); };
    var flatVert = 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    function flat(c) { return new THREE.ShaderMaterial({ uniforms: { c: { value: vec(c) } }, vertexShader: flatVert, fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }', side: THREE.DoubleSide }); }
    var flatL = flat(HALO_L), flatR = flat(HALO_R);
    var flatHands = new THREE.ShaderMaterial({
      uniforms: { l: { value: vec(HALO_L) }, r: { value: vec(HALO_R) } }, side: THREE.DoubleSide,
      vertexShader: 'attribute vec2 _sideao; varying float s; void main(){ s = _sideao.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 l; uniform vec3 r; varying float s; void main(){ gl_FragColor = vec4(mix(r, l, step(0.0, s)), 1.0); }'
    });
    var meshes = [];
    function add(mesh, halo) { mesh.userData.main = mesh.material; mesh.userData.halo = halo; meshes.push(mesh); model.add(mesh); return mesh; }

    var rig = new THREE.Group(), model = new THREE.Group();
    model.rotation.y = -Math.PI / 2;           /* вісь рук (z моделі) лягає горизонтально, кадр з боку великого пальця */
    scene.add(rig); rig.add(model);
    add(new THREE.Mesh(geo, skin), flatHands);

    /* ---------- манжети та рукави ---------- */
    var N = 72, pos = geo.attributes.position;
    function profile(z0, z1, hug) {             /* радіальний обрис зап'ястя / манжети в зрізі z0..z1; hug: впритул до шкіри */
      var mnx = 9, mxx = -9, mny = 9, mxy = -9, i, x, y, z;
      for (i = 0; i < pos.count; i++) { z = pos.getZ(i); if (z < z0 || z > z1) continue; x = pos.getX(i); y = pos.getY(i); mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); }
      var cx = (mnx + mxx) / 2, cy = (mny + mxy) / 2, hx = (mxx - mnx) / 2, hy = (mxy - mny) / 2, R = new Array(N).fill(0);
      for (i = 0; i < pos.count; i++) {
        z = pos.getZ(i); if (z < z0 || z > z1) continue; x = pos.getX(i) - cx; y = pos.getY(i) - cy;
        var a = Math.atan2(y, x), b = ((Math.round(a / (2 * Math.PI) * N) % N) + N) % N, r = Math.hypot(x, y);
        for (var d = -3; d <= 3; d++) { var bb = (b + d + N) % N; R[bb] = Math.max(R[bb], r); }
      }
      for (i = 0; i < N; i++) {                 /* суперееліпс, що накриває всі точки: гладкий переріз без ребер моделі */
        var t = i / N * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t);
        R[i] = { r: R[i], e: 1 / Math.pow(Math.pow(Math.abs(c) / hx, 2.6) + Math.pow(Math.abs(s) / hy, 2.6), 1 / 2.6), c: c, s: s };
      }
      if (hug) return { cx: cx, cy: cy, r: R.map(function (p, i) {
        var sum = 0, d; for (d = -3; d <= 3; d++) sum += R[(i + d + N) % N].r;
        return { c: p.c, s: p.s, r: sum / 7 * 1.015 };
      }) };
      var k = 1; R.forEach(function (p) { k = Math.max(k, p.r / p.e); });
      return { cx: cx, cy: cy, r: R.map(function (p) { return { c: p.c, s: p.s, r: p.e * (1 + (k - 1) * 0.5) }; }) };
    }
    function loft(pr, st, mat, halo, wrinkle, edge) { /* st: [z, масштаб, зсув y]; edge: тісний обрис для краю манжети */
      var v = [], ix = [], i, j;
      for (j = 0; j < st.length; j++) for (i = 0; i <= N; i++) {
        var p = pr.r[i % N], z = st[j][0], w = wrinkle ? wrinkle(z, i / N * 2 * Math.PI) : 1, r = p.r * st[j][1] * w, x = pr.cx + p.c * r, y = pr.cy + p.s * r;
        if (edge && edge.k[j]) { var q = edge.pr.r[i % N], qr = q.r * st[j][1] * w, k = edge.k[j]; x += (edge.pr.cx + q.c * qr - x) * k; y += (edge.pr.cy + q.s * qr - y) * k; }
        v.push(x, y + (st[j][2] || 0), z);
      }
      var flip = st[st.length - 1][0] < st[0][0];
      for (j = 0; j < st.length - 1; j++) for (i = 0; i < N; i++) {
        var a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1;
        if (flip) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c);
      }
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals();
      var n = g.attributes.normal;              /* шов по колу */
      for (j = 0; j < st.length; j++) { var f = j * (N + 1), l = f + N, nx = (n.getX(f) + n.getX(l)) / 2, ny = (n.getY(f) + n.getY(l)) / 2, nz = (n.getZ(f) + n.getZ(l)) / 2; n.setXYZ(f, nx, ny, nz); n.setXYZ(l, nx, ny, nz); }
      return add(new THREE.Mesh(g, mat), halo);
    }
    function cloth(color, rough, rimK) { return rim(new THREE.MeshStandardMaterial({ color: color, roughness: rough, metalness: 0, envMapIntensity: 0.5, side: THREE.DoubleSide }), rimK); }

    function drop(d) { return -0.11 * Math.pow(Math.min(d, 1.9), 1.4); }
    function arm(dir, z0, z1, pr, tight, shirt, jacket, glow, halo, shade) {
      var Z = function (d) { return dir * d; };
      var inside = new THREE.MeshBasicMaterial({ color: shade, side: THREE.DoubleSide });
      /* манжета сорочки: z0 (край біля кисті) -> z1 (під піджаком) */
      loft(pr, [[Z(z0 + 0.012), 0.99], [Z(z0), 1.015], [Z(z0 + 0.003), 1.035], [Z(z0 + 0.014), 1.045], [Z(z0 + 0.026), 1.045], [Z(z0 + 0.07), 1.04], [Z(z1 + 0.02), 1.04]], shirt, halo, null, { pr: tight, k: [1, 1, 1, 1, 1, 0, 0] });
      loft(tight, [[Z(z0 + 0.012), 0.995], [Z(z0 + 0.012), 0.02]], inside, halo);          /* дно манжети: жодних дірок у будь-якій фазі */
      /* піджак: від краю до далеко за кадр, трохи ширшає */
      var st = [[Z(z1 + 0.012), 1.03], [Z(z1), 1.08], [Z(z1 + 0.004), 1.115], [Z(z1 + 0.018), 1.135]], d;
      for (d = 0.06; d <= 1.9; d += d < 0.6 ? 0.025 : 0.2) st.push([Z(z1 + d), 1.135 + Math.min(d, 0.7) * 0.2, drop(d)]);
      loft(pr, st, jacket, halo, function (z, a) {
        var u = Math.abs(z) - z1;
        if (u < 0.09 || u > 0.55) return 1;
        return 1 + 0.028 * Math.sin(u * 38 + Math.sin(a) * 2.2) * Math.sin((u - 0.09) / 0.46 * Math.PI) * (0.6 + 0.4 * Math.sin(a * 2 + u * 6));
      });
      loft(pr, [[Z(z1 + 0.004), 1.112], [Z(z1 - 0.001), 1.116], [Z(z1 - 0.004), 1.095], [Z(z1 + 0.001), 1.075]], new THREE.MeshBasicMaterial({ color: glow, side: THREE.DoubleSide, toneMapped: false }), halo);
      /* ґудзики на лицьовому боці (+x моделі) */
      var front = pr.r[0].r;
      [0.07, 0.125].forEach(function (u) {
        var b = new THREE.Mesh(new THREE.SphereGeometry(0.016, 20, 14), rim(new THREE.MeshStandardMaterial({ color: dir > 0 ? '#8d7a58' : '#c4903f', roughness: 0.3, metalness: 0.35 }), 0.3));
        b.scale.set(0.45, 1, 1); b.position.set(pr.cx + front * (1.135 + u * 0.2) + 0.001, pr.cy - 0.05 + drop(u), Z(z1 + u)); add(b, halo);
      });
    }
    arm(1, 0.292, 0.38, profile(0.285, 0.47), profile(0.285, 0.322, true), cloth(COL.shirtL, 0.62, 0.25), cloth(COL.jacketL, 0.78, 0.4), COL.glowL, flatL, COL.insideL);
    arm(-1, 0.262, 0.38, profile(-0.47, -0.252), profile(-0.292, -0.252, true), cloth(COL.shirtR, 0.62, 0.35), cloth(COL.jacketR, 0.7, 0.85), COL.glowR, flatR, COL.insideR);

    /* ---------- світіння по контуру: силует у третину роздільності, два розмиття, під сценою ---------- */
    var halo = null;
    if (opts.glow !== false) {
      var rtOpts = { depthBuffer: true, stencilBuffer: false };
      var A = new THREE.WebGLRenderTarget(2, 2, rtOpts), B = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, stencilBuffer: false });
      var quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene();
      var quadVert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
      var pass = function (frag, uniforms) { return new THREE.ShaderMaterial({ uniforms: uniforms, vertexShader: quadVert, fragmentShader: frag, depthTest: false, depthWrite: false, blending: THREE.NoBlending }); };
      var blur = pass('uniform sampler2D map; uniform vec2 d; varying vec2 vUv;\n' +
        'void main(){ vec4 c = texture2D(map, vUv) * 0.227;\n' +
        ' c += (texture2D(map, vUv + d * 1.385) + texture2D(map, vUv - d * 1.385)) * 0.316;\n' +
        ' c += (texture2D(map, vUv + d * 3.231) + texture2D(map, vUv - d * 3.231)) * 0.0703;\n' +
        ' gl_FragColor = c; }', { map: { value: null }, d: { value: new THREE.Vector2() } });
      var comp = pass('uniform sampler2D map; uniform float k; varying vec2 vUv;\n' +
        'void main(){ vec4 c = texture2D(map, vUv); float a = min(c.a * k, 0.85);\n' +
        ' gl_FragColor = vec4(c.rgb / max(c.a, 0.001) * a, a); }', { map: { value: null }, k: { value: HALO_STRENGTH } });
      var quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur); quad.frustumCulled = false; quadScene.add(quad);
      var step = function (from, to, x, y) {
        quad.material = blur; blur.uniforms.map.value = from.texture; blur.uniforms.d.value.set(x / from.width, y / from.height);
        renderer.setRenderTarget(to); renderer.render(quadScene, quadCam);
      };
      halo = {
        size: function (w, h) { var W = Math.max(2, Math.round(w / HALO_SCALE)), H = Math.max(2, Math.round(h / HALO_SCALE)); A.setSize(W, H); B.setSize(W, H); },
        draw: function () {
          meshes.forEach(function (m) { m.material = m.userData.halo; });
          renderer.setRenderTarget(A); renderer.clear(); renderer.render(scene, camera);
          meshes.forEach(function (m) { m.material = m.userData.main; });
          step(A, B, 1, 0); step(B, A, 0, 1); step(A, B, 1.5, 0); step(B, A, 0, 1.5);
          renderer.setRenderTarget(null); renderer.clear();
          quad.material = comp; comp.uniforms.map.value = A.texture; renderer.render(quadScene, quadCam);
        }
      };
    }

    var camera = new THREE.PerspectiveCamera(18, 2, 0.1, 20);
    var tan = Math.tan(9 * Math.PI / 180), el = 9 * Math.PI / 180;
    function size(w, h) {
      w = w || canvas.clientWidth; h = h || canvas.clientHeight; if (!w || !h) return false;
      renderer.setSize(w, h, false);
      if (halo) halo.size(w, h);
      camera.aspect = w / h;
      var H = Math.max(0.77, 1.06 / camera.aspect);         /* кисті з манжетами займають майже всю висоту сцени */
      var dist = H / 2 / tan;
      camera.position.set(0, Math.sin(el) * dist + 0.005, Math.cos(el) * dist);
      camera.lookAt(0, 0.005, 0);
      camera.updateProjectionMatrix();
      return true;
    }

    var ease = function (x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); };
    function pose(t) {
      var u = Math.max(0, Math.min(1, (t - 0.7) / 1.3));     /* після проявлення: одне легке потискання */
      var pump = Math.sin(u * Math.PI * 3) * (1 - u);
      var w = Math.max(0, t - 2.0), k = ease(w / 2);          /* далі повільне погойдування */
      rig.position.set(0, pump * 0.034 + k * 0.007 * Math.sin(w * 0.9), 0);
      rig.rotation.set(
        0.025 + k * 0.035 * Math.sin(w * 0.52 + 1.1),
        -0.07 + k * 0.13 * Math.sin(w * 0.66),
        0.075 + pump * 0.035 + k * 0.012 * Math.sin(w * 0.8));
    }
    return {
      size: size,
      render: function (t) {
        pose(t);
        if (halo) halo.draw(); else { renderer.setRenderTarget(null); renderer.clear(); }
        renderer.render(scene, camera);
      }
    };
  }
  window.HandScene = { create: create };
})();
