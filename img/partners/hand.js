/* Рукостискання на /partners. Модель і анімація зроблені в Blender; кисті - з набору
   Human Base Meshes (Blender Studio, CC0). Рукави, манжети й кісточки вже в handshake-anim.glb.
   window.HandScene.create(THREE, RoomEnvironment, canvas, gltf, {glow}) -> { size, render(t), duration }
   size() повертає false, поки в полотна немає розміру. render(duration) - поза запасного кадру.
   Після зміни цього файлу або handshake-anim.glb оновити ?v= у partners.html. */
(function () {
  /* кольори світіння пишуться в кадр без перетворень */
  var HALO_A = [0.62, 0.68, 0.82], HALO_B = [0.15, 0.39, 0.96], HALO_STRENGTH = 1.25, HALO_SCALE = 3;

  /* кольори «Системи» (23.12.2026): «Ви» — світло-сірий, «Ми» — синій сайту #2563f5. Лінійні RGB поверх матеріалів моделі */
  var PAINT = { A_skin: [0.80, 0.82, 0.88], A_shirt: [0.93, 0.94, 0.97], A_button: [0.10, 0.11, 0.14], A_jacket: [0.30, 0.32, 0.38], A_glow: [0.62, 0.70, 0.95],
    B_skin: [0.0185, 0.125, 0.86], B_shirt: [0.90, 0.92, 0.97], B_button: [0.75, 0.80, 0.92], B_jacket: [0.010, 0.040, 0.30], B_glow: [0.07, 0.24, 1.0] };

  function create(THREE, RoomEnvironment, canvas, gltf, opts) {
    opts = opts || {};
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

    var key = new THREE.DirectionalLight(0xffffff, 1.55); key.position.set(-1.6, 2.4, 2.2); scene.add(key);
    var fill = new THREE.DirectionalLight(0xbfd0ff, 0.35); fill.position.set(2.2, -0.4, 1.4); scene.add(fill);
    var backW = new THREE.DirectionalLight(0xdfe6ff, 1.9); backW.position.set(-2.2, 0.8, -1.6); scene.add(backW);
    var backC = new THREE.DirectionalLight(0x4d7dff, 3.0); backC.position.set(2.2, 0.9, -1.6); scene.add(backC);

    /* крайка: світла ліворуч, синя праворуч */
    function rim(mat, strength) {
      mat.onBeforeCompile = function (s) {
        s.uniforms.uRim = { value: strength };
        s.fragmentShader = 'uniform float uRim;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\n{ float f = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);\n' +
          '  vec3 rc = mix(vec3(0.50,0.56,0.70), vec3(0.07,0.24,1.0), smoothstep(-0.35, 0.35, normal.x));\n' +
          '  totalEmissiveRadiance += rc * f * uRim; }');
      };
      mat.customProgramCacheKey = function () { return 'rim'; };
    }

    function flat(c) { var m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }); m.color.setRGB(c[0], c[1], c[2]); return m; }
    var flatA = flat(HALO_A), flatB = flat(HALO_B);

    var rig = new THREE.Group(); rig.add(gltf.scene); scene.add(rig);
    var meshes = [], done = {};
    gltf.scene.traverse(function (o) {
      if (!o.isMesh) return;
      var mat = o.material, name = mat.name || '';
      if (PAINT[name] && !done[name]) mat.color.setRGB(PAINT[name][0], PAINT[name][1], PAINT[name][2]);
      o.frustumCulled = false;                       /* кістки виносять сітку за її початкові межі */
      o.userData.halo = name.charAt(0) === 'B' ? flatB : flatA;
      if (/_glow$/.test(name)) {
        if (!done[name]) done[name] = new THREE.MeshBasicMaterial({ color: mat.color, side: THREE.DoubleSide, toneMapped: false });
        o.material = done[name];
      } else if (!done[name]) {
        done[name] = mat;
        mat.side = THREE.DoubleSide;
        if (name === 'A_skin') mat.color.multiplyScalar(0.8);      /* світла шкіра не вибілюється під ключовим світлом */
        mat.envMapIntensity = /_skin$/.test(name) ? 0.55 : 0.5;
        rim(mat, /_skin$/.test(name) ? 0.75 : name.charAt(0) === 'B' ? 0.85 : 0.4);
      }
      o.userData.main = o.material;
      meshes.push(o);
    });

    var mixer = new THREE.AnimationMixer(gltf.scene), duration = 0;
    gltf.animations.forEach(function (clip) { duration = Math.max(duration, clip.duration); mixer.clipAction(clip).play(); });

    /* ---------- світіння по контуру: силует у третину роздільності, два розмиття, під сценою ---------- */
    var halo = null;
    if (opts.glow !== false) {
      var A = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: true, stencilBuffer: false }), B = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false, stencilBuffer: false });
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

    var camera = new THREE.PerspectiveCamera(18, 2, 0.05, 20);
    var tan = Math.tan(9 * Math.PI / 180), el = 8.5 * Math.PI / 180;
    function size(w, h) {
      w = w || canvas.clientWidth; h = h || canvas.clientHeight; if (!w || !h) return false;
      renderer.setSize(w, h, false);
      if (halo) halo.size(w, h);
      camera.aspect = w / h;
      var H = Math.max(0.25, 0.6 / camera.aspect);
      var dist = H / 2 / tan;
      camera.position.set(0, Math.sin(el) * dist, Math.cos(el) * dist);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      return true;
    }

    var ease = function (x) { x = Math.max(0, Math.min(1, x)); return 1 - Math.pow(1 - x, 3); };
    return {
      duration: duration,
      size: size,
      render: function (t) {
        mixer.setTime(Math.max(0, Math.min(t, duration - 0.001)));
        var w = Math.max(0, t - duration), k = ease(w / 2);      /* після потискання - повільне погойдування */
        rig.position.y = k * 0.0016 * Math.sin(w * 0.9);
        rig.rotation.set(k * 0.035 * Math.sin(w * 0.52), k * 0.13 * Math.sin(w * 0.66), k * 0.012 * Math.sin(w * 0.8));
        if (halo) halo.draw(); else { renderer.setRenderTarget(null); renderer.clear(); }
        renderer.render(scene, camera);
      }
    };
  }
  window.HandScene = { create: create };
})();
