/* Спільне для обох 3D-сцен: одне завантаження three.js, студійне освітлення
   (відбиття в металі й лаку) та одні будівники моделей. Моделі збираються з коду. */
window.IMX3D = {
  load: function(){
    if(this._p) return this._p;
    /* бібліотека вантажиться після заставки і коли браузер вільний: інакше її парсинг і прогрів сцени
       змагаються з анімацією першого екрана, і на телефоні все смикається */
    var ready = new Promise(function(res){
      function idle(){ if(window.requestIdleCallback) requestIdleCallback(res, {timeout:1500}); else setTimeout(res, 250); }
      var h = document.documentElement;
      if(!h.classList.contains('intro-lock')) return idle();
      new MutationObserver(function(m, o){
        if(!h.classList.contains('intro-lock')){ o.disconnect(); idle(); }
      }).observe(h, {attributes:true, attributeFilter:['class']});
    });
    return this._p = ready.then(function(){ return import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js'); });
  },
  phone: function(){ return window.matchMedia && matchMedia('(max-width:700px)').matches; },

  /* студія: темна кімната з софтбоксами — з неї рахується карта відбиттів */
  stage: function(T, renderer, scene){
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    var s = new T.Scene();
    s.add(new T.Mesh(new T.BoxGeometry(24, 24, 24), new T.MeshBasicMaterial({color:0x08090e, side:T.BackSide})));
    function panel(color, k, w, h, x, y, z){
      var m = new T.Mesh(new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(k), side:T.DoubleSide, toneMapped:false}));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
    }
    panel(0xffffff, 7.0, 9, 3.5, 0, 9, 3);      /* верхній софтбокс */
    panel(0xffd7a0, 6.0, 4, 7, -9, 2, 4);       /* теплий зліва */
    panel(0xb9aef5, 5.0, 4, 7, 9, 0, -1);       /* холодний справа */
    panel(0xffffff, 2.4, 11, 2, 0, -1, 10);     /* смуга за камерою */
    panel(0xf2a93c, 2.2, 4, 4, 0, -9, 1);       /* бурштиновий відсвіт знизу */
    panel(0x8f84d8, 1.6, 6, 3, 0, 3, -10);      /* контровий */
    var pm = new T.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(s, 0.035).texture;
    pm.dispose();
  },

  models: function(T){
    var C = {amber:0xf2a93c, plum:0xa89aec, cream:0xeee9db, ink:0x0d0e15, slate:0x2a2d40, mid:0x4b4e66, green:0x7bc99a};
    function ext(p, o){ if(o) for(var k in o) p[k] = o[k]; return p; }
    /* лакована емаль, полірований метал, темне скло, світна деталь */
    function enamel(c, o){ return new T.MeshPhysicalMaterial(ext({color:c, roughness:0.3, metalness:0, clearcoat:1, clearcoatRoughness:0.1, envMapIntensity:1.1}, o)); }
    function metal(c, o){ return new T.MeshStandardMaterial(ext({color:c, roughness:0.2, metalness:1, envMapIntensity:1.25}, o)); }
    function glass(o){ return new T.MeshPhysicalMaterial(ext({color:C.ink, roughness:0.05, metalness:0, clearcoat:1, clearcoatRoughness:0.03, envMapIntensity:1.5}, o)); }
    function lit(c, k){ return new T.MeshStandardMaterial({color:c, emissive:c, emissiveIntensity:k == null ? 1 : k, roughness:0.4}); }
    function matte(c){ return new T.MeshStandardMaterial({color:c, roughness:0.7, metalness:0.1}); }
    var mat = enamel;

    function mesh(geo, m, x, y, z){ var o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); return o; }
    function rrShape(w, h, r){
      var s = new T.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
      s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
      s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
      s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
      return s;
    }
    function extrude(shape, d, bevel, keep){
      var b = bevel == null ? 0.05 : bevel;
      var g = new T.ExtrudeGeometry(shape, {depth:d, bevelEnabled:b > 0, bevelSize:b, bevelThickness:b, bevelSegments:6, curveSegments:28});
      if(!keep) g.center();
      return g;
    }
    function rbox(w, h, d, r, bevel){ return extrude(rrShape(w, h, r), d, bevel); }
    function poly(pts){ var s = new T.Shape(); pts.forEach(function(p, i){ i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]); }); s.closePath(); return s; }

    /* мʼяке сяйво й тінь під моделлю */
    var soft = null;
    function softTex(){
      if(soft) return soft;
      var c = document.createElement('canvas'); c.width = c.height = 128;
      var x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
      soft = new T.CanvasTexture(c); return soft;
    }
    function halo(color, size, opacity){
      var sp = new T.Sprite(new T.SpriteMaterial({map:softTex(), color:color, transparent:true, opacity:opacity == null ? 0.3 : opacity, depthWrite:false}));
      sp.scale.setScalar(size); sp.renderOrder = -1; return sp;
    }
    function shadow(size){
      var m = new T.Mesh(new T.PlaneGeometry(1, 1),
        new T.MeshBasicMaterial({map:softTex(), color:0x000000, transparent:true, opacity:0.55, depthWrite:false, toneMapped:false}));
      m.rotation.x = -Math.PI / 2; m.scale.set(size, size * 0.8, 1); m.position.y = -1.5; m.renderOrder = -2; return m;
    }

    function gearGeo(z, mod, hole, depth, lightN, lightR, lightAt){
      var rp = mod * z / 2, rTip = rp + mod * 0.9, rRoot = rp - mod * 1.1, p = Math.PI * 2 / z, sh = new T.Shape();
      for(var i = 0; i < z; i++){
        var a = i * p;
        [[-0.27, rRoot], [-0.13, rTip], [0.13, rTip], [0.27, rRoot]].forEach(function(q, j){
          var x = Math.cos(a + q[0] * p) * q[1], y = Math.sin(a + q[0] * p) * q[1];
          if(i === 0 && j === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
        });
      }
      sh.closePath();
      var h = new T.Path(); h.absarc(0, 0, hole, 0, Math.PI * 2, true); sh.holes.push(h);
      for(var k = 0; k < lightN; k++){
        var b = (k + 0.5) / lightN * Math.PI * 2, l = new T.Path();
        l.absarc(Math.cos(b) * lightAt, Math.sin(b) * lightAt, lightR, 0, Math.PI * 2, true); sh.holes.push(l);
      }
      return new T.ExtrudeGeometry(sh, {depth:depth, bevelEnabled:true, bevelSize:0.02, bevelThickness:0.02, bevelSegments:4, curveSegments:28}).translate(0, 0, -depth / 2);
    }

    function windowModel(scale, cursor){
      var g = new T.Group();
      g.add(mesh(rbox(2.7, 1.9, 0.12, 0.2, 0.05), glass()));
      g.add(mesh(rbox(2.52, 0.26, 0.03, 0.1, 0.015), enamel(C.slate), 0, 0.72, 0.11));
      [C.amber, C.plum, C.green].forEach(function(c, i){
        g.add(mesh(new T.SphereGeometry(0.05, 20, 14), lit(c, 0.9), -1.08 + i * 0.17, 0.72, 0.15));
      });
      g.add(mesh(rbox(1.0, 0.17, 0.03, 0.06, 0.012), enamel(C.cream), -0.6, 0.3, 0.12));
      g.add(mesh(rbox(1.2, 0.06, 0.02, 0.03, 0.008), matte(C.mid), -0.5, 0.03, 0.11));
      g.add(mesh(rbox(0.9, 0.06, 0.02, 0.03, 0.008), matte(C.mid), -0.65, -0.12, 0.11));
      var btn = mesh(rbox(0.62, 0.22, 0.05, 0.1, 0.02), enamel(C.amber, {emissive:C.amber, emissiveIntensity:0.25}), -0.79, -0.5, 0.13);
      g.add(btn);
      g.add(mesh(rbox(0.85, 0.95, 0.04, 0.1, 0.02), enamel(C.plum, {iridescence:1, iridescenceIOR:1.6}), 0.72, -0.18, 0.12));
      if(cursor){
        var cur = mesh(extrude(poly([[0, 0], [0, -0.3], [0.08, -0.22], [0.15, -0.36], [0.2, -0.33], [0.13, -0.2], [0.23, -0.19]]), 0.03, 0.012),
          enamel(C.cream), -0.5, -0.55, 0.24);
        g.add(cur);
        g.userData.tick = function(t){
          var k = (Math.sin(t * 1.4) + 1) / 2;
          cur.position.x = -0.62 + k * 0.55; cur.position.y = -0.62 + Math.sin(t * 2.8) * 0.04 + k * 0.1;
          btn.material.emissiveIntensity = 0.2 + (1 - k) * 0.55;
        };
      }
      g.scale.setScalar(scale || 1);
      return g;
    }

    var BUILD = {
      'ig-bot': function(){
        var g = new T.Group();
        var sh = rrShape(2.3, 2.3, 0.68); sh.holes.push(rrShape(1.74, 1.74, 0.44));
        g.add(mesh(extrude(sh, 0.34, 0.09), metal(C.amber, {roughness:0.18})));
        g.add(mesh(rbox(1.8, 1.8, 0.1, 0.46, 0.03), glass(), 0, 0, -0.08));
        g.add(mesh(new T.TorusGeometry(0.47, 0.11, 28, 72), metal(C.cream, {roughness:0.12}), 0, 0, 0.1));
        var lens = mesh(new T.SphereGeometry(0.34, 40, 28), glass({color:0x1a1530, iridescence:1, iridescenceIOR:1.8}), 0, 0, 0.08);
        lens.scale.z = 0.45; g.add(lens);
        var dot = mesh(new T.SphereGeometry(0.115, 28, 20), lit(C.plum, 0.8), 0.56, 0.56, 0.12); g.add(dot);
        g.userData.tick = function(t){ dot.material.emissiveIntensity = 0.5 + Math.sin(t * 2.4) * 0.4; };
        return g;
      },
      'tg-bot': function(){
        var w = new T.Group(), p = new T.Group();
        var wingM = enamel(C.plum, {roughness:0.22, iridescence:0.6, iridescenceIOR:1.5});
        var a = mesh(extrude(poly([[1.55, 0], [-1.15, 1.02], [-0.72, 0]]), 0.035, 0.02, true), wingM); a.rotation.x = 0.36; p.add(a);
        var b = mesh(extrude(poly([[1.55, 0], [-0.72, 0], [-1.15, -1.02]]), 0.035, 0.02, true), wingM); b.rotation.x = -0.36; p.add(b);
        var keel = mesh(extrude(poly([[1.55, 0], [-0.72, 0], [-0.98, -0.58]]), 0.03, 0.02, true), metal(C.cream, {roughness:0.16}));
        keel.rotation.x = Math.PI / 2; p.add(keel);
        var dots = [0, 1, 2, 3].map(function(i){
          var d = mesh(new T.SphereGeometry(0.06 - i * 0.01, 14, 10), lit(C.green, 1.1)); p.add(d); return d;
        });
        p.rotation.set(-Math.PI / 2 + 0.42, 0, 0.26); p.position.set(-0.1, 0.1, 0);
        w.add(p);
        w.userData.tick = function(t){
          dots.forEach(function(d, i){
            var k = ((t * 0.9 + i * 0.25) % 1);
            d.position.set(-0.9 - k * 1.1, 0, -0.06); d.scale.setScalar(1 - k * 0.8);
          });
          p.position.y = 0.1 + Math.sin(t * 1.6) * 0.06;
        };
        return w;
      },
      'ai-agent': function(){
        var w = new T.Group(), g = new T.Group();
        g.add(mesh(rbox(2.0, 1.6, 1.05, 0.5, 0.11), enamel(C.cream, {roughness:0.26})));
        g.add(mesh(rbox(1.58, 0.94, 0.08, 0.36, 0.03), glass(), 0, -0.02, 0.6));
        var eyeM = lit(C.amber, 1.3), eyeG = rbox(0.2, 0.3, 0.03, 0.095, 0.012);
        var e1 = mesh(eyeG, eyeM, -0.36, 0.06, 0.67), e2 = mesh(eyeG, eyeM, 0.36, 0.06, 0.67);
        g.add(e1); g.add(e2);
        var smile = mesh(new T.TorusGeometry(0.16, 0.022, 10, 28, Math.PI), lit(C.cream, 0.7), 0, -0.2, 0.67);
        smile.rotation.z = Math.PI; g.add(smile);
        g.add(mesh(new T.CylinderGeometry(0.035, 0.035, 0.4, 16), metal(C.cream), 0, 1.08, 0));
        var tip = mesh(new T.SphereGeometry(0.115, 24, 18), lit(C.plum, 0.9), 0, 1.33, 0); g.add(tip);
        var earG = new T.CylinderGeometry(0.22, 0.22, 0.16, 36), earM = metal(C.plum, {roughness:0.24});
        var r1 = mesh(earG, earM, -1.13, 0, 0); r1.rotation.z = Math.PI / 2; g.add(r1);
        var r2 = mesh(earG, earM, 1.13, 0, 0); r2.rotation.z = Math.PI / 2; g.add(r2);
        g.add(mesh(new T.CylinderGeometry(0.42, 0.52, 0.2, 40), metal(C.mid, {roughness:0.3}), 0, -1.0, 0));
        g.position.y = -0.1; w.add(g);
        w.userData.tick = function(t){
          var b = (t % 3.6) > 3.45 ? 0.12 : 1;               /* кліпає */
          e1.scale.y += (b - e1.scale.y) * 0.5; e2.scale.y = e1.scale.y;
          tip.material.emissiveIntensity = 0.6 + Math.sin(t * 3) * 0.5;
          g.rotation.z = Math.sin(t * 0.9) * 0.04;
        };
        return w;
      },
      'site': function(){ return windowModel(1, true); },
      'site-pro': function(){
        var g = new T.Group(), front;
        [[-0.4, 0.32, -0.6], [0, 0, 0], [0.4, -0.32, 0.6]].forEach(function(p, i){
          var w = windowModel(0.78, i === 2); w.position.set(p[0], p[1], p[2]); g.add(w); if(i === 2) front = w;
        });
        g.userData.tick = function(t){ front.userData.tick(t); };
        return g;
      },
      'tma': function(){
        /* телефон із відкритим застосунком і паперовим літачком Telegram над ним */
        var w = new T.Group(), g = new T.Group();
        g.add(mesh(rbox(1.5, 2.9, 0.18, 0.3, 0.05), enamel(C.slate, {roughness:0.3})));
        g.add(mesh(rbox(1.32, 2.68, 0.04, 0.22, 0.015), glass(), 0, 0, 0.1));
        g.add(mesh(rbox(1.1, 0.16, 0.03, 0.06, 0.012), enamel(C.cream), 0, 0.95, 0.13));
        [0.55, 0.22, -0.11].forEach(function(y, i){
          g.add(mesh(rbox(1.1, 0.26, 0.03, 0.08, 0.012), matte(C.mid), 0, y, 0.13));
          g.add(mesh(new T.SphereGeometry(0.06, 16, 12), lit([C.amber, C.plum, C.green][i], 0.9), -0.42, y, 0.17));
        });
        var btn = mesh(rbox(1.1, 0.3, 0.05, 0.12, 0.02), enamel(C.amber, {emissive:C.amber, emissiveIntensity:0.3}), 0, -0.9, 0.14);
        g.add(btn);
        var planeM = enamel(C.plum, {roughness:0.22, iridescence:0.6, iridescenceIOR:1.5});
        var pl = new T.Group();
        pl.add(mesh(extrude(poly([[0.5, 0], [-0.38, 0.34], [-0.24, 0]]), 0.03, 0.01, true), planeM));
        pl.add(mesh(extrude(poly([[0.5, 0], [-0.24, 0], [-0.38, -0.34]]), 0.03, 0.01, true), planeM));
        pl.position.set(0.62, 1.35, 0.3); pl.rotation.z = 0.5; g.add(pl);
        g.position.y = -0.1; w.add(g);
        w.userData.tick = function(t){
          pl.position.y = 1.35 + Math.sin(t * 1.8) * 0.08; pl.position.x = 0.62 + Math.sin(t * 1.1) * 0.05;
          btn.material.emissiveIntensity = 0.25 + (Math.sin(t * 2.2) + 1) * 0.25;
          g.rotation.y = Math.sin(t * 0.7) * 0.12;
        };
        return w;
      },
      'automation': function(){
        var g = new T.Group();
        var P = [new T.Vector3(-1.05, 0.7, 0), new T.Vector3(1.1, 0.55, 0.2), new T.Vector3(0, -0.85, -0.1)];
        var curve = new T.CatmullRomCurve3(P, true, 'catmullrom', 0.6);
        g.add(mesh(new T.TubeGeometry(curve, 120, 0.04, 14, true), metal(C.cream, {roughness:0.15})));
        var rings = [];
        [C.amber, C.plum, C.cream].forEach(function(c, i){
          g.add(mesh(new T.SphereGeometry(0.32, 40, 28), enamel(c, {roughness:0.2}), P[i].x, P[i].y, P[i].z));
          var r = mesh(new T.TorusGeometry(0.46, 0.022, 10, 60), metal(i === 2 ? C.amber : C.cream), P[i].x, P[i].y, P[i].z);
          r.rotation.set(0.9 + i, 0.4 * i, 0); g.add(r); rings.push(r);
        });
        var p1 = mesh(new T.SphereGeometry(0.09, 18, 14), lit(C.green, 1.4)); g.add(p1);
        var p2 = mesh(new T.SphereGeometry(0.07, 18, 14), lit(C.amber, 1.4)); g.add(p2);
        g.userData.tick = function(t){
          p1.position.copy(curve.getPointAt((t * 0.22) % 1));
          p2.position.copy(curve.getPointAt((t * 0.22 + 0.5) % 1));
          rings.forEach(function(r, i){ r.rotation.x += 0.012 * (i % 2 ? -1 : 1); r.rotation.y += 0.008; });
        };
        return g;
      },
      'support': function(){
        /* дві шестерні з одним модулем: центри на відстані суми ділильних радіусів,
           швидкості обернено пропорційні числу зубів, зуб однієї входить у западину іншої */
        var g = new T.Group(), MOD = 0.1, Z1 = 18, Z2 = 12, D = MOD * (Z1 + Z2) / 2, PHI = -0.66;
        var c1 = [-0.42, 0.3], c2 = [c1[0] + Math.cos(PHI) * D, c1[1] + Math.sin(PHI) * D];
        function gear(z, color, hole, n, r, at, pos){
          var w = new T.Group();
          w.add(mesh(gearGeo(z, MOD, hole, 0.26, n, r, at), metal(color, {roughness:0.24})));
          w.add(mesh(new T.TorusGeometry(hole + 0.05, 0.035, 14, 48), metal(C.cream, {roughness:0.15}), 0, 0, 0.14));
          w.add(mesh(new T.TorusGeometry(hole + 0.05, 0.035, 14, 48), metal(C.cream, {roughness:0.15}), 0, 0, -0.14));
          var axle = mesh(new T.CylinderGeometry(hole * 0.82, hole * 0.82, 0.62, 28), metal(C.mid, {roughness:0.35}));
          axle.rotation.x = Math.PI / 2;
          var hold = new T.Group(); hold.add(w); hold.add(axle); hold.position.set(pos[0], pos[1], 0);
          g.add(hold); return w;
        }
        var big = gear(Z1, C.plum, 0.2, 6, 0.13, 0.5, c1);
        var small = gear(Z2, C.amber, 0.14, 4, 0.085, 0.31, c2);
        g.userData.tick = function(t){
          var a = PHI + t * 0.45;
          big.rotation.z = a;
          small.rotation.z = PHI + Math.PI - Math.PI / Z2 - (a - PHI) * Z1 / Z2;
        };
        g.userData.tick(0);
        return g;
      }
    };
    return {BUILD:BUILD, mat:mat, metal:metal, lit:lit, mesh:mesh, halo:halo, shadow:shadow, C:C};
  }
};
