/* Star Galactic Trivia - the 3D arena (three.js r128 from /vendor, everything built in code, original design).
   One WebGL canvas behind the page: the board is made of real glass slabs that line up with the clickable cells of the
   page, and under it there is a round stage with two team podiums, the robot host, a crowd, light beams and a planet.
   The game (star-medic-jeopardy.html) owns the rules, the clock and the scores; this file only draws:
     SGTStage.sync(state)      after every change of the game state
     SGTStage.cue(name, data)  a moment of the show: pick, suspense, reveal, win, fail, trap, wheel, finale...
   If there is no WebGL (or the computer is too slow for it) nothing here runs and the game keeps its flat board.
   ?gfx=ultra|high|mid|low|off forces a quality; without it the arena starts high, goes to ultra only when the graphics
   card itself says it has time to spare, and lowers itself when frames get slow. */
(function () {
  'use strict';
  const params = new URLSearchParams(location.search);
  const FORCED = params.get('gfx');
  const MANUAL = params.get('clock') === 'manual'; // tests move the clock by hand with SGTStage.step(seconds)
  const noop = () => {};
  const api = (window.SGTStage = { on: false, tier: null, sync: noop, cue: noop, step: noop, info: () => null, why: null });
  if (FORCED === 'off') { api.why = 'forced off'; return; }

  // Only the platform's "Reduce motion" switch calms the arena, never the computer's own setting (_bridge/motion.js).
  const calm = () => window.ECYRMotion.less();
  api.calm = calm;

  const TIERS = {
    // px: how many pixels the scene is drawn with; ss: how far past the screen's own size it may go; ms: samples on every edge
    ultra: { px: 4.6e6, ss: 1.5, ms: 4, mirror: 0.5, shadow: 2048, crowd: 300, beams: 10, levels: 5, stars: 1400, motes: 260 },
    high: { px: 2.5e6, ss: 1, ms: 4, mirror: 0.5, shadow: 2048, crowd: 300, beams: 10, levels: 5, stars: 1400, motes: 220 },
    mid: { px: 1.5e6, ss: 1, ms: 2, mirror: 0.34, shadow: 1024, crowd: 180, beams: 8, levels: 4, stars: 900, motes: 120 },
    low: { px: 0.85e6, ss: 1, ms: 0, mirror: 0, shadow: 0, crowd: 90, beams: 5, levels: 3, stars: 500, motes: 0 }
  };
  const ORDER = ['ultra', 'high', 'mid', 'low'];
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  function pickTier() {
    if (TIERS[FORCED]) return FORCED;
    let saved = '';
    try { saved = localStorage.getItem('sgt:gfx') || ''; } catch (e) { /* ignore */ }
    const [name, when] = saved.split(':'), days = (Date.now() - Number(when || 0)) / 864e5; // a slow day is not held against the computer forever
    if (name === 'off' && days < 7) return 'low'; // it was too slow once: the lightest arena gets another chance, and turns itself off again if it must
    if (TIERS[name] && days < 7) return name;
    const phone = Math.min(screen.width, screen.height) < 820 && navigator.maxTouchPoints > 0;
    return phone || (navigator.hardwareConcurrency || 8) <= 4 ? 'mid' : 'high';
  }
  function glOk() {
    try {
      const c = document.createElement('canvas'), gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: false });
      if (!gl) return 'no webgl2';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
      const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
      if (!FORCED && /swiftshader|llvmpipe|software|basic render/i.test(name)) return 'software renderer';
      return '';
    } catch (e) { return String(e); }
  }

  let tierName = pickTier(), rebuilt = 0;
  const bad = glOk();
  if (bad) { api.why = bad; return; }

  // three.js is only needed here: it loads after the cover is on screen.
  let tries = 0;
  function load() {
    if (window.THREE) return boot();
    const s = document.createElement('script');
    s.src = '/vendor/three.min.js'; s.async = true;
    s.onload = boot; s.onerror = () => { s.remove(); api.why = 'three.js did not load'; if (++tries < 4) setTimeout(load, tries * 1500); };
    document.head.appendChild(s);
  }
  if (document.readyState === 'complete') load(); else addEventListener('load', load);

  function boot() {
    const fonts = document.fonts && document.fonts.load
      ? Promise.race([Promise.all([document.fonts.load("900 48px Orbitron", '$100'), document.fonts.load("700 48px Rajdhani", 'A')]).catch(noop), new Promise((r) => setTimeout(r, 2500))])
      : Promise.resolve();
    fonts.then(() => {
      try { arena(); } catch (e) { console.error('[sgt] 3D arena failed to start', e); api.why = 'setup: ' + (e && e.message); document.body.classList.remove('sgt3d', 'sgt-away'); }
    });
  }

  function arena() {
    const T = window.THREE;
    const V = (x, y, z) => new T.Vector3(x, y, z);
    const lin = (hex, k) => new T.Color(hex).convertSRGBToLinear().multiplyScalar(k == null ? 1 : k);
    const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
    const mix = (a, b, k) => a + (b - a) * k;
    const E = {
      lin: (x) => x,
      out: (x) => 1 - Math.pow(1 - x, 3),
      in: (x) => x * x * x,
      io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
      back: (x) => { const c = 1.55; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }
    };
    // seeded random: the arena looks the same every time
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

    let tier = TIERS[tierName];
    const canvas = document.createElement('canvas');
    canvas.id = 'sgt-3d'; canvas.setAttribute('aria-hidden', 'true');
    const renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false });
    renderer.outputEncoding = T.LinearEncoding; renderer.toneMapping = T.NoToneMapping;
    renderer.autoClear = true; renderer.setClearColor(0x02030a, 1);
    renderer.info.autoReset = false;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; // (once a frame, not once more for the reflection)
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(40, 16 / 9, 0.5, 400);
    const uT = { value: 0 }; // seconds, shared by every shader

    // ------------------------------------------------------------------ places
    const BOARD_Y = 16, BOARD_Z = -6, HOME_D = 14, FOV = 40, TAN = Math.tan((FOV / 2) * Math.PI / 180);
    const PODIUM_X = 7.5, PODIUM_Z = 1.2;
    const TEAM_HEX = ['#45a6ff', '#c06bff'];

    // ------------------------------------------------------------------ helpers
    /** Joins [geometry, matrix?, r,g,b?] into one draw call. */
    function merge(parts) {
      const pos = [], nor = [], uv = [], col = [];
      const v = V(), n = V(), nm = new T.Matrix3();
      parts.forEach(([g0, m, c]) => {
        const g = g0.index ? g0.toNonIndexed() : g0;
        const p = g.attributes.position, q = g.attributes.normal, w = g.attributes.uv;
        if (m) nm.getNormalMatrix(m);
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i); n.fromBufferAttribute(q, i);
          if (m) { v.applyMatrix4(m); n.applyMatrix3(nm).normalize(); }
          pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z);
          uv.push(w ? w.getX(i) : 0, w ? w.getY(i) : 0);
          const k = c || [1, 1, 1]; col.push(k[0], k[1], k[2]);
        }
      });
      const out = new T.BufferGeometry();
      out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      return out;
    }
    const at = (x, y, z, rx, ry, rz, sx, sy, sz) => new T.Matrix4().compose(V(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), V(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz));
    function roundRect(w, h, r) {
      const s = new T.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      return s;
    }
    function slab(w, h, r, d, b) {
      const g = new T.ExtrudeGeometry(roundRect(w - 2 * b, h - 2 * b, Math.max(0.01, r - b)), { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 10 });
      g.translate(0, 0, -d + b); return g; // front face at z = 0
    }
    function canvasTex(w, h, draw) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d'); if (draw) draw(g, w, h);
      const t = new T.CanvasTexture(c); t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter;
      t.g = g; return t;
    }
    const NOISE = `
      float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+7.1; a*=.5; } return s; }`;
    // What shiny surfaces "see": deep blue room, a cyan and a violet light panel, a warm strip near the horizon.
    const ROOM = `
      vec3 room(vec3 d){
        vec3 c=mix(vec3(.010,.014,.05),vec3(.03,.05,.17),smoothstep(-.2,.9,d.y));
        c+=vec3(.25,.75,1.5)*smoothstep(.10,.0,abs(d.y-.55-.25*d.x))*smoothstep(.9,.1,abs(d.x+.25));
        c+=vec3(.9,.35,1.5)*smoothstep(.08,.0,abs(d.y-.25+.4*d.x))*smoothstep(1.,.2,abs(d.x-.45));
        c+=vec3(1.6,.75,.18)*smoothstep(.05,.0,abs(d.y+.08))*.55;
        return c; }`;

    // ------------------------------------------------------------------ sky, stars, planet
    const PIN = new T.PlaneGeometry(2, 2), pinCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const pinScene = new T.Scene(), pin = new T.Mesh(PIN, null); pin.frustumCulled = false; pinScene.add(pin);
    function pass(mat, target) { pin.material = mat; renderer.setRenderTarget(target || null); renderer.render(pinScene, pinCam); }
    const FULL_VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

    const skyRT = new T.WebGLRenderTarget(2048, 1024, { type: T.HalfFloatType, depthBuffer: false, wrapS: T.RepeatWrapping });
    {
      const m = new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: FULL_VS, fragmentShader: `varying vec2 vUv; ${NOISE}
        void main(){
          float a=vUv.x*6.28318, b=(vUv.y-.5)*3.14159; vec3 d=vec3(cos(b)*sin(a),sin(b),cos(b)*cos(a));
          vec3 q=vec3(fbm(d*2.1+3.),fbm(d*2.1+11.),fbm(d*2.1+23.));
          float n=fbm(d*2.6+q*1.9), m=fbm(d*4.7-q*1.4+5.), dust=smoothstep(.38,.72,fbm(d*3.4+q*2.4+40.));
          vec3 c=vec3(.004,.007,.028);
          c+=vec3(.10,.05,.42)*pow(smoothstep(.36,.82,n),1.6)*1.25;
          c+=vec3(.02,.20,.50)*pow(smoothstep(.42,.86,m),1.8)*1.15;
          c+=vec3(.55,.12,.42)*pow(smoothstep(.55,.92,n*m*2.1),2.2)*.7;
          c+=vec3(.75,.36,.10)*pow(smoothstep(.80,1.25,q.x*q.y*2.6),2.)*.10;
          c*=mix(.78,.24,dust);
          gl_FragColor=vec4(c,1.); }` });
      pass(m, skyRT); m.dispose(); renderer.setRenderTarget(null);
    }
    const mood = { tint: new T.Color(0, 0, 0), k: 0 }; // colour wash of the whole room (red in a trap, gold in a win)
    const uMood = { value: V(0, 0, 0) };
    const sky = new T.Mesh(new T.SphereGeometry(180, 40, 24), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, uniforms: { tSky: { value: skyRT.texture }, uMood },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vUv; uniform sampler2D tSky; uniform vec3 uMood; void main(){ vec3 c=texture2D(tSky,vUv).rgb; float l=dot(c,vec3(.33)); gl_FragColor=vec4(c*1.15+uMood*(l*1.4+.012),1.); }'
    }));
    sky.renderOrder = -10; scene.add(sky);

    const dotTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    const uPx = { value: 1 };
    let stars;
    {
      const N = TIERS.high.stars, p = [], s = [];
      for (let i = 0; i < N; i++) {
        const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y);
        p.push(Math.cos(a) * r * 150, y * 150, Math.sin(a) * r * 150);
        s.push(0.5 + Math.pow(rnd(), 6) * 2.6, rnd() * 6.28, rnd());
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(s, 3));
      stars = new T.Points(g, new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT, uPx, tDot: { value: dotTex } },
        vertexShader: `attribute vec3 aS; uniform float uT,uPx; varying vec3 vC; void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          float tw=.62+.38*sin(uT*(.6+aS.z*1.8)+aS.y); gl_PointSize=(1.6+aS.x*2.3)*uPx; vC=mix(vec3(.55,.75,1.),vec3(1.,.86,.66),step(.72,aS.z))*tw*(.4+aS.x*.75); }`,
        fragmentShader: 'uniform sampler2D tDot; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*texture2D(tDot,gl_PointCoord).a,1.); }'
      }));
      stars.renderOrder = -9; scene.add(stars);
    }

    const planet = new T.Group();
    {
      const sun = V(-0.62, 0.45, 0.64).normalize();
      const ball = new T.Mesh(new T.SphereGeometry(10, 64, 40), new T.ShaderMaterial({
        uniforms: { uT, sun: { value: sun } },
        vertexShader: 'varying vec3 vN,vP,vW; void main(){ vP=position/10.; vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: `varying vec3 vN,vP,vW; uniform vec3 sun; uniform float uT; ${NOISE}
          void main(){ vec3 p=vP; float a=uT*.012; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;
            float w=fbm(p*vec3(2.2,5.,2.2)); float b=p.y*7.+w*2.4; float s=fbm(vec3(b,p.x*1.3,p.z*1.3));
            vec3 c=mix(vec3(.10,.09,.42),vec3(.16,.42,.86),smoothstep(.3,.7,s)); c=mix(c,vec3(.95,.62,.72),smoothstep(.55,.85,sin(b*1.3)*.5+.5)*.55*w*1.6);
            vec3 n=normalize(vN), v=normalize(cameraPosition-vW); float l=smoothstep(-.12,.95,dot(n,sun));
            float f=pow(1.-max(dot(n,v),0.),3.); c=c*(l*1.35+.015)+vec3(.25,.6,1.5)*f*(l*1.5+.08);
            gl_FragColor=vec4(c,1.); }`
      }));
      const air = new T.Mesh(new T.SphereGeometry(10.9, 48, 32), new T.ShaderMaterial({
        side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { sun: { value: sun } },
        vertexShader: 'varying vec3 vN,vW; void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: 'varying vec3 vN,vW; uniform vec3 sun; void main(){ vec3 v=normalize(vW-cameraPosition); float f=pow(max(dot(normalize(vN),v),0.),5.); float l=smoothstep(-.3,.8,dot(normalize(vN),sun)); gl_FragColor=vec4(vec3(.2,.5,1.4)*f*l*7.,1.); }'
      }));
      const rg = new T.RingGeometry(13, 21, 128, 1);
      const ring = new T.Mesh(rg, new T.ShaderMaterial({
        side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: { sun: { value: sun } },
        vertexShader: 'varying vec3 vL,vW; void main(){ vL=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: `varying vec3 vL,vW; ${NOISE} void main(){ float r=length(vL.xy), k=(r-13.)/8.; float b=vn(vec3(r*3.4,0.,0.))*.6+vn(vec3(r*11.,3.,0.))*.4;
          float a=smoothstep(0.,.06,k)*smoothstep(1.,.8,k)*(.25+.75*smoothstep(.32,.62,b))*(1.-.85*smoothstep(.03,.0,abs(k-.62)));
          vec3 c=mix(vec3(.55,.40,.75),vec3(1.,.78,.45),b); gl_FragColor=vec4(c*1.05,a*.85); }`
      }));
      ring.rotation.x = -1.22;
      planet.add(ball, air, ring); planet.rotation.set(0.1, 0, -0.32); planet.position.set(27, 24, -92); planet.scale.setScalar(1.15); scene.add(planet);
      const moon = new T.Mesh(new T.SphereGeometry(2.6, 32, 20), ball.material); moon.position.set(-34, 30, -80); scene.add(moon);
    }

    // ------------------------------------------------------------------ light for the solid things
    {
      const s = new T.Scene(), box = new T.BoxGeometry(1, 1, 1);
      const add = (hex, k, x, y, z, w, h, d) => { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: lin(hex, k), side: T.DoubleSide })); m.position.set(x, y, z); m.scale.set(w, h, d); s.add(m); };
      add('#0a1240', 0.6, 0, 0, 0, 40, 40, 40);
      add('#bfe6ff', 7, 0, 12, 4, 9, 0.4, 5); add('#35d6ff', 6, -13, 4, 2, 0.4, 7, 6); add('#a24bff', 6, 13, 4, 0, 0.4, 8, 6);
      add('#ffb040', 6, 0, -3, -13, 12, 1, 0.4); add('#ffffff', 8, 6, 8, 13, 5, 3, 0.4); add('#3b6cff', 3, -5, 1, 14, 8, 4, 0.4);
      const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, 0.02).texture; pm.dispose();
    }
    const key = new T.DirectionalLight(0xffffff, 1.05); key.position.set(4, 14, 12); key.color.copy(lin('#dcecff')); scene.add(key);
    { const c = key.shadow.camera; c.left = -13; c.right = 13; c.top = 11; c.bottom = -9; c.near = 2; c.far = 40; key.shadow.bias = -0.0005; key.shadow.normalBias = 0.035; key.shadow.radius = 2.2; key.target.position.set(0, 2, 0); scene.add(key.target); }
    const wash = new T.PointLight(0xffffff, 0, 26, 2); wash.position.set(0, 6, 4); scene.add(wash);

    // ------------------------------------------------------------------ board: 25 glass slabs in one draw call
    const VALUES = [100, 200, 300, 400, 500];
    const atlas = canvasTex(1024, 1024);
    function drawAtlas() {
      const g = atlas.g; g.clearRect(0, 0, 1024, 1024); g.textAlign = 'center'; g.textBaseline = 'middle';
      VALUES.forEach((v, i) => {
        const x = (i % 2) * 512 + 256, y = Math.floor(i / 2) * 256 + 136;
        g.font = "900 128px Orbitron, 'Arial Black', sans-serif"; g.fillStyle = '#fff'; g.fillText('$' + v, x, y, 490);
      });
      atlas.needsUpdate = true;
    }
    drawAtlas();
    const TILE_FS = `
      varying vec3 vL,vN,vW,vNw; varying vec4 vS; varying vec3 vV;
      uniform sampler2D tMap; uniform vec2 uHalf; uniform float uR,uT,uSweep,uHead,uAspect; ${ROOM}
      float sd(vec2 p, vec2 b, float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
      float num(vec2 p, float idx){
        vec2 u; if(uHead>.5){ u=p/uHalf*.5+.5; } else {
          vec2 q=p/(uHalf.y*vec2(3.1,1.55))+.5; if(q.x<.01||q.x>.99||q.y<.02||q.y>.98) return 0.;
          float c=mod(floor(idx+.5),2.), r=floor(floor(idx+.5)/2.); u=vec2((c+q.x)*.5,1.-(r+1.-q.y)*.25); }
        return texture2D(tMap,u).a; }
      void main(){
        vec3 n=normalize(vNw), v=normalize(cameraPosition-vW); float front=smoothstep(.75,.98,abs(vN.z)); float sg=vN.z<-.5?-1.:1.; vec3 L=vec3(vL.x*sg,vL.yz);
        float used=vS.y, glow=vS.z; float d=-sd(L.xy,uHalf,uR); vec2 uv=L.xy/uHalf;
        vec3 deep=uHead>.5?vec3(.075,.028,.30):vec3(.012,.055,.36), dark=uHead>.5?vec3(.03,.012,.13):vec3(.010,.014,.12);
        vec3 line=uHead>.5?vec3(.85,.42,1.7):vec3(.22,.85,1.75);
        vec3 c=mix(dark,deep,smoothstep(-1.1,1.,uv.y+.35*uv.x));
        c+=line*.115*exp(-d*3.4);                                  // light held inside the glass
        vec2 par=vec2(vV.x*sg,vV.y)/max(.35,abs(vV.z));                              // seen through: layers slide against each other
        vec2 hx=L.xy*2.6-par*.55; float grid=smoothstep(.93,1.,max(abs(fract(hx.x)-.5),abs(fract(hx.y+.5*floor(hx.x))-.5))*2.);
        c+=line*grid*.045;
        float sh=num(L.xy-par*.16+vec2(-.03,.045),vS.x), m=num(L.xy-par*.05,vS.x);
        c*=1.-.65*sh*(1.-used);
        float gy=clamp(uv.y*1.25*.5+.5,0.,1.);
        vec3 gold=mix(vec3(1.25,.50,.045),vec3(1.7,1.18,.42),smoothstep(.22,.62,gy)); gold=mix(gold,vec3(2.1,1.9,1.35),smoothstep(.70,.78,gy)*.32);
        float sw=smoothstep(.55,.0,abs(vW.x+vW.y*.55-uSweep)); 
        c=mix(c,gold*(1.+sw*.45+min(glow,1.)*.35),m*(1.-used));
        c+=line*sw*.16*(1.-used);
        float f=pow(1.-max(dot(n,v),0.),4.); vec3 rf=room(reflect(-v,n)); c+=rf*(.07+.75*f)*(1.-used*.8);
        float edge=smoothstep(.024,.0,abs(d-.050))+.30*smoothstep(.11,.0,abs(d-.050));
        c+=line*edge*(1.0+min(glow,1.2)*1.3)*mix(1.,.10,used);
        vec3 side=dark*1.6+line*(.24+min(glow,1.)*.6)+rf*.45; c=mix(side,c,front);
        c+=vec3(.55,1.05,1.7)*glow*.10;
        float a=mix(.93,1.,1.-front); if(used>.5){ c=c*.20+vec3(.004,.008,.028); c+=vec3(.10,.17,.34)*m*.42; a=.74; }
        c*=vS.w; gl_FragColor=vec4(c,a); }`;
    const TILE_VS = `attribute vec4 aS; varying vec3 vL,vN,vW,vNw,vV; varying vec4 vS;
      void main(){ vL=position; vN=normal; vS=aS; mat4 mm=modelMatrix;
        #ifdef USE_INSTANCING
          mm=modelMatrix*instanceMatrix;
        #endif
        vec4 w=mm*vec4(position,1.); vW=w.xyz; mat3 r=mat3(normalize(mm[0].xyz),normalize(mm[1].xyz),normalize(mm[2].xyz));
        vNw=r*normal; vV=normalize(cameraPosition-w.xyz)*r; gl_Position=projectionMatrix*viewMatrix*w; }`;
    const uSweep = { value: -40 };
    const tileU = { tMap: { value: atlas }, uHalf: { value: new T.Vector2(1.7, 0.7) }, uR: { value: 0.16 }, uT, uSweep, uHead: { value: 0 }, uAspect: { value: 1 } };
    const tileMat = new T.ShaderMaterial({ transparent: true, uniforms: tileU, vertexShader: TILE_VS, fragmentShader: TILE_FS });
    const tileState = new T.InstancedBufferAttribute(new Float32Array(25 * 4), 4); tileState.setUsage(T.DynamicDrawUsage);
    let tilesMesh = null;
    const tiles = []; // { id, cat, value, used, home, hover, glow, dim, show, fly, deal }
    for (let i = 0; i < 25; i++) tiles.push({ i, id: null, value: 100, used: false, sock: 0, home: V(0, BOARD_Y, BOARD_Z), hover: 0, over: false, glow: 0, dim: 1, fly: null, dealAt: -1, ph: rnd() * 6.28, pos: V(), q: new T.Quaternion(), s: 1 });
    const heads = [];
    for (let i = 0; i < 5; i++) {
      const tex = canvasTex(1024, 160);
      const m = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({ transparent: true, vertexShader: TILE_VS, fragmentShader: TILE_FS, uniforms: { tMap: { value: tex }, uHalf: { value: new T.Vector2(1.7, 0.25) }, uR: { value: 0.12 }, uT, uSweep, uHead: { value: 1 }, uAspect: { value: 1 } } }));
      m.frustumCulled = false; scene.add(m); heads.push({ mesh: m, tex, text: null, home: V(), size: '' });
    }
    function drawHead(h, text, w, hh) {
      // canvas keeps the header's own proportions, so letters are never stretched
      const c = h.tex.image, H = 192, W = Math.max(64, Math.round(H * w / hh)); c.width = Math.min(2048, W); c.height = H;
      const g = h.tex.g; g.setTransform(c.width / W, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
      const T1 = String(text || '').toUpperCase(); let size = 74, lines = [T1];
      const fit = () => { g.font = `700 ${size}px Orbitron, 'Arial Black', sans-serif`; return Math.max.apply(null, lines.map((l) => g.measureText(l).width)); };
      if (fit() > W * 0.92) {
        const ws = T1.split(' ');
        if (ws.length > 1) { let best = null; for (let k = 1; k < ws.length; k++) { const a = ws.slice(0, k).join(' '), b = ws.slice(k).join(' '), m = Math.max(a.length, b.length); if (!best || m < best.m) best = { m, l: [a, b] }; } lines = best.l; size = 68; }
        while (fit() > W * 0.93 && size > 24) size -= 3;
      }
      const lh = size * 1.12; lines.forEach((l, k) => g.fillText(l, W / 2, H / 2 + 5 + (k - (lines.length - 1) / 2) * lh));
      h.tex.dispose(); h.tex.needsUpdate = true;
    }

    /** Puts every slab exactly over its clickable cell of the page. */
    let laid = '';
    function layout(force) {
      const W = innerWidth, H = innerHeight, k = (2 * HOME_D * TAN) / H;
      const cells = document.querySelectorAll('[data-cell]'), cats = document.querySelectorAll('[data-cat]');
      if (cells.length !== 25 || !cats.length) return false;
      const b0 = cells[0].getBoundingClientRect(); if (b0.width < 4 || b0.height < 4) return false;
      const c0 = cats[0].getBoundingClientRect();
      const sig = [W, H, b0.left, b0.top, b0.width, b0.height, c0.top, c0.height, Array.prototype.map.call(cats, (c) => c.textContent).join('|')].join();
      if (sig === laid && !force) return true; laid = sig;
      const w = b0.width * k, h = b0.height * k;
      if (!tilesMesh || Math.abs(tileU.uHalf.value.x * 2 - w) > 0.002 || Math.abs(tileU.uHalf.value.y * 2 - h) > 0.002) {
        const g = slab(w, h, Math.min(0.16, h * 0.18), 0.42, 0.035); g.setAttribute('aS', tileState);
        if (tilesMesh) { tilesMesh.geometry.dispose(); tilesMesh.geometry = g; } else {
          tilesMesh = new T.InstancedMesh(g, tileMat, 25); tilesMesh.frustumCulled = false; tilesMesh.instanceMatrix.setUsage(T.DynamicDrawUsage); scene.add(tilesMesh);
        }
        tileU.uHalf.value.set(w / 2, h / 2); tileU.uR.value = Math.min(0.16, h * 0.18);
      }
      cells.forEach((el, i) => { const r = el.getBoundingClientRect(); tiles[i].id = el.getAttribute('data-cell'); tiles[i].home.set((r.left + r.width / 2 - W / 2) * k, BOARD_Y - (r.top + r.height / 2 - H / 2) * k, BOARD_Z); });
      cats.forEach((el, i) => {
        const r = el.getBoundingClientRect(), hh = heads[i]; if (!hh) return; const hw = r.width * k, hy = r.height * k;
        hh.home.set((r.left + r.width / 2 - W / 2) * k, BOARD_Y - (r.top + r.height / 2 - H / 2) * k, BOARD_Z);
        const size = hw.toFixed(3) + 'x' + hy.toFixed(3);
        if (size !== hh.size) { hh.size = size; hh.mesh.geometry.dispose(); const g = slab(hw, hy, Math.min(0.12, hy * 0.3), 0.3, 0.03); const n = g.attributes.position.count, a = new Float32Array(n * 4); for (let j = 0; j < n; j++) { a[j * 4 + 2] = 0; a[j * 4 + 3] = 1; } g.setAttribute('aS', new T.BufferAttribute(a, 4)); hh.mesh.geometry = g; hh.mesh.material.uniforms.uHalf.value.set(hw / 2, hy / 2); hh.mesh.material.uniforms.uR.value = Math.min(0.12, hy * 0.3); }
        hh.text = el.textContent.trim(); drawHead(hh, hh.text, hw, hy);
      });
      return true;
    }

    // ------------------------------------------------------------------ stage floor (its light ring is the clock)
    let mirrorRT = null, softA = null, softB = null; // the stage upside down, and twice blurred: the floor is polished, not a mirror
    const clock = { n: 30, left: 30, shown: 30, on: 0, hot: 0 };
    const floorU = { uT, uMood, tMir: { value: null }, tSoft: { value: null }, uMirOn: { value: 0 }, uMat: { value: new T.Matrix4() }, uN: { value: 30 }, uLeft: { value: 30 }, uClock: { value: 0 }, uHot: { value: 0 }, uPulse: { value: 99 }, uPulseC: { value: V(0.3, 1.1, 2) }, uTurn: { value: 0 }, uPower: { value: 1 },
      uPool: { value: [0, 1, 2, 3, 4, 5].map(() => V()) }, uPoolC: { value: [0, 1, 2, 3, 4, 5].map(() => V()) }, uDark: { value: [0, 1, 2, 3].map(() => new T.Vector4(0, 0, 1, 0)) } };
    const floor = new T.Mesh(new T.PlaneGeometry(90, 70), new T.ShaderMaterial({
      uniforms: floorU,
      vertexShader: 'varying vec3 vW; varying vec4 vM; uniform mat4 uMat; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vM=uMat*w; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vW; varying vec4 vM; uniform sampler2D tMir,tSoft; uniform float uMirOn,uT,uN,uLeft,uClock,uHot,uPulse,uTurn,uPower; uniform vec3 uPulseC,uMood; uniform vec3 uPool[6]; uniform vec3 uPoolC[6]; uniform vec4 uDark[4]; ${NOISE} ${ROOM}
        float hexd(vec2 p){ p=abs(p); return max(dot(p,vec2(.5,.8660254)),p.x); }
        vec2 hexc(vec2 p){ vec2 s=vec2(1.,1.7320508); vec2 a=mod(p,s)-s*.5, b=mod(p-s*.5,s)-s*.5; return dot(a,a)<dot(b,b)?a:b; }
        // thinner than a pixel, a line would break into steps: it is drawn a pixel wide and that much dimmer
        float band(float r,float a,float w){ float q=max(w,fwidth(r)*1.35); return smoothstep(q,q*.45,abs(r-a))*min(1.,w/q); }
        float blob(vec2 p,vec2 c,vec2 s){ vec2 q=(p-c)/s; return exp(-dot(q,q)); }
        void main(){
          vec2 p=vW.xz-vec2(0.,-1.); float r=length(p), a=atan(p.x,p.y); vec3 v=normalize(cameraPosition-vW);
          float dist=length(cameraPosition-vW); float fade=exp(-max(0.,dist-20.)*.055);
          vec3 c=vec3(.0035,.005,.018); vec2 h=hexc(p*1.15); float he=hexd(h);
          float inside=smoothstep(6.6,6.5,r);
          float hw=length(fwidth(p))*.62; float ln=smoothstep(.455-hw,.495,he)*min(1.,.05/(hw+.03))*exp(-dist*.02);
          c+=vec3(.05,.16,.42)*ln*(.16+.35*inside)*uPower;
          vec2 hc=p*1.15-h; float cell=h31(vec3(floor(vec2(hc.x*2.,hc.y/.8660254)+.5),1.)); c+=vec3(.02,.08,.26)*step(.86,cell)*(.5+.5*sin(uT*1.7+cell*60.))*inside*.7*smoothstep(.49,.44,he);
          float fr=pow(1.-max(v.y,0.),3.);
          if(uMirOn>.5){ vec2 u=vM.xy/vM.w; vec2 b=vec2(.0011,.0019); vec3 m=(texture2D(tMir,u+b).rgb+texture2D(tMir,u-b).rgb+texture2D(tMir,u+vec2(b.x,-b.y)).rgb+texture2D(tMir,u+vec2(-b.x,b.y)).rgb)*.25; m=mix(m,texture2D(tSoft,u).rgb,clamp(.42+dist*.016,0.,.88));
            c+=min(m,vec3(3.))*(.16+.6*fr)*(.7+.3*inside); } else c+=room(reflect(-v,vec3(0.,1.,0.)))*(.05+.4*fr);
          // decks and trims
          c+=vec3(.12,.55,1.25)*band(r,1.55,.05)*uPower; c+=vec3(.12,.55,1.25)*band(r,3.7,.035)*.8*uPower;
          float aw=fwidth(r)/max(r,.2); float dw=max(.02,aw*2.2); float dash=smoothstep(.42-dw,.42+dw,abs(fract(a*12./6.28318+uT*.03)-.5)); c+=vec3(.4,.14,1.)*band(r,4.35,.05)*(1.-dash)*uPower*.9;
          // the clock: one lamp for each second, it empties from the front to the back on both sides
          float n=max(uN,1.), fa=(3.14159-abs(a))/3.14159, sa=a/6.28318*n; float sw=max(.04,aw*n*.16); float seg=smoothstep(.46+sw,.46-sw,abs(fract(sa)-.5));
          float id=floor(sa+n*.5), frac=(id+.5)/n; float lit=smoothstep(-.3,.3,uLeft-(frac*n));
          vec3 amber=mix(vec3(2.4,1.02,.12),vec3(3.,.10,.05),uHot); float beat=1.+uHot*.55*sin(uT*9.);
          float ringb=band(r,5.45,.24); vec3 idle=vec3(1.5,.62,.08)*(.35+.65*smoothstep(.6,1.,sin(a*3.-uT*1.2)));
          c+=ringb*seg*mix(idle*uPower,amber*beat*(.06+.94*lit),uClock);
          c+=vec3(.12,.6,1.3)*(band(r,5.05,.03)+band(r,5.86,.03))*uPower;
          c+=mix(vec3(1.2,.5,.08),amber,uClock)*exp(-abs(r-5.45)*1.9)*.10*uPower;
          // glow of the projector and rings that run outwards on every hit
          c+=vec3(.10,.42,.95)*exp(-r*r*.35)*.55*uPower;
          float pr=uPulse*11.; c+=uPulseC*smoothstep(1.3,0.,abs(r-pr))*exp(-uPulse*2.6)*1.3;
          // light of the team that plays
          c+=vec3(.08,.36,1.1)*exp(-length(vW.xz-vec2(-7.5,1.2))*1.05)*(1.-uTurn)*1.1; c+=vec3(.50,.12,1.15)*exp(-length(vW.xz-vec2(7.5,1.2))*1.05)*uTurn*1.1;
          c+=uMood*(.02+.10*fr+.25*ln);
          // where the beams land, and the dark under everything that stands or floats
          for(int i=0;i<6;i++){ vec2 q=vW.xz-uPool[i].xy; c+=uPoolC[i]*exp(-dot(q,q)*.55)*uPool[i].z*(.30+.55*fr); }
          float occ=1.; for(int i=0;i<4;i++){ occ*=1.-uDark[i].w*blob(vW.xz,uDark[i].xy,vec2(uDark[i].z)); } c*=occ;
          c*=mix(.42,1.,smoothstep(11.,5.5,r)); c*=fade; gl_FragColor=vec4(c,1.); }`
    }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -10); scene.add(floor);
    const shade = new T.Mesh(new T.PlaneGeometry(26, 17), new T.ShadowMaterial({ opacity: 0.55, depthWrite: false })); // the shadows that fall on it
    shade.rotation.x = -Math.PI / 2; shade.position.set(0, 0.015, -1); shade.receiveShadow = true; shade.renderOrder = 1; scene.add(shade);
    const mcam = new T.PerspectiveCamera();
    function renderMirror() {
      const e = camera.matrixWorld.elements, p = V().setFromMatrixPosition(camera.matrixWorld);
      const f = V(-e[8], -e[9], -e[10]), u = V(e[4], e[5], e[6]);
      mcam.position.set(p.x, -p.y, p.z); mcam.up.set(u.x, -u.y, u.z); mcam.lookAt(p.x + f.x, -(p.y + f.y), p.z + f.z);
      mcam.projectionMatrix.copy(camera.projectionMatrix); mcam.updateMatrixWorld(); mcam.matrixWorldInverse.copy(mcam.matrixWorld).invert();
      floorU.uMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
      floor.visible = false; const sv = shade.visible; shade.visible = false; renderer.setRenderTarget(mirrorRT); renderer.render(scene, mcam); floor.visible = true; shade.visible = sv;
      const soft = (from, to) => { thr.uniforms.t.value = from.texture; thr.uniforms.first.value = 0; thr.uniforms.px.value.set(1 / from.width, 1 / from.height); pass(thr, to); }; soft(mirrorRT, softA); soft(softA, softB); soft(softB, softA);
    }

    // ------------------------------------------------------------------ podiums
    // brushed metal: fine streaks and a few worn spots in the roughness (green channel), the same on both sides of the seam
    function brushed(lo, hi, rx, ry) {
      const S = 256, t = canvasTex(S, S, (g) => {
        const im = g.createImageData(S, S), d = im.data;
        for (let y = 0; y < S; y++) { const row = rnd(); let v = rnd(); for (let x = 0; x < S; x++) { if (rnd() < 0.035) v = rnd(); const wear = 0.5 + 0.5 * Math.sin(x / S * 6.2832 * 2 + 1.3) * Math.sin(y / S * 6.2832 * 3); const k = (lo + (hi - lo) * (row * 0.45 + v * 0.35 + wear * 0.2)) * 255, i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = k; d[i + 3] = 255; } }
        g.putImageData(im, 0, 0);
      });
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); return t;
    }
    const metal = new T.MeshStandardMaterial({ color: lin('#2b2a63'), metalness: 0.9, roughness: 0.62, roughnessMap: brushed(0.34, 0.86, 3, 1), envMapIntensity: 1.3, vertexColors: true });
    const gold = new T.MeshStandardMaterial({ color: lin('#ffc23a'), metalness: 1, roughness: 0.42, roughnessMap: brushed(0.3, 0.78, 2, 1), envMapIntensity: 1.75, emissive: lin('#ff9a10', 0.3) });
    const glowMat = (hex, k) => new T.MeshBasicMaterial({ color: lin(hex, k) });
    function starShape(R, r) { const s = new T.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } s.closePath(); return s; }
    const starGeo = (R, d) => { const g = new T.ExtrudeGeometry(starShape(R, R * 0.46), { depth: d, bevelEnabled: true, bevelThickness: d * 0.6, bevelSize: R * 0.09, bevelSegments: 3 }); g.translate(0, 0, -d / 2); return g; };
    const O = Math.PI / 8, cyl = (a, b, h, n, open) => new T.CylinderGeometry(a, b, h, n || 8, 1, !!open);
    const podiumGeo = merge([
      [cyl(1.62, 1.78, 0.28), at(0, 0.14, 0, 0, O), [0.75, 0.75, 0.9]], [cyl(1.36, 1.6, 0.26), at(0, 0.43, 0, 0, O)], [cyl(0.98, 1.24, 1.5), at(0, 1.3, 0, 0, O), [0.8, 0.8, 1]],
      [cyl(1.5, 1.05, 0.34), at(0, 2.2, 0, 0, O)], [cyl(1.52, 1.52, 0.1), at(0, 2.47, 0, 0, O), [1.4, 1.4, 1.6]]
    ]);
    const lampGeo = merge([[cyl(1.56, 1.56, 0.075, 8, true), at(0, 2.385, 0, 0, O)], [cyl(1.63, 1.655, 0.07, 8, true), at(0, 0.315, 0, 0, O)]]);
    const teamLampGeo = merge([[cyl(1.10, 1.14, 0.06, 8, true), at(0, 1.98, 0, 0, O)], [cyl(1.375, 1.40, 0.05, 8, true), at(0, 0.575, 0, 0, O)],
      ...[-1, 1].map((s) => [new T.BoxGeometry(0.06, 1.15, 0.06), at(s * 0.80, 1.28, 0.86, -0.13, s * 0.5)])]);
    // gold trims: a rib on every corner of the column, two rings and a bolt at the foot of each rib
    const trimGeo = merge([[cyl(1.535, 1.535, 0.03, 8, true), at(0, 2.445, 0, 0, O)], [cyl(1.255, 1.27, 0.05, 8, true), at(0, 0.60, 0, 0, O)],
      ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => { const a = i * Math.PI / 4 + O, s = Math.sin(a), c = Math.cos(a), m = new T.Matrix4().makeRotationY(a); return [
        [cyl(0.026, 0.034, 1.42, 10), m.clone().multiply(at(0, 1.31, 1.115, -0.172))], [new T.SphereGeometry(0.05, 14, 10), at(s * 1.50, 0.575, c * 1.50, 0, 0, 0, 1, 0.6, 1)]]; })]);
    const teams = [0, 1].map((k) => {
      const g = new T.Group(), hex = TEAM_HEX[k], side = k ? 1 : -1;
      const lamp = glowMat('#ff9a2a', 2.4), tl = glowMat(hex, 2.2);
      g.add(new T.Mesh(podiumGeo, metal), new T.Mesh(trimGeo, gold), new T.Mesh(lampGeo, lamp), new T.Mesh(teamLampGeo, tl));
      const tex = canvasTex(1024, 720), scr = new T.Mesh(new T.PlaneGeometry(1.62, 1.14), new T.MeshBasicMaterial({ map: tex, transparent: true, color: new T.Color(0.95, 0.95, 0.95) }));
      scr.position.set(0, 1.27, 1.17); scr.rotation.x = -0.16; g.add(scr);
      // energy crystal: grows when the team scores
      const gem = new T.Mesh(new T.OctahedronGeometry(0.42, 0), new T.MeshStandardMaterial({ color: lin(hex, 0.6), emissive: lin(hex, 0.42), metalness: 0.2, roughness: 0.1, envMapIntensity: 1.5, flatShading: true }));
      gem.scale.set(1, 1.5, 1); g.add(gem);
      const halo = new T.Mesh(new T.TorusGeometry(0.72, 0.022, 12, 96), glowMat(hex, 1.6)); g.add(halo);
      g.position.set(side * PODIUM_X, 0, PODIUM_Z); g.rotation.y = -side * 0.34; scene.add(g);
      return { k, side, g, lamp, tl, tex, scr, gem, halo, name: '', score: 0, shown: 0, drawn: '', boost: 0, x: side * PODIUM_X, z: PODIUM_Z, lift: 0, turn: 0, column: null };
    });
    const riseGeo = cyl(1.36, 1.36, 1); riseGeo.rotateY(O); riseGeo.translate(0, -0.5, 0);
    teams.forEach((t) => { t.column = new T.Mesh(riseGeo, metal2(t.k)); t.column.visible = false; t.g.add(t.column); });
    function metal2(k) { return new T.MeshStandardMaterial({ color: lin(k ? '#4a2480' : '#1d4a9a'), metalness: 0.75, roughness: 0.3, envMapIntensity: 1.2, emissive: lin(TEAM_HEX[k], 0.10) }); }
    function drawTeam(t) {
      const sig = t.name + '|' + Math.round(t.shown) + '|' + (t.turn > 0.5 ? 1 : 0); if (sig === t.drawn) return; t.drawn = sig;
      const g = t.tex.g, W = 512, H = 360, hex = t.k ? '#d7a6ff' : '#9fd6ff';
      g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, W, H);
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, t.k ? '#2a0f52' : '#0b2a66'); bg.addColorStop(1, '#050818');
      g.fillStyle = bg; g.beginPath(); const r = 34; g.moveTo(r, 4); g.arcTo(W - 4, 4, W - 4, H - 4, r); g.arcTo(W - 4, H - 4, 4, H - 4, r); g.arcTo(4, H - 4, 4, 4, r); g.arcTo(4, 4, W - 4, 4, r); g.closePath(); g.fill();
      g.strokeStyle = t.turn > 0.5 ? '#ffd447' : hex; g.lineWidth = t.turn > 0.5 ? 10 : 5; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 62; g.fillStyle = hex;
      do { g.font = `700 ${s}px Rajdhani, sans-serif`; s -= 3; } while (g.measureText(t.name).width > W - 60 && s > 20);
      g.fillText(t.name, W / 2, 82);
      let q = 150; const txt = String(Math.round(t.shown)); do { g.font = `900 ${q}px Orbitron, 'Arial Black', sans-serif`; q -= 6; } while (g.measureText(txt).width > W - 60 && q > 40);
      g.fillStyle = '#fff'; g.fillText(txt, W / 2, 222); t.tex.needsUpdate = true;
    }

    // ------------------------------------------------------------------ the host: the robot of the cover, now in 3D
    const bot = { g: new T.Group(), head: new T.Group(), armL: null, armR: null, face: null, mood: 'happy', drawn: '', blinkAt: 2, to: V(-7.55, 5.0, 0), pos: V(-7.55, 5.0, 0), wave: 0, cheer: 0, look: V(0, 4, 14), hop: 0 };
    {
      const white = new T.MeshPhysicalMaterial({ color: lin('#dfe5f7', 0.62), metalness: 0.05, roughness: 0.46, envMapIntensity: 0.55, clearcoat: 0.9, clearcoatRoughness: 0.12 });
      const dark = new T.MeshStandardMaterial({ color: lin('#1a1b3a'), metalness: 0.7, roughness: 0.35, envMapIntensity: 1 });
      const blue = glowMat('#35d6ff', 2.2), warm = new T.MeshStandardMaterial({ color: lin('#ffb12e'), metalness: 0.5, roughness: 0.3, emissive: lin('#ff8a10', 0.25), envMapIntensity: 1.1 });
      const ball = (r, w) => new T.SphereGeometry(r, w || 32, (w || 32) * 0.66 | 0);
      const plain = (parts, m) => new T.Mesh(merge(parts), m);
      const H = bot.head;
      H.add(plain([[ball(1, 72), at(0, 0, 0, 0, 0, 0, 1.12, 0.94, 0.98)]], white));
      H.add(plain([[new T.TorusGeometry(1, 0.008, 8, 96), at(0, 0, -0.14, 0, 0, 0, 1.112, 0.934, 1)], [new T.TorusGeometry(0.40, 0.008, 8, 64), at(0, 0.86, 0, Math.PI / 2, 0, 0, 1.12, 0.98, 1)]], dark));
      H.add(plain([[new T.TorusGeometry(0.80, 0.055, 16, 96), at(0, 0.0, 0.50, 0, 0, 0, 1.06, 0.80, 1)]], dark));
      // visor with drawn eyes
      bot.face = canvasTex(1024, 640);
      const vg = new T.SphereGeometry(1, 40, 28, Math.PI / 2 - 0.98, 1.96, Math.PI / 2 - 0.80, 1.60);
      const visor = new T.Mesh(vg, new T.MeshStandardMaterial({ color: lin('#05060f'), metalness: 0.35, roughness: 0.06, envMapIntensity: 1.5, emissive: new T.Color(1.9, 1.9, 1.9), emissiveMap: bot.face }));
      visor.scale.set(1.07, 0.90, 1.035); H.add(visor);
      bot.visor = visor;
      H.add(plain([-1, 1].map((s) => [cyl(0.36, 0.36, 0.26, 32), at(s * 1.13, 0, 0, 0, 0, Math.PI / 2)]), white));
      H.add(plain([-1, 1].map((s) => [new T.TorusGeometry(0.25, 0.035, 10, 32), at(s * 1.27, 0, 0, 0, Math.PI / 2, 0)]), blue));
      H.add(plain([-1, 1].map((s) => [cyl(0.17, 0.17, 0.05, 24), at(s * 1.27, 0, 0, 0, 0, Math.PI / 2)]), warm));
      H.add(plain([[cyl(0.022, 0.034, 0.85, 8), at(-0.93, 0.78, 0, 0, 0, 0.30)]], dark));
      bot.tip = new T.Mesh(ball(0.085, 16), blue); bot.tip.position.set(-1.06, 1.20, 0); H.add(bot.tip);
      H.position.y = 1.18; bot.g.add(H);
      bot.g.add(plain([[ball(1, 56), at(0, -0.18, 0, 0, 0, 0, 0.66, 0.72, 0.54)], [cyl(0.30, 0.36, 0.2, 24), at(0, 0.42, 0)]], white));
      bot.g.add(plain([[new T.TorusGeometry(0.60, 0.05, 14, 72), at(0, -0.18, 0, Math.PI / 2, 0, 0, 1.06, 0.88, 1)]], warm));
      const badge = new T.Mesh(starGeo(0.15, 0.05), gold); badge.position.set(0, 0.10, 0.53); badge.rotation.x = -0.28; bot.g.add(badge);
      bot.g.add(plain([[cyl(0.26, 0.40, 0.24, 24), at(0, -0.94, 0)]], dark));
      const arm = (s) => {
        const sh = new T.Group(); sh.position.set(s * 0.66, 0.16, 0); const el = new T.Group(); el.position.y = -0.52;
        sh.add(plain([[ball(0.17, 20)], [cyl(0.095, 0.095, 0.5, 14), at(0, -0.27, 0)]], white), el);
        el.add(plain([[ball(0.115, 16)]], dark), plain([[cyl(0.17, 0.115, 0.42, 18), at(0, -0.26, 0)], [ball(0.17, 20), at(0, -0.56, 0, 0, 0, 0, 1, 0.9, 0.8)], ...[-0.11, 0, 0.11].map((x) => [ball(0.062, 12), at(x, -0.72, 0, 0, 0, 0, 1, 1.7, 1)]), [ball(0.06, 12), at(-s * 0.17, -0.57, 0.04, 0, 0, 0, 1.5, 1, 1)]], white), plain([[new T.TorusGeometry(0.175, 0.028, 8, 24), at(0, -0.12, 0, Math.PI / 2, 0, 0, 0.82, 0.82, 1)]], warm));
        sh.el = el; bot.g.add(sh); return sh;
      };
      bot.armL = arm(-1); bot.armR = arm(1);
      const jet = new T.Mesh(new T.ConeGeometry(0.34, 1.25, 24, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT }, vertexShader: 'varying vec2 vUv; varying float vF; void main(){ vUv=uv; vec4 v=modelViewMatrix*vec4(position,1.); vF=abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz))); gl_Position=projectionMatrix*v; }', fragmentShader: 'varying vec2 vUv; varying float vF; uniform float uT; void main(){ float f=.8+.2*sin(uT*37.+vUv.y*20.); gl_FragColor=vec4(vec3(.10,.55,1.5)*pow(1.-vUv.y,1.8)*pow(vF,1.6)*f*.9,1.); }' }));
      jet.rotation.x = Math.PI; jet.position.y = -1.62; bot.g.add(jet);
      bot.g.scale.setScalar(0.94); scene.add(bot.g);
    }
    function drawFace(state) {
      if (state === bot.drawn) return; bot.drawn = state;
      const g = bot.face.g, W = 512, H = 320; g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      g.strokeStyle = g.fillStyle = '#2fe4ff'; g.lineWidth = 26; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = '#2fe4ff'; g.shadowBlur = 22;
      const L = 160, R = 352, y = 158;
      const each = (f) => { f(L, -1); f(R, 1); };
      if (state === 'blink') each((x) => { g.beginPath(); g.moveTo(x - 38, y); g.lineTo(x + 38, y); g.stroke(); });
      else if (state === 'happy') each((x) => { g.beginPath(); g.arc(x, y + 22, 44, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); });
      else if (state === 'wide') each((x) => { g.beginPath(); g.arc(x, y, 50, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = '#003a4a'; g.beginPath(); g.arc(x, y, 20, 0, 7); g.fill(); g.fillStyle = '#2fe4ff'; g.shadowBlur = 22; });
      else if (state === 'sad') each((x, s) => { g.beginPath(); g.moveTo(x - s * 40, y - 16); g.quadraticCurveTo(x, y + 6, x + s * 40, y + 26); g.stroke(); });
      else if (state === 'think') each((x, s) => { g.beginPath(); g.moveTo(x - 36, y + 4 - (s > 0 ? 14 : 0)); g.lineTo(x + 36, y + 4 - (s > 0 ? 14 : 0)); g.stroke(); g.beginPath(); g.arc(x + 14, y + 26 - (s > 0 ? 14 : 0), 15, 0, 7); g.fill(); });
      else if (state === 'star') { g.fillStyle = g.shadowColor = '#ffd447'; each((x) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 26 : 60; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }); }
      else if (state === 'alarm') { g.fillStyle = g.strokeStyle = g.shadowColor = '#ff4a3a'; each((x, s) => { g.beginPath(); g.moveTo(x - s * 42, y + 18); g.lineTo(x + s * 34, y - 22); g.stroke(); g.beginPath(); g.arc(x, y + 34, 16, 0, 7); g.fill(); }); }
      else each((x) => { g.beginPath(); g.ellipse(x, y, 26, 44, 0, 0, 7); g.fill(); });
      bot.face.needsUpdate = true;
    }

    // ------------------------------------------------------------------ arena: stands, ribs and the crowd
    {
      const parts = [];
      for (let i = 0; i < 4; i++) { const R = 14.5 + i * 3, g = new T.CylinderGeometry(R, R, 1.35, 72, 1, true, Math.PI / 2 + 0.05, Math.PI - 0.1); parts.push([g, at(0, 0.45 + i * 1.32, 0)]); const t = new T.RingGeometry(R - 0.05, R + 3, 72, 1, 0.05, Math.PI - 0.1); parts.push([t, at(0, 1.12 + i * 1.32, 0, -Math.PI / 2), [0, 0, 0]]); }
      const m = new T.Mesh(merge(parts), new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uT, uMood, uPower: floorU.uPower },
        vertexShader: 'varying vec2 vUv; varying vec3 vW,vC; void main(){ vUv=uv; vC=color; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: `varying vec2 vUv; varying vec3 vW,vC; uniform float uT,uPower; uniform vec3 uMood;
          void main(){ vec3 c=vec3(.006,.008,.03); if(vC.r>.5){ float x=vUv.x*46.; float pw=fwidth(x); float pan=smoothstep(.46+max(.02,pw),.46-max(.02,pw),abs(fract(x)-.5)); c+=vec3(.012,.018,.07)*pan*(1.-vUv.y*.6);
              float top=smoothstep(.90,.95,vUv.y)*smoothstep(1.,.985,vUv.y); float run=.35+.65*pow(.5+.5*sin(vUv.x*26.-uT*1.5+vW.y),4.); c+=vec3(.10,.62,1.5)*top*run*uPower;
              float foot=smoothstep(.12,.06,abs(vUv.y-.18))*step(.5,fract(x*.5)); c+=vec3(1.3,.48,.07)*foot*.45*uPower; } c+=uMood*.03; gl_FragColor=vec4(c,1.); }` }));
      m.material.vertexColors = true; m.position.z = -1; scene.add(m);
      const ribs = [];
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.40, s = Math.sin(a), k = Math.cos(a), P = (r, y) => V(s * r, y, -k * r);
        const curve = new T.CatmullRomCurve3([P(28, -1), P(27.4, 7), P(24.5, 14.5), P(18, 21), P(9, 25)]);
        ribs.push([new T.TubeGeometry(curve, 56, 0.5, 12, false)]);
      }
      const rm = new T.Mesh(merge(ribs), new T.ShaderMaterial({ uniforms: { uT, uMood, uPower: floorU.uPower },
        vertexShader: 'varying vec2 vUv; varying vec3 vN,vW; void main(){ vUv=uv; vN=normal; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: `varying vec2 vUv; varying vec3 vN,vW; uniform float uT,uPower; uniform vec3 uMood; ${ROOM} void main(){ vec3 v=normalize(cameraPosition-vW), n=normalize(vN); vec3 c=vec3(.012,.012,.05)+room(reflect(-v,n))*.16;
          float in1=smoothstep(.10,.05,abs(vUv.y-.5)); float y=vUv.x*9.; float d=step(.28,fract(y)); float run=.25+.75*pow(.5+.5*sin(vUv.x*14.-uT*2.4),6.);
          vec3 lc=mix(vec3(1.7,.62,.08),vec3(.15,.75,1.7),step(.5,fract(floor(y)*.5))); c+=lc*d*smoothstep(.17,.13,abs(fract(vUv.y*3.)-.5))*run*uPower; c+=uMood*.05; gl_FragColor=vec4(c,1.); }` }));
      rm.position.z = -1; scene.add(rm);
    }
    const crowdU = { uT, uMood, uJump: { value: 0 }, uHush: { value: 0 }, uTeam: { value: 0 } };
    let crowd;
    {
      const g = merge([[new T.SphereGeometry(0.34, 18, 12), at(0, 0.92, 0, 0, 0, 0, 1.05, 0.92, 1)], [new T.SphereGeometry(0.36, 16, 10), at(0, 0.28, 0, 0, 0, 0, 1.15, 1.2, 0.8)],
        [cyl(0.015, 0.02, 0.3, 4), at(-0.16, 1.34, 0, 0, 0, 0.35)], [cyl(0.015, 0.02, 0.3, 4), at(0.16, 1.34, 0, 0, 0, -0.35)], [new T.SphereGeometry(0.055, 6, 5), at(-0.215, 1.5, 0), [3, 3, 3]], [new T.SphereGeometry(0.055, 6, 5), at(0.215, 1.5, 0), [3, 3, 3]],
        ...[-0.13, 0.13].map((x) => [new T.SphereGeometry(0.062, 7, 6), at(x, 0.98, 0.29, 0, 0, 0, 1, 1.35, 0.6), [3, 3, 3]])]);
      const N = TIERS.high.crowd, seeds = new Float32Array(N * 4), m = new T.Matrix4();
      crowd = new T.InstancedMesh(g, new T.ShaderMaterial({ uniforms: crowdU, vertexColors: true,
        vertexShader: `attribute vec4 aR; uniform float uT,uJump,uHush; varying vec3 vN,vW,vC; varying vec4 vR; void main(){ vR=aR; vC=color; vec3 p=position; float a=sin(uT*(1.1+aR.x*1.4)+aR.y*6.28)*.05*(1.-uHush);
            float j=max(0.,sin(uT*(8.+aR.x*4.)+aR.y*6.28))*uJump*(.35+aR.z*.5); vec4 w=modelMatrix*instanceMatrix*vec4(p,1.); w.y+=a+j; w.x+=sin(uT*.9+aR.y*9.)*.04*p.y; vW=w.xyz; vN=normalize(mat3(instanceMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
        fragmentShader: `varying vec3 vN,vW,vC; varying vec4 vR; uniform vec3 uMood; uniform float uJump,uTeam; void main(){ vec3 v=normalize(cameraPosition-vW), n=normalize(vN); float f=pow(1.-max(dot(n,v),0.),3.);
            vec3 rim=vR.w<.5?vec3(.12,.50,1.15):vec3(.50,.18,1.10); vec3 c=vec3(.006,.009,.034)+rim*f*(.30+uJump*.45)+uMood*f*.25; c+=rim*(max(0.,n.y)*.11+.025); vec3 st=normalize(vec3(-vW.x,2.5,-vW.z)); c+=(rim*.075+uMood*.06)*pow(max(dot(n,st),0.),2.); if(vC.r>1.5) c=rim*(1.1+uJump*1.2); gl_FragColor=vec4(c,1.); }` }), N);
      const spots = [];
      for (let i = 0; i < 4; i++) { const R = 15.6 + i * 3, n = Math.round(58 + i * 14); for (let j = 0; j < n; j++) spots.push([R + (rnd() - 0.5) * 0.9, -Math.PI / 2 * 0.94 + (j + rnd() * 0.5) / n * Math.PI * 0.94, 1.15 + i * 1.32]); }
      for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
      for (let i = 0; i < N; i++) {
        const s = spots[i % spots.length], k = 0.8 + rnd() * 0.45;
        m.compose(V(Math.sin(s[1]) * s[0], s[2], -1 - Math.cos(s[1]) * s[0]), new T.Quaternion().setFromEuler(new T.Euler(0, -s[1], 0)), V(k * (0.9 + rnd() * 0.3), k, k)); crowd.setMatrixAt(i, m);
        seeds.set([rnd(), rnd(), rnd(), Math.sin(s[1]) * s[0] < 0 ? 0 : 1], i * 4);
      }
      g.setAttribute('aR', new T.InstancedBufferAttribute(seeds, 4)); crowd.frustumCulled = false; scene.add(crowd);
    }

    // ------------------------------------------------------------------ light beams
    const beams = [];
    {
      const g = new T.CylinderGeometry(0.10, 1, 1, 28, 1, true); g.translate(0, -0.5, 0);
      for (let i = 0; i < TIERS.high.beams; i++) {
        const u = { uT, uC: { value: V(0.2, 0.7, 1.4) }, uK: { value: 0.5 }, uS: { value: rnd() * 10 } };
        const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: u,
          vertexShader: 'varying vec2 vUv; varying vec3 vN,vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*vec3(normal.x,0.,normal.z)); gl_Position=projectionMatrix*viewMatrix*w; }',
          fragmentShader: `varying vec2 vUv; varying vec3 vN,vW; uniform float uT,uK,uS; uniform vec3 uC; ${NOISE} void main(){ vec3 v=normalize(cameraPosition-vW); float e=pow(abs(dot(normalize(vN),v)),2.4); float l=vUv.y; float dust=.65+.7*vn(vW*.55+vec3(uT*.25,-uT*.12,uS));
            float k=e*pow(l,1.25)*smoothstep(0.,.35,l)*dust*uK; gl_FragColor=vec4(uC*k*.34,1.); }` }));
        m.frustumCulled = false; m.renderOrder = 6; scene.add(m);
        const a = (i / TIERS.high.beams) * Math.PI * 2 + 0.31;
        beams.push({ m, u, a, from: V(Math.cos(a) * 9.5, 14.5, -2 + Math.sin(a) * 7), to: V(0, 0, 0), aim: V(0, 0, 0), len: 18 });
      }
    }
    const beamMood = { spread: 1, k: 0.55, speed: 0.35, c1: lin('#35b4ff', 1.5), c2: lin('#9a4bff', 1.5), converge: 0 };
    const beamNow = { k: 0.3, converge: 0, c1: lin('#35b4ff', 1.5), c2: lin('#9a4bff', 1.5), spread: 1 };

    // dust that floats in the light of the beams
    const motes = (() => {
      const N = TIERS.ultra.motes, p = new Float32Array(N * 3), a = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { p.set([(rnd() - 0.5) * 24, rnd() * 11, -7 + rnd() * 17], i * 3); a.set([rnd(), rnd(), rnd()], i * 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aS', new T.BufferAttribute(a, 3));
      const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT, uPx, uMood, uK: { value: 1 }, tDot: { value: dotTex } },
        vertexShader: `attribute vec3 aS; uniform float uT,uPx,uK; uniform vec3 uMood; varying vec3 vC; void main(){ vec3 p=position; float t=uT*(.05+.07*aS.x); p.y=mod(p.y+t*2.2,11.); p.x+=sin(uT*.21+aS.y*40.)*.7; p.z+=cos(uT*.17+aS.z*40.)*.7;
          vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float d=-v.z; gl_PointSize=clamp((16.+34.*aS.z*aS.z)/max(2.,d),1.5,9.)*uPx;
          float tw=pow(.5+.5*sin(uT*(.5+aS.x)+aS.y*30.),3.); vC=(mix(vec3(.25,.6,1.2),vec3(.7,.35,1.1),step(.5,aS.y))+uMood)*(.10+.75*tw)*uK*smoothstep(0.,1.2,p.y)*smoothstep(11.,8.,p.y)*smoothstep(1.5,4.,d); }`,
        fragmentShader: 'uniform sampler2D tDot; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*texture2D(tDot,gl_PointCoord).a,1.); }' }));
      m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return m;
    })();

    // hologram projector: the light that holds the question panel
    const holo = new T.Mesh(new T.CylinderGeometry(4.9, 0.95, 4.4, 40, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT, uK: { value: 0 }, uC: { value: V(0.15, 0.7, 1.5) } },
      vertexShader: 'varying vec2 vUv; varying vec3 vN,vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'varying vec2 vUv; varying vec3 vN,vW; uniform float uT,uK; uniform vec3 uC; void main(){ vec3 v=normalize(cameraPosition-vW); float e=.25+.75*pow(1.-abs(dot(normalize(vN),v)),1.5); float s=.75+.25*sin(vUv.y*70.-uT*7.); float ray=.7+.3*sin(vUv.x*88.+sin(uT*.7)*3.); gl_FragColor=vec4(uC*uK*e*s*ray*pow(1.-vUv.y,1.35)*.62,1.); }' }));
    holo.position.set(0, 2.25, -1); holo.scale.z = 0.4; holo.renderOrder = 7; scene.add(holo);

    // ------------------------------------------------------------------ bursts, confetti, streaks, trails
    function makeBurst(N) {
      const d = new Float32Array(N * 3), s = new Float32Array(N * 3); for (let i = 0; i < N; i++) { const y = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - y * y), k = 0.25 + 0.75 * Math.pow(rnd(), 0.6); d.set([Math.cos(a) * r * k, y * k, Math.sin(a) * r * k], i * 3); s.set([rnd(), rnd(), rnd()], i * 3); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(d, 3)); g.setAttribute('aS', new T.BufferAttribute(s, 3));
      const u = { uT: { value: 99 }, uPx, uO: { value: V() }, uC: { value: V(1, 1, 1) }, uC2: { value: V(1, 1, 1) }, uV: { value: 8 }, uG: { value: 3 }, uLife: { value: 1.6 }, tDot: { value: dotTex } };
      const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: u,
        vertexShader: `attribute vec3 aS; uniform float uT,uPx,uV,uG,uLife; uniform vec3 uO,uC,uC2; varying vec3 vC; void main(){ float L=uLife*(.55+.45*aS.x), k=clamp(uT/L,0.,1.); float dr=(1.-exp(-3.2*uT))/3.2*2.4; vec3 p=uO+position*uV*dr; p.y-=uG*uT*uT*.5;
          vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; float tw=.7+.3*sin(uT*30.+aS.y*40.); gl_PointSize=(1.-k)*uPx*(60.+110.*aS.z)/max(1.,-v.z)*step(k,.999); vC=mix(uC,uC2,step(.55,aS.y))*(1.-k)*(1.-k)*tw*2.; }`,
        fragmentShader: 'uniform sampler2D tDot; varying vec3 vC; void main(){ gl_FragColor=vec4(vC*texture2D(tDot,gl_PointCoord).a,1.); }' }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 8; scene.add(m); return { m, u, t: 99 };
    }
    const bursts = [0, 1, 2, 3, 4, 5].map(() => makeBurst(170)); let bi = 0;
    function burst(pos, c1, c2, o) {
      if (calm()) return; const b = bursts[bi++ % bursts.length]; o = o || {};
      b.t = 0; b.u.uO.value.copy(pos); b.u.uC.value.copy(c1); b.u.uC2.value.copy(c2 || c1); b.u.uV.value = o.v || 7; b.u.uG.value = o.g == null ? 3 : o.g; b.u.uLife.value = o.life || 1.6; b.m.visible = true;
    }
    const col3 = (hex, k) => { const c = lin(hex, k); return V(c.r, c.g, c.b); };
    const GOLD = col3('#ffc23a', 1.6), WHITE = V(1.4, 1.5, 1.7), CYAN = col3('#35d6ff', 1.6), RED = col3('#ff3b2a', 1.8), TEAM = [col3(TEAM_HEX[0], 1.7), col3(TEAM_HEX[1], 1.9)];

    const NC = 260, conf = { m: null, p: [], live: 0 };
    {
      const g = new T.PlaneGeometry(0.17, 0.26), m = new T.InstancedMesh(g, new T.MeshStandardMaterial({ side: T.DoubleSide, metalness: 0.45, roughness: 0.35, envMapIntensity: 1.4 }), NC);
      const cs = ['#ffd447', '#35d6ff', '#ffffff', '#c06bff', '#45a6ff', '#ff8a3a'];
      for (let i = 0; i < NC; i++) { m.setColorAt(i, lin(cs[i % cs.length])); conf.p.push({ on: false, p: V(), v: V(), r: V(rnd() * 6, rnd() * 6, rnd() * 6), w: V(rnd() * 8 - 4, rnd() * 8 - 4, rnd() * 8 - 4) }); }
      m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.visible = false; scene.add(m); conf.m = m;
    }
    function confetti(x, y, z, n, up, team) {
      if (calm()) return; let k = 0;
      for (const c of conf.p) { if (k >= n) break; if (c.on) continue; c.on = true; k++; c.p.set(x + (Math.random() - 0.5) * 1.2, y, z + (Math.random() - 0.5) * 1.2); c.v.set((Math.random() - 0.5) * 7, up * (0.55 + Math.random() * 0.6), (Math.random() - 0.5) * 5 + 1); }
      conf.m.visible = true;
    }
    function rain(n) { if (calm()) return; let k = 0; for (const c of conf.p) { if (k >= n) break; if (c.on) continue; c.on = true; k++; c.p.set((Math.random() - 0.5) * 16, 10 + Math.random() * 5, -2 + Math.random() * 7); c.v.set(0, -1, 0); } conf.m.visible = true; }

    // hyperspace: long light streaks around the camera
    const streakU = { uK: { value: 0 }, uZ: { value: 0 } };
    const streaks = (() => {
      const N = 260, g0 = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = g0.index; g.attributes.position = g0.attributes.position; g.attributes.uv = g0.attributes.uv; g.instanceCount = N;
      const a = new Float32Array(N * 4); for (let i = 0; i < N; i++) a.set([rnd() * 6.283, 2.2 + rnd() * 13, rnd(), rnd()], i * 4); g.setAttribute('aA', new T.InstancedBufferAttribute(a, 4));
      const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: streakU,
        vertexShader: 'attribute vec4 aA; uniform float uK,uZ; varying vec2 vUv; varying vec3 vC; void main(){ vUv=uv; vec3 d=vec3(cos(aA.x),sin(aA.x),0.); vec3 t=vec3(-d.y,d.x,0.); float z=-mod(aA.z*90.-uZ,90.); vec3 p=d*aA.y+t*position.x*(.035+.05*aA.w); p.z=z+position.y*(3.+26.*uK); vC=mix(vec3(.4,.8,1.7),vec3(1.2,.9,1.8),step(.6,aA.w)); gl_Position=projectionMatrix*vec4(p,1.); }',
        fragmentShader: 'varying vec2 vUv; varying vec3 vC; uniform float uK; void main(){ float a=smoothstep(0.,.5,vUv.x)*smoothstep(1.,.5,vUv.x)*smoothstep(0.,.8,vUv.y)*smoothstep(1.,.9,vUv.y); gl_FragColor=vec4(vC*a*uK*1.8,1.); }' }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 9; scene.add(m); return m;
    })();

    // points that travel from one podium to the other (steal) or from the card to a podium
    const orbs = (() => {
      const N = 26, m = new T.InstancedMesh(new T.IcosahedronGeometry(0.13, 1), new T.MeshBasicMaterial({ color: lin('#ffd447', 3) }), N); m.frustumCulled = false; m.visible = false; scene.add(m); return { m, N, t: 99, a: V(), b: V(), h: 4 };
    })();
    function sendOrbs(a, b, hex, h) { orbs.a.copy(a); orbs.b.copy(b); orbs.h = h == null ? 3.4 : h; orbs.t = 0; orbs.m.material.color.copy(lin(hex, 3)); orbs.m.visible = true; }

    // ------------------------------------------------------------------ the wheel of the wager
    const wheel = { g: new T.Group(), disc: null, tex: canvasTex(1024, 1024), bulbs: null, ptr: null, on: 0, want: 0, n: 0, t0: 0, ms: 0, a0: 0, a1: 0, last: 0, tick: null, spinning: false, kick: 0 };
    {
      const disc = new T.Mesh(new T.CircleGeometry(2.75, 96), new T.MeshBasicMaterial({ map: wheel.tex, color: new T.Color(1.05, 1.05, 1.05) })); disc.position.z = 0.16; wheel.disc = new T.Group(); wheel.disc.add(disc);
      wheel.disc.add(new T.Mesh(merge([[cyl(2.8, 2.8, 0.3, 64), at(0, 0, 0, Math.PI / 2)]]), metal));
      const hub = new T.Mesh(starGeo(0.42, 0.16), gold); hub.position.z = 0.34; wheel.disc.add(hub);
      wheel.g.add(wheel.disc, new T.Mesh(new T.TorusGeometry(3.0, 0.2, 16, 96), gold));
      const N = 28, b = new T.InstancedMesh(new T.SphereGeometry(0.085, 12, 9), new T.MeshBasicMaterial({ color: 0xffffff }), N); const m = new T.Matrix4();
      for (let i = 0; i < N; i++) { const a = (i / N) * 6.28318; m.makeTranslation(Math.cos(a) * 3, Math.sin(a) * 3, 0.2); b.setMatrixAt(i, m); b.setColorAt(i, lin('#ffd447')); } wheel.bulbs = b; wheel.g.add(b);
      const ptr = new T.Mesh(new T.ConeGeometry(0.27, 0.75, 4), new T.MeshStandardMaterial({ color: lin('#ff4a3a'), metalness: 0.4, roughness: 0.25, emissive: lin('#ff2010', 0.6) })); ptr.rotation.x = Math.PI; const pg = new T.Group(); ptr.position.y = -0.32; pg.add(ptr); pg.position.set(0, 3.38, 0.42); wheel.ptr = pg; wheel.g.add(pg);
      wheel.g.position.set(0, 4.1, 1.2); wheel.g.visible = false; scene.add(wheel.g);
    }
    function drawWheel(labels) {
      const reps = labels.length < 5 ? 3 : 2, L = []; for (let r = 0; r < reps; r++) L.push(...labels); wheel.n = L.length; wheel.labels = L;
      const g = wheel.tex.g, S = 1024, c = S / 2, st = (Math.PI * 2) / L.length; g.clearRect(0, 0, S, S);
      L.forEach((l, i) => {
        const a = -Math.PI / 2 + i * st - st / 2, good = l[0] === '+';
        const gr = g.createRadialGradient(c, c, 60, c, c, c); if (good) { gr.addColorStop(0, '#0b3f7a'); gr.addColorStop(1, i % 2 ? '#1f8fe0' : '#16a889'); } else { gr.addColorStop(0, '#4a0c2c'); gr.addColorStop(1, i % 2 ? '#c22a4a' : '#8a1d74'); }
        g.fillStyle = gr; g.beginPath(); g.moveTo(c, c); g.arc(c, c, c - 4, a, a + st); g.closePath(); g.fill(); g.strokeStyle = '#ffe7a0'; g.lineWidth = 6; g.stroke();
        g.save(); g.translate(c, c); g.rotate(a + st / 2 + Math.PI / 2); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; g.font = "900 74px Orbitron, 'Arial Black', sans-serif"; g.fillText(l, 0, -c * 0.74, st * c * 0.66); g.restore();
      });
      wheel.tex.needsUpdate = true;
    }

    // ------------------------------------------------------------------ trophy for the end of the game
    const trophy = { g: new T.Group(), on: 0, want: 0, x: 0, y: 7 };
    {
      const pts = [[0, 0], [0.62, 0], [0.62, 0.12], [0.2, 0.26], [0.13, 0.62], [0.2, 0.8], [0.5, 0.98], [0.74, 1.35], [0.8, 1.85], [0.74, 1.86], [0.66, 1.42], [0.42, 1.12], [0, 1.02]].map((p) => new T.Vector2(p[0], p[1]));
      const cup = new T.Mesh(new T.LatheGeometry(pts, 48), gold.clone()); cup.material.side = T.DoubleSide;
      const st = new T.Mesh(starGeo(0.62, 0.2), gold); st.position.y = 2.5; trophy.star = st;
      const r1 = new T.Mesh(new T.TorusGeometry(1.15, 0.035, 10, 72), glowMat('#35d6ff', 2)); r1.position.y = 1.5; r1.rotation.x = 1.2; trophy.ring = r1;
      trophy.g.add(cup, st, r1); trophy.g.visible = false; scene.add(trophy.g);
    }

    // solid things cast a shadow on the floor and on each other; lamps and glass do not
    [...teams.map((t) => t.g), bot.g, wheel.g, trophy.g].forEach((g) => g.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) o.castShadow = o.receiveShadow = true; }));

    // shock ring that faces the camera
    const shock = (() => { const u = { uK: { value: 1 }, uC: { value: V(1, 1, 1) } }; const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: u, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vUv; uniform float uK; uniform vec3 uC; void main(){ float r=length(vUv), w=.16*(1.-uK)+.01; float a=smoothstep(w,0.,abs(r-uK*.95))*pow(1.-uK,1.6); gl_FragColor=vec4(uC*a*1.5,1.); }' })); m.visible = false; m.renderOrder = 10; scene.add(m); return { m, u, t: 9, d: 0.8 }; })();
    function shockwave(pos, c, size, d) { if (calm()) return; shock.m.position.copy(pos); shock.m.scale.setScalar(size); shock.u.uC.value.copy(c); shock.t = 0; shock.d = d || 0.8; shock.m.visible = true; }

    // ------------------------------------------------------------------ picture: glow, film curve, vignette
    let rt = null, levels = [];
    const thr = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, px: { value: new T.Vector2() }, first: { value: 1 } }, vertexShader: FULL_VS, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 g(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(14.)); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.95,2.3,l); } return c; }
      void main(){ gl_FragColor=vec4(g(vec2(0.))*.25+(g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,-2.))+g(vec2(0.,2.)))*.0625,1.); }` });
    const ups = new T.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: T.AdditiveBlending, uniforms: { t: { value: null }, px: { value: new T.Vector2() } }, vertexShader: FULL_VS, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; vec3 g(float x,float y){ return texture2D(t,vUv+vec2(x,y)*px).rgb; }
      void main(){ gl_FragColor=vec4((g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.0625+(g(-1.,0.)+g(1.,0.)+g(0.,-1.)+g(0.,1.))*.125+g(0.,0.)*.25,1.); }` });
    // film curve and vignette, into a picture of its own; how bright each point is goes in the fourth channel, for the next pass
    const fin = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, b: { value: null }, bk: { value: 0.75 }, flash: { value: V() }, ca: { value: 0 }, dim: { value: 1 } }, vertexShader: FULL_VS, fragmentShader: `varying vec2 vUv; uniform sampler2D t,b; uniform float bk,ca,dim; uniform vec3 flash;
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec2 q=vUv-.5; float r2=dot(q,q); vec3 c=texture2D(t,vUv).rgb; if(ca>.001){ vec2 o=q*r2*ca; c.r=texture2D(t,vUv+o).r; c.b=texture2D(t,vUv-o).b; }
        c+=texture2D(b,vUv).rgb*bk; c+=flash; c*=dim*(1.-.62*smoothstep(.18,.85,r2*1.5)); c=pow(aces(c*1.12),vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)); c=clamp(mix(vec3(l),c,1.10),0.,1.);
        gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114))); }` });
    // The last pass, at the screen's own size: it follows every edge of the finished picture to both of its ends and blends
    // the steps away (the idea of FXAA 3.11, long edges included), then adds a grain that keeps dark skies from banding.
    const edge = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, px: { value: new T.Vector2() }, uT }, vertexShader: FULL_VS, fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float uT;
      float L(vec2 u){ return texture2D(t,u).a; }
      vec3 smoothed(vec2 u){
        vec4 M=texture2D(t,u); float m=M.a, n=L(u+vec2(0.,px.y)), s=L(u-vec2(0.,px.y)), e=L(u+vec2(px.x,0.)), w=L(u-vec2(px.x,0.));
        float hi=max(m,max(max(n,s),max(e,w))), lo=min(m,min(min(n,s),min(e,w))), rg=hi-lo; if(rg<max(.028,hi*.10)) return M.rgb;
        float ne=L(u+px), sw=L(u-px), nw=L(u+vec2(-px.x,px.y)), se=L(u+vec2(px.x,-px.y));
        float h=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e), v=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s); bool hz=h>=v;
        float a=hz?s:w, b=hz?n:e, ga=abs(a-m), gb=abs(b-m); vec2 st=hz?vec2(0.,px.y):vec2(px.x,0.); bool A=ga>=gb; if(A) st=-st;
        float mid=.5*((A?a:b)+m), g=.25*max(ga,gb); vec2 q=u+st*.5, d=hz?vec2(px.x,0.):vec2(0.,px.y); vec2 p1=q-d, p2=q+d; float l1=L(p1)-mid, l2=L(p2)-mid; bool d1=abs(l1)>=g, d2=abs(l2)>=g;
        float k=1.5; for(int i=0;i<9;i++){ if(d1&&d2) break; if(!d1){ p1-=d*k; l1=L(p1)-mid; d1=abs(l1)>=g; } if(!d2){ p2+=d*k; l2=L(p2)-mid; d2=abs(l2)>=g; } if(i>2) k=2.; if(i>5) k=4.; }
        float t1=hz?u.x-p1.x:u.y-p1.y, t2=hz?p2.x-u.x:p2.y-u.y, len=t1+t2; bool near1=t1<t2; float f=.5-min(t1,t2)/len; bool ok=((near1?l1:l2)<0.)!=(m-mid<0.); if(!ok) f=0.;
        float sub=clamp(abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-m)/rg,0.,1.); sub=smoothstep(0.,1.,sub); f=max(f,sub*sub*.6);
        return texture2D(t,u+st*f).rgb; }
      void main(){ vec3 c=smoothed(vUv); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+fract(uT)*61.)*43758.5453)-.5)/220.; gl_FragColor=vec4(c,1.); }` });
    let ldr = null;
    let W = 0, H = 0;
    function resize() {
      const w = innerWidth, h = innerHeight; if (!w || !h) return;
      const own = Math.min(window.devicePixelRatio || 1, 2), cap = Math.sqrt((tier.px * squeeze) / (w * h)), dpr = Math.min(own * tier.ss, cap);
      W = Math.max(2, Math.round(w * dpr)); H = Math.max(2, Math.round(h * dpr));
      const out = Math.min(own, cap * 1.35); renderer.setPixelRatio(1); renderer.setSize(Math.max(2, Math.round(w * out)), Math.max(2, Math.round(h * out)), false); // (the canvas keeps the screen's own pixels when the scene has fewer)
      if (ldr) ldr.dispose(); ldr = new T.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); edge.uniforms.px.value.set(1 / W, 1 / H);
      if (rt) rt.dispose(); levels.forEach((l) => l.dispose()); levels = [];
      const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
      const od = Object.assign({ stencilBuffer: true }, o); // three r128 only gives 24-bit depth together with a stencil
      const ms = tier.ms && !IOS && renderer.capabilities.isWebGL2;
      rt = ms ? new T.WebGLMultisampleRenderTarget(W, H, od) : new T.WebGLRenderTarget(W, H, od); if (ms) rt.samples = tier.ms;
      if (key.castShadow !== tier.shadow > 0 || key.shadow.mapSize.x !== tier.shadow) { key.castShadow = tier.shadow > 0; if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } if (tier.shadow) key.shadow.mapSize.set(tier.shadow, tier.shadow); }
      motes.visible = tier.motes > 0; motes.geometry.setDrawRange(0, tier.motes);
      let a = W, b = H; for (let i = 0; i < tier.levels; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); levels.push(new T.WebGLRenderTarget(a, b, Object.assign({ depthBuffer: false }, o))); }
      if (mirrorRT) { mirrorRT.dispose(); softA.dispose(); softB.dispose(); mirrorRT = null; }
      if (tier.mirror) {
        const mw = Math.round(W * tier.mirror), mh = Math.round(H * tier.mirror), so = Object.assign({ depthBuffer: false }, o);
        mirrorRT = ms ? new T.WebGLMultisampleRenderTarget(mw, mh, od) : new T.WebGLRenderTarget(mw, mh, od); if (ms) mirrorRT.samples = tier.ms;
        softA = new T.WebGLRenderTarget(mw >> 1, mh >> 1, so); softB = new T.WebGLRenderTarget(mw >> 1, mh >> 1, so); floorU.tMir.value = mirrorRT.texture; floorU.tSoft.value = softA.texture;
      }
      uPx.value = H / 900; camera.aspect = w / h; camera.updateProjectionMatrix();
      crowd.count = tier.crowd; beams.forEach((x, i) => { x.m.visible = i < tier.beams; }); stars.geometry.setDrawRange(0, tier.stars);
      laid = ''; layout(true);
    }
    let squeeze = 1;

    // ------------------------------------------------------------------ camera
    const cam = { p: V(0, BOARD_Y, BOARD_Z + HOME_D), t: V(0, BOARD_Y, BOARD_Z), fov: FOV, roll: 0 };
    let shot = 'home', move = null, shake = 0, zoom = 0, zoomTo = 0, push = 0; const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    const wide = (d, need) => Math.max(d, need / (2 * TAN * camera.aspect));
    const SHOTS = {
      home: () => ({ p: V(0, BOARD_Y, BOARD_Z + HOME_D), t: V(0, BOARD_Y, BOARD_Z) }),
      far: () => ({ p: V(0, BOARD_Y - 5, 74), t: V(0, BOARD_Y, BOARD_Z) }),
      stage: () => ({ p: V(0, 5, wide(16.4, 20.6)), t: V(0, 2.6, 0) }),
      win0: () => ({ p: V(-3.4, 3.7, wide(11.4, 13)), t: V(-5.5, 3.3, 0) }),
      win1: () => ({ p: V(3.4, 3.7, wide(11.4, 13)), t: V(5.5, 3.3, 0) }),
      wheel: () => ({ p: V(0, 4.4, wide(13.4, 12)), t: V(0, 4.05, 1.2) }),
      finale: () => ({ p: V(0, 3.6, wide(14.2, 15)), t: V(0, 2.9, 0) })
    };
    function go(name, d, ease, arc) {
      const to = SHOTS[name](); shot = name;
      if (calm()) d = Math.min(d, 0.01);
      move = { t: 0, d: Math.max(0.01, d), ease: ease || E.io, p0: cam.p.clone(), t0: cam.t.clone(), name, arc: arc || 0 };
      if (d <= 0.02) { cam.p.copy(to.p); cam.t.copy(to.t); move = null; }
    }

    // ------------------------------------------------------------------ the show
    let state = null, prev = null, now = 0, active = false, asleep = true, hero = null, away = false, homeAt = 0, mode = 'board', flash = V(), kick = 0;
    const timers = [];
    // The wheel turns by the real clock, not by frames: on a slow computer it still stops on the beat of the music.
    const clockNow = () => (MANUAL ? now : performance.now() / 1000);
    const later = (s, f) => timers.push({ at: now + s, f });
    const drop = () => { timers.length = 0; };
    function setAway(v) { if (v === away) return; away = v; document.body.classList.toggle('sgt-away', v); }
    const setMood = (hex, k) => { const c = lin(hex || '#000', k || 0); mood.tint.copy(c); };
    function lights(o) { Object.keys(o).forEach((k) => { if (o[k] && o[k].isColor) beamMood[k].copy(o[k]); else beamMood[k] = o[k]; }); }
    const IDLE = () => lights({ k: 0.55, speed: 0.35, converge: 0, spread: 1, c1: lin('#35b4ff', 1.5), c2: lin('#9a4bff', 1.5) });
    const pulseFloor = (c) => { floorU.uPulse.value = 0; floorU.uPulseC.value.copy(c); };
    const boom = (c, k) => { if (!calm()) flash.copy(c).multiplyScalar(k); };
    const heroSpot = () => { const s = Math.min(1, 2.7 / (tileU.uHalf.value.x * 2)); return { p: V(PODIUM_X * 1.05, 5.3, 0.6), s }; };
    function gemPos(k) { const t = teams[k]; return V(t.g.position.x, t.g.position.y + 3.35, t.g.position.z); }

    function toBoard(d) {
      mode = 'board'; homeAt = 0; d = d || 0.85; go('home', d, E.io, -1.2); wheel.want = 0; trophy.want = 0; push = 0; zoomTo = 0; clock.on = 0; IDLE(); setMood(); bot.mood = 'happy'; crowdU.uHush.value = 0;
      later(calm() ? 0 : d * 0.62, () => setAway(false));
    }
    function endHero(how) {
      if (!hero) return; const h = hero; hero = null;
      const from = h.pos.clone(), q = h.q.clone(), s = h.s;
      h.fly = { t: 0, d: how === 'back' ? 0.8 : how === 'drop' ? 0.75 : 0.5, how, from, q, s };
    }
    const cues = {
      deal() { tiles.forEach((t) => { t.dealAt = now + 0.05 + (t.i % 5) * 0.05 + Math.floor(t.i / 5) * 0.07; t.dealt = 0; t.kind = 'flip'; }); },
      enter() {
        relay = 3; drop(); wheel.want = 0; trophy.want = 0; clock.on = 0; jumpTo = 0; hideHero = 0; bot.cheer = 0; floorU.uPower.value = 1; teams.forEach((t) => { t.tx = t.side * PODIUM_X; t.tz = PODIUM_Z; t.tl = 0; }); hero = null; tiles.forEach((t) => { t.fly = null; t.kind = 'fly'; const c = t.i % 5 - 2, r = Math.floor(t.i / 5) - 2; t.dealAt = now + 0.55 + Math.hypot(c, r) * 0.11; t.dealt = 0; });
        headAt = calm() ? -9 : now + 0.45; const f = SHOTS.far(); cam.p.copy(f.p); cam.t.copy(f.t); setAway(true); mode = 'board';
        if (!calm()) { streakU.uK.value = 1; streaks.visible = true; warp = 1; } go('home', 1.5, E.out); IDLE(); setMood(); bot.mood = 'happy';
        later(calm() ? 0 : 1.05, () => setAway(false));
      },
      pick(d) {
        drop(); const t = tiles.find((x) => x.id === d.id); if (!t) return; if (hero && hero !== t) endHero('back');
        hero = t; t.over = false; t.fly = { t: 0, d: 1.15, how: 'pick', from: t.pos.clone(), q: t.q.clone(), s: 1 }; t.glow = 1.2; mode = 'stage';
        setAway(true); go('stage', 1.1, E.io, 0); burst(t.home.clone().add(V(0, 0, 0.6)), d.trap ? RED : CYAN, d.trap ? GOLD : WHITE, { v: 5, g: 0, life: 0.9 });
        clock.n = d.total || clock.n; clock.shown = 0; clock.on = d.trap ? 0 : 1; clock.hot = 0; clock.left = 0; bot.to.set(-PODIUM_X * 1.06, 5.1, 0); bot.mood = d.trap ? 'alarm' : 'happy'; if (!d.trap) bot.wave = 1.6;
        push = 0; zoomTo = 0;
        if (d.trap) { setMood('#ff2a1a', 0.9); lights({ k: 1.15, speed: 1.3, converge: 0.15, c1: lin('#ff3a20', 1.7), c2: lin('#ff1040', 1.6) }); shake = calm() ? 0 : 0.5; boom(RED, 0.14); later(0.9, () => { pulseFloor(RED); shake = calm() ? 0 : 0.35; }); }
        else { setMood('#1a5cff', 0.35); lights({ k: 0.95, speed: 0.8, converge: 0.45, c1: lin('#35d6ff', 1.6), c2: lin('#5a6bff', 1.6) }); later(0.75, () => { pulseFloor(CYAN); shockwave(V(0, 3.4, 0.5), CYAN, 13, 0.9); }); }
      },
      clock(d) { clock.n = d.total; clock.left = d.total; clock.on = 1; clock.hot = 0; bot.mood = 'think'; lights({ k: 0.6, speed: 0.28, converge: 0.55, c1: lin('#2a7bff', 1.4), c2: lin('#7a3bff', 1.4) }); crowdU.uHush.value = 1; },
      swap() { clock.shown = 0; clock.hot = 0; push = 0; pulseFloor(col3('#34d17f', 1.4)); if (hero) hero.spinAt = now; bot.mood = 'happy'; bot.hop = 1; setMood('#1a5cff', 0.35); },
      timeup() { clock.left = 0; clock.hot = 1; shake = calm() ? 0 : 0.55; boom(RED, 0.12); setMood('#ff2a1a', 0.8); pulseFloor(RED); shockwave(V(0, 3.4, 0.5), RED, 15, 0.8); bot.mood = 'wide'; lights({ k: 0.35, converge: 0.3, speed: 0.2, c1: lin('#ff3a20', 1.4), c2: lin('#ff3a20', 1.4) }); },
      suspense(d) { clock.hot = 0; clock.on = 0; setMood('#3a18ff', 0.5); bot.mood = 'wide'; lights({ k: 1.5, speed: 2.6, converge: 1, c1: lin('#7fd8ff', 1.6), c2: lin('#c79bff', 1.6) }); zoomTo = calm() ? 0 : 1; zoomT = d && d.s || 1.5; crowdU.uHush.value = 1; floorU.uPower.value = 0.35; },
      reveal() { zoomTo = 0; zoom *= 0.2; floorU.uPower.value = 1; kick = calm() ? 0 : 1; boom(GOLD, 0.09); pulseFloor(GOLD); shockwave(V(0, 3, 1), GOLD, 17, 0.9); setMood('#ffb020', 0.35); bot.mood = 'happy'; bot.hop = 1; crowdU.uHush.value = 0; lights({ k: 0.7, speed: 0.6, converge: -0.7, c1: lin('#ffd070', 1.5), c2: lin('#35d6ff', 1.5) }); [-1, 1].forEach((s) => burst(V(s * 6.2, 2.4, -0.5), GOLD, WHITE, { v: 5, life: 1.2 })); },
      credit(d) { const k = d.team - 1; teams[k].boost = 1; setMood(TEAM_HEX[k], 0.45); lights({ k: 0.9, speed: 0.5, converge: 0.2, c1: lin(TEAM_HEX[k], 1.7), c2: lin('#ffd070', 1.4) }); bot.mood = 'happy'; clock.on = 0; zoomTo = 0; floorU.uPower.value = 1; },
      win(d) {
        drop(); const k = d.team - 1, t = teams[k]; mode = 'show'; clock.on = 0; zoomTo = 0; push = 0; floorU.uPower.value = 1; crowdU.uHush.value = 0;
        go('win' + k, 0.75, E.io); setMood(TEAM_HEX[k], 0.6); lights({ k: 1.25, speed: 1.8, converge: -0.2, c1: lin(TEAM_HEX[k], 1.9), c2: lin('#ffd070', 1.7) });
        endHero('win'); heroGoal = k;
        later(0.5, () => { t.boost = 1.6; pulseFloor(TEAM[k]); burst(gemPos(k), TEAM[k], GOLD, { v: 9, life: 1.7 }); shockwave(gemPos(k), TEAM[k], 9, 0.7); confetti(t.x, 2.6, t.z, 110, 10); kick = calm() ? 0 : 0.8; });
        jumpTo = 1; later(1.5, () => { jumpTo = 0; }); bot.mood = 'star'; bot.cheer = 1.8; bot.to.set(t.x + (k ? -3.1 : 2.9), 4.6, -0.6);
        if (!d.last) { homeAt = now + (calm() ? 0.9 : 1.75); }
      },
      fail(d) { drop(); mode = 'show'; clock.on = 0; zoomTo = 0; push = 0; floorU.uPower.value = 0.4; endHero('drop'); setMood('#20306a', 0.4); lights({ k: 0.16, speed: 0.12, converge: 0, c1: lin('#4a6aa0', 1), c2: lin('#4a6aa0', 1) }); bot.mood = 'sad'; crowdU.uHush.value = 1; if (!d.last) homeAt = now + (calm() ? 0.6 : 1.05); later(1.1, () => { floorU.uPower.value = 1; }); },
      cancel() { drop(); endHero('back'); floorU.uPower.value = 1; toBoard(0.85); },
      done(d) { drop(); endHero('win'); heroGoal = null; floorU.uPower.value = 1; if (d && d.last) { mode = 'show'; return; } toBoard(0.85); }, // after the result of a trap
      fate(d) { lights({ k: 1.6, speed: 3, converge: 1 }); zoomTo = calm() ? 0 : 1; zoomT = d.s; bot.mood = 'wide'; crowdU.uHush.value = 1; },
      fateDone(d) {
        zoomTo = 0; zoom *= 0.2; crowdU.uHush.value = 0; const k = d.team - 1, t = teams[k]; bot.mood = 'star'; bot.cheer = 1.5; jumpTo = 1; later(1.4, () => { jumpTo = 0; }); setMood('#ffb020', 0.5); kick = calm() ? 0 : 1; pulseFloor(GOLD);
        lights({ k: 1.1, speed: 1.2, converge: -0.5, c1: lin('#ffd070', 1.7), c2: lin(TEAM_HEX[k], 1.6) });
        if (d.kind === 'steal') { sendOrbs(gemPos(1 - k), gemPos(k), '#ffd447', 3.6); later(0.95, () => { t.boost = 1.6; burst(gemPos(k), GOLD, TEAM[k], { v: 7 }); }); }
        else { t.boost = 1.6; burst(gemPos(k), GOLD, TEAM[k], { v: 9 }); confetti(t.x, 2.6, t.z, d.kind === 'x3' ? 150 : 90, 11); shockwave(gemPos(k), GOLD, 10, 0.8); }
      },
      wheel(d) {
        drawWheel(d.labels); const st = (Math.PI * 2) / wheel.n, reps = wheel.n / d.labels.length, slot = d.index + d.labels.length * Math.floor(Math.random() * reps);
        const base = Math.PI * 2 * 6 + slot * st + (Math.random() - 0.5) * st * 0.6; wheel.a0 = Math.random() * 0.6; wheel.a1 = base; wheel.t0 = clockNow() + (calm() ? 0 : 0.5); wheel.ms = d.s - (calm() ? 0 : 0.5) - 0.5; wheel.last = 0; wheel.tick = d.tick || null; wheel.spinning = true; wheel.want = 1; wheel.g.visible = true;
        go('wheel', 0.6, E.io); setMood('#ffb020', 0.35); lights({ k: 0.9, speed: 1.6, converge: 0.5, c1: lin('#ffd070', 1.6), c2: lin('#ff5a3a', 1.6) }); bot.mood = 'wide'; crowdU.uHush.value = 1; hideHero = 1;
      },
      wheelDone(d) {
        wheel.want = 0; hideHero = 0; go('stage', 0.6, E.io); const k = d.team - 1; crowdU.uHush.value = 0;
        if (d.good) { bot.mood = 'star'; bot.cheer = 1.6; jumpTo = 1; later(1.4, () => { jumpTo = 0; }); setMood('#ffb020', 0.5); later(0.4, () => { teams[k].boost = 1.6; burst(gemPos(k), GOLD, TEAM[k], { v: 9 }); confetti(teams[k].x, 2.6, teams[k].z, 110, 11); }); lights({ k: 1.1, speed: 1.2, converge: -0.4, c1: lin('#ffd070', 1.7), c2: lin(TEAM_HEX[k], 1.6) }); }
        else { bot.mood = 'sad'; setMood('#ff2a1a', 0.4); shake = calm() ? 0 : 0.35; lights({ k: 0.3, speed: 0.3, converge: 0, c1: lin('#ff5a3a', 1.2), c2: lin('#a03050', 1.2) }); }
      },
      finale(d) {
        drop(); hero && endHero('win'); heroGoal = null; mode = 'finale'; homeAt = 0; setAway(true); wheel.want = 0; clock.on = 0; zoomTo = 0; push = 0; floorU.uPower.value = 1; crowdU.uHush.value = 0;
        go('finale', 1.4, E.io, 1.2); const top = Math.max(d.s1, d.s2, 1); const hs = [d.s1, d.s2].map((s) => 0.3 + 1.5 * Math.max(0, s) / top);
        teams.forEach((t, k) => { t.tx = (k ? 1 : -1) * 3.05; t.tz = -0.4; t.tl = hs[k]; t.column.visible = true; });
        setMood('#ffb020', 0.45); lights({ k: 1.15, speed: 1.1, converge: -0.3, c1: lin('#ffd070', 1.8), c2: lin(d.win ? TEAM_HEX[d.win - 1] : '#35d6ff', 1.8) });
        bot.mood = 'star'; bot.cheer = 9e9; bot.to.set(0, d.win ? 3.0 : 2.6, -3.4); jumpTo = 0.8;
        trophy.want = 1; trophy.x = d.win === 1 ? -3.05 : d.win === 2 ? 3.05 : 0; trophy.y = d.win ? 5.15 : 4.7; trophy.on = 0;
        later(1.5, () => { kick = calm() ? 0 : 1; const p = V(trophy.x, trophy.y + 1, 0); burst(p, GOLD, WHITE, { v: 11, life: 2 }); shockwave(p, GOLD, 12, 1); rain(150); });
        const fw = () => { if (mode !== 'finale') return; const c = [GOLD, CYAN, TEAM[0], TEAM[1], RED][Math.floor(Math.random() * 5)]; burst(V((Math.random() - 0.5) * 17, 6.5 + Math.random() * 3, -8 - Math.random() * 5), c, WHITE, { v: 9, g: 1.4, life: 1.9 }); rain(26); later(0.7 + Math.random() * 0.5, fw); }; later(2, fw);
      },
      finaleEnd() { drop(); jumpTo = 0; bot.cheer = 0; teams.forEach((t) => { t.tx = t.side * PODIUM_X; t.tz = PODIUM_Z; t.tl = 0; }); toBoard(1.1); }
    };
    let heroGoal = null, jumpTo = 0, zoomT = 1.5, hideHero = 0, warp = 0, finaleOpen = false;
    teams.forEach((t) => { t.tx = t.x; t.tz = t.z; t.tl = 0; });

    function cue(name, d) { if (!active || !cues[name]) return; if (asleep) wake(); cues[name](d || {}); }
    function sync(s) {
      prev = state; state = s; if (!s) return;
      teams.forEach((t, k) => { const q = k ? s.t2 : s.t1; t.name = q.name; t.score = q.score; if (s.intro) t.shown = q.score; });
      s.cards.forEach((c, i) => { const t = tiles[i]; if (t) { t.value = c.value; t.used = c.used; t.id = c.id; } });
      if (s.phase === 'question' && s.running) { clock.n = s.total; clock.left = s.timer; const hot = s.timer <= 5 && s.timer > 0; if (hot && !clock.hot) { clock.hot = 1; bot.mood = 'wide'; setMood('#ff3a1a', 0.35); lights({ k: 0.85, speed: 1.4, converge: 0.8, c1: lin('#ff6a3a', 1.6), c2: lin('#ff2a4a', 1.6) }); } if (hot && prev && prev.timer !== s.timer) beat = calm() ? 0 : 1; push = 1 - s.timer / s.total; }
      if (!prev || prev.intro !== s.intro) { if (s.intro) { asleep = true; } else if (prev) cue('enter'); }
      if (active && !s.intro && (!prev || prev.cats !== s.cats || prev.deal !== s.deal)) { laid = ''; relay = 3; if (prev && !prev.intro) cue('deal'); }
    }
    let relay = 3, beat = 0, headAt = -9;

    // ------------------------------------------------------------------ every frame
    const tmp = { m: new T.Matrix4(), q: new T.Quaternion(), e: new T.Euler(), v: V(), w: V(), up: V(0, 1, 0), dn: V(0, -1, 0) };
    const near = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
    function update(dt) {
      now += dt; uT.value = now; const still = calm();
      for (let i = timers.length - 1; i >= 0; i--) if (timers[i] && now >= timers[i].at) { const f = timers[i].f; timers.splice(i, 1); f(); }
      if (homeAt && now >= homeAt) toBoard(0.9);
      if (relay > 0) { relay--; layout(true); }

      // camera
      const goal = SHOTS[shot]();
      if (move) { move.t += dt; const k = clamp(move.t / move.d, 0, 1), e = move.ease(k); cam.p.lerpVectors(move.p0, goal.p, e); cam.t.lerpVectors(move.t0, goal.t, e); cam.p.z += Math.sin(k * Math.PI) * (move.arc || 0); if (k >= 1) move = null; }
      else { cam.p.copy(goal.p); cam.t.copy(goal.t); }
      mouse.sx = near(mouse.sx, mouse.x, 3, dt); mouse.sy = near(mouse.sy, mouse.y, 3, dt);
      zoom = zoomTo ? Math.min(1, zoom + dt / zoomT) : near(zoom, 0, 9, dt); shake = near(shake, 0, 5, dt); beat = near(beat, 0, 6, dt); kick = near(kick, 0, 7, dt);
      const onBoard = shot === 'home', sw = still ? 0 : onBoard ? 0.42 : 0.5;
      const ox = Math.sin(now * 0.31) * sw + mouse.sx * (still ? 0 : onBoard ? 0.85 : 0.7), oy = Math.sin(now * 0.23 + 1) * sw * 0.45 - mouse.sy * (still ? 0 : 0.35);
      tmp.v.copy(cam.p); tmp.v.x += ox; tmp.v.y += oy;
      if (!onBoard) { const inn = (still ? 0 : smooth(push) * 1.5) + zoom * zoom * 2.6; tmp.w.copy(cam.t).sub(cam.p).normalize(); tmp.v.addScaledVector(tmp.w, inn); }
      if (shot === 'finale' && !still) { const a = Math.sin(now * 0.25) * 0.28; tmp.v.x += Math.sin(a) * 10; }
      if (shake > 0.01) { tmp.v.x += Math.sin(now * 61) * shake * 0.16; tmp.v.y += Math.sin(now * 53 + 2) * shake * 0.14; }
      camera.position.copy(tmp.v); camera.up.set(0, 1, 0); camera.lookAt(cam.t); camera.fov = FOV - beat * 1.1 - zoom * zoom * 3 + kick * 2.2; camera.updateProjectionMatrix(); camera.updateMatrixWorld();

      // moods
      const mk = 1 - Math.exp(-4 * dt); uMood.value.lerp(tmp.w.set(mood.tint.r, mood.tint.g, mood.tint.b), mk);
      wash.color.setRGB(uMood.value.x + 0.1, uMood.value.y + 0.15, uMood.value.z + 0.3); wash.intensity = 5;
      flash.multiplyScalar(Math.exp(-5 * dt)); fin.uniforms.flash.value.copy(flash); fin.uniforms.ca.value = kick * 0.035 + shake * 0.03;

      // board
      sweepAt -= dt; if (sweepAt <= 0) { sweepAt = 6.5; uSweep.value = -22; } uSweep.value += dt * (still ? 0 : 17);
      const arr = tileState.array;
      for (const t of tiles) {
        const h = t.home; let sx = 1; t.hover = near(t.hover, t.over && !t.used && !away ? 1 : 0, 12, dt); t.glow = near(t.glow, 0, 2.2, dt);
        if (!t.fly || t.fly.how !== 'x') {
          t.pos.set(h.x, h.y, h.z + (t.used ? -0.35 : (still ? 0 : Math.sin(now * 0.9 + t.ph) * 0.07) + t.hover * 0.85));
          tmp.e.set(still || t.used ? 0 : Math.sin(now * 0.7 + t.ph) * 0.012 - t.hover * mouse.ty * 0.16, still || t.used ? 0 : Math.cos(now * 0.6 + t.ph * 2) * 0.014 + t.hover * mouse.tx * 0.2, 0); t.q.setFromEuler(tmp.e); t.s = 1;
        }
        if (t.dealAt >= 0) {
          const k = clamp((now - t.dealAt) / (t.kind === 'fly' ? 0.75 : 0.5), 0, 1);
          if (still) t.dealAt = -1;
          else if (t.kind === 'fly') { const e = E.back(k); t.pos.x += Math.sin(t.ph * 5) * 14 * (1 - e); t.pos.y += Math.cos(t.ph * 3) * 9 * (1 - e); t.pos.z += -30 * (1 - e); tmp.e.set((1 - e) * 2.4, (1 - e) * (t.ph - 3), 0); t.q.multiply(tmp.q.setFromEuler(tmp.e)); t.s = clamp(k * 3, 0.001, 1); }
          else { tmp.e.set(0, (1 - E.io(k)) * Math.PI * 2, 0); t.q.multiply(tmp.q.setFromEuler(tmp.e)); t.pos.z += Math.sin(k * Math.PI) * 0.8; }
          if (k >= 1) { t.dealAt = -1; t.glow = 0.5; }
        }
        let used = t.used ? 1 : 0, dim = 1;
        if (t === hero) {
          const sp = heroSpot(), f = t.fly; used = 0; let k = 1; if (f) { f.t += dt; k = clamp(f.t / (still ? 0.01 : f.d), 0, 1); }
          const e = E.io(k), fx = f ? f.from : sp.p; const mid = tmp.w.set(mix(fx.x, sp.p.x, 0.3), 11.5, 6);
          const a = (1 - e) * (1 - e), b = 2 * e * (1 - e), c = e * e; t.pos.set(a * fx.x + b * mid.x + c * sp.p.x, a * fx.y + b * mid.y + c * sp.p.y, a * fx.z + b * mid.z + c * sp.p.z); t.pos.y += still ? 0 : Math.sin(now * 1.3) * 0.12 * e;
          let spin = e * Math.PI * 4; if (t.spinAt) { const q = clamp((now - t.spinAt) / 0.7, 0, 1); spin += E.io(q) * Math.PI * 2; if (q >= 1) t.spinAt = 0; }
          tmp.e.set(0, spin - 0.3 * e + (still ? 0 : Math.sin(now * 0.8) * 0.12 * e), 0); t.q.setFromEuler(tmp.e); t.s = mix(1, sp.s, e) * (1 - hs); t.glow = Math.max(t.glow, 0.25 + beat);
        } else if (t.fly) {
          const f = t.fly; f.t += dt; const k = clamp(f.t / (still ? 0.01 : f.d), 0, 1);
          if (f.how === 'back') { const e = E.io(k); used = 0; t.pos.lerpVectors(f.from, tmp.w.copy(t.pos), e); t.pos.z += Math.sin(k * Math.PI) * 4; t.q.copy(f.q).slerp(tmp.q.identity(), e); t.s = mix(f.s, 1, e); if (k >= 1) t.fly = null; }
          else if (f.how === 'drop') { used = 0; t.pos.copy(f.from); t.pos.y -= 9 * k * k; tmp.e.set(k * 2.2, k * 1.1, k * 0.8); t.q.copy(f.q).multiply(tmp.q.setFromEuler(tmp.e)); t.s = f.s * (1 - k * 0.35); dim = 1 - k * 0.8; if (k >= 1) t.fly = null; }
          else { used = 0; const g = heroGoal == null ? f.from : gemPos(heroGoal), e = E.in(k); t.pos.lerpVectors(f.from, g, e); t.pos.y += Math.sin(k * Math.PI) * 1.4; tmp.e.set(0, k * 9, 0); t.q.copy(f.q).multiply(tmp.q.setFromEuler(tmp.e)); t.s = f.s * (1 - e * 0.98); t.glow = 1 + k; if (k >= 1) t.fly = null; }
        }
        sx = Math.max(0.0001, t.s); tmp.m.compose(t.pos, t.q, tmp.w.set(sx, sx, sx)); if (tilesMesh) tilesMesh.setMatrixAt(t.i, tmp.m);
        arr[t.i * 4] = VALUES.indexOf(t.value); arr[t.i * 4 + 1] = used; arr[t.i * 4 + 2] = t.glow + t.hover * 0.75; arr[t.i * 4 + 3] = dim;
      }
      hs = near(hs, hideHero, 10, dt); if (tilesMesh) { tilesMesh.instanceMatrix.needsUpdate = true; tileState.needsUpdate = true; }
      heads.forEach((h, i) => { const hk = clamp((now - headAt - i * 0.06) / 0.55, 0, 1); h.mesh.visible = hk > 0; h.mesh.scale.set(Math.max(0.001, E.back(hk)), 1, 1); h.mesh.position.copy(h.home); if (!still) { h.mesh.position.z += Math.sin(now * 0.8 + i) * 0.05; h.mesh.rotation.set(Math.sin(now * 0.6 + i) * 0.02, Math.cos(now * 0.5 + i) * 0.014, 0); } });

      // clock ring
      const want = clock.on ? clock.left : clock.shown; const full = state && state.phase === 'question' && !state.running && !state.timeUp && !state.revealing;
      clock.shown = full ? Math.min(clock.n, clock.shown + dt * clock.n / 0.95) : near(clock.shown, want, 9, dt);
      floorU.uN.value = clock.n; floorU.uLeft.value = clock.shown; floorU.uClock.value = near(floorU.uClock.value, clock.on, 6, dt); floorU.uHot.value = near(floorU.uHot.value, clock.hot, 6, dt); floorU.uPulse.value += dt;
      const turn = state && state.active === 2 ? 1 : 0; floorU.uTurn.value = near(floorU.uTurn.value, turn, 5, dt);

      // podiums
      teams.forEach((t, k) => {
        t.x = near(t.x, t.tx, 3.2, dt); t.z = near(t.z, t.tz, 3.2, dt); t.lift = near(t.lift, t.tl, 1.7, dt); t.g.position.set(t.x, t.lift, t.z); t.g.rotation.y = near(t.g.rotation.y, mode === 'finale' ? -t.side * 0.12 : -t.side * 0.34, 3, dt);
        if (t.lift < 0.01 && !t.tl) t.column.visible = false; t.column.scale.y = Math.max(0.01, t.lift);
        t.turn = near(t.turn, turn === k && mode !== 'finale' ? 1 : 0, 6, dt); t.boost = near(t.boost, 0, 1.6, dt);
        if (Math.abs(t.shown - t.score) > 0.5) { const st = Math.max(Math.abs(t.score - t.shown) * 3.2, 60) * dt; t.shown = t.shown < t.score ? Math.min(t.score, t.shown + st) : Math.max(t.score, t.shown - st); } else t.shown = t.score;
        if (camera.position.y < 13) drawTeam(t);
        const p = 1 + t.boost * 1.6 + t.turn * 0.35 * (still ? 1 : 1 + 0.5 * Math.sin(now * 3)); t.lamp.color.copy(lin('#ff9a2a', 1.9 * floorU.uPower.value + 0.5)); t.gem.material.emissiveIntensity = p; t.halo.material.color.copy(lin(TEAM_HEX[k], 1.2 + t.boost * 2.4 + t.turn * 0.9));
        const gy = 3.32 + (still ? 0 : Math.sin(now * 1.4 + k * 2) * 0.09), gs = 1 + t.boost * 0.55; t.gem.position.y = gy; t.gem.rotation.y = still ? 0.5 : now * (0.7 + t.boost * 4); t.gem.scale.set(gs, gs * 1.5, gs); t.halo.position.y = gy; t.halo.rotation.set(Math.PI / 2 + Math.sin(now * 0.9 + k) * 0.3, Math.cos(now * 0.7) * 0.25, 0); t.halo.scale.setScalar(1 + t.boost * 0.7);
        const vis = !(mode === 'finale' && trophy.want && Math.abs(trophy.x - t.tx) < 0.5); t.gem.visible = t.halo.visible = vis;
      });

      // host
      bot.wave = Math.max(0, bot.wave - dt); bot.cheer = Math.max(0, bot.cheer - dt); bot.hop = near(bot.hop, 0, 3, dt);
      bot.pos.x = near(bot.pos.x, bot.to.x, 3.4, dt); bot.pos.y = near(bot.pos.y, bot.to.y, 3.4, dt); bot.pos.z = near(bot.pos.z, bot.to.z, 3.4, dt); if (mode === 'stage') bot.to.set(-PODIUM_X * 1.06, 5.1, 0);
      const vx = bot.to.x - bot.pos.x, ch = bot.cheer > 0 ? 1 : 0; bot.ch = near(bot.ch || 0, ch, 7, dt); bot.wv = near(bot.wv || 0, bot.wave > 0 ? 1 : 0, 7, dt); bot.sadk = near(bot.sadk || 0, bot.mood === 'sad' ? 1 : 0, 5, dt); bot.th = near(bot.th || 0, bot.mood === 'think' || bot.mood === 'wide' ? 1 : 0, 5, dt);
      const bob = still ? 0 : Math.sin(now * 1.6) * 0.1 + Math.abs(Math.sin(now * 6.5)) * 0.34 * bot.ch + bot.hop * Math.abs(Math.sin(now * 9)) * 0.25;
      bot.g.position.set(bot.pos.x, bot.pos.y + bob - bot.sadk * 0.25, bot.pos.z); const face = Math.atan2(camera.position.x - bot.pos.x, camera.position.z - bot.pos.z);
      bot.g.rotation.set(still ? 0 : Math.sin(now * 1.1) * 0.03, face * 0.8 + (still ? 0 : Math.sin(now * 0.6) * 0.1) + bot.th * 0.25 * -Math.sign(bot.pos.x || 1), clamp(-vx * 0.12, -0.35, 0.35) + (still ? 0 : Math.sin(now * 6.5) * 0.08 * bot.ch));
      bot.head.rotation.set(bot.sadk * 0.32 + (still ? 0 : Math.sin(now * 0.9) * 0.05) - bot.ch * 0.12, (still ? 0 : Math.sin(now * 0.47) * 0.16), (still ? 0 : Math.sin(now * 0.7) * 0.05) + bot.th * 0.12);
      const wa = Math.sin(now * 9) * 0.35;
      bot.armR.rotation.set(-0.15, 0, mix(mix(0.28, 2.5 + wa, bot.wv), 2.6 + Math.sin(now * 13) * 0.25, bot.ch)); bot.armR.el.rotation.set(-0.5 * (1 - bot.wv), 0, bot.wv * 0.5);
      bot.armL.rotation.set(-0.15 - bot.th * 0.9, bot.th * 0.3, mix(-0.28, -2.6 - Math.sin(now * 13 + 1) * 0.25, bot.ch)); bot.armL.el.rotation.set(-0.5 - bot.th * 1.45, 0, bot.th * 0.35);
      bot.blinkAt -= dt; if (bot.blinkAt < -0.13) bot.blinkAt = 2 + Math.random() * 3; drawFace(bot.blinkAt < 0 && !['star', 'happy', 'sad'].includes(bot.mood) ? 'blink' : bot.mood);

      // crowd, beams, hologram
      crowdU.uJump.value = near(crowdU.uJump.value, still ? 0 : jumpTo, 5, dt);
      beamNow.k = near(beamNow.k, beamMood.k, 4, dt); beamNow.converge = near(beamNow.converge, beamMood.converge, 3.2, dt); beamNow.c1.lerp(beamMood.c1, mk); beamNow.c2.lerp(beamMood.c2, mk); beamPh += dt * (still ? 0 : beamMood.speed);
      beams.forEach((b, i) => {
        if (!b.m.visible) return; const c = i % 2 ? beamNow.c2 : beamNow.c1, w = 6.6; b.u.uC.value.set(c.r, c.g, c.b); b.u.uK.value = beamNow.k;
        const cx = Math.sin(beamPh * 1.1 + i * 1.7) * w + b.from.x * 0.35, cz = Math.cos(beamPh * 0.9 + i * 2.3) * 4 - 1.5; const cv = beamNow.converge;
        if (cv >= 0) b.to.set(mix(cx, Math.sin(beamPh * 1.7 + i) * 0.7, cv), 0, mix(cz, -1, cv)); else b.to.set(mix(cx, b.from.x * 2.1, -cv), 0, mix(cz, b.from.z * 1.6 - 2, -cv));
        const d = tmp.v.copy(b.to).sub(b.from), len = d.length() * 1.12; d.normalize(); b.m.position.copy(b.from); b.m.quaternion.setFromUnitVectors(tmp.dn, d); const r = 1.35 - 0.45 * Math.max(0, cv); b.m.scale.set(r, len, r);
      });
      const hk = away && (mode === 'stage') && !wheel.want ? 1 : 0; holo.material.uniforms.uK.value = near(holo.material.uniforms.uK.value, hk * (0.8 + zoom * 1.2 + beat * 0.4), 5, dt); holo.visible = holo.material.uniforms.uK.value > 0.01;
      { const m = uMood.value, u = holo.material.uniforms.uC.value; u.set(0.12 + m.x * 1.2, 0.6 + m.y * 0.6 - m.x * 0.35, 1.35 - m.x * 1.0); }

      // effects
      bursts.forEach((b) => { if (!b.m.visible) return; b.t += dt; b.u.uT.value = b.t; if (b.t > b.u.uLife.value) b.m.visible = false; });
      if (shock.m.visible) { shock.t += dt; const k = shock.t / shock.d; shock.u.uK.value = E.out(clamp(k, 0, 1)); shock.m.quaternion.copy(camera.quaternion); if (k >= 1) shock.m.visible = false; }
      if (warp > 0) { warp = Math.max(0, warp - dt / 1.35); streakU.uK.value = Math.min(1, warp * 1.6); streakU.uZ.value += dt * (30 + 190 * warp); if (!warp) streaks.visible = false; }
      if (conf.m.visible) {
        let live = 0; conf.p.forEach((c, i) => {
          if (c.on) { live++; c.v.y -= 9 * dt; const dr = Math.exp(-1.5 * dt); c.v.multiplyScalar(dr); if (c.v.y < -2.4) c.v.y = -2.4; c.p.addScaledVector(c.v, dt); c.p.x += Math.sin(now * 3 + i) * 0.5 * dt; c.r.addScaledVector(c.w, dt); if (c.p.y < 0.03) c.on = false; }
          tmp.e.set(c.r.x, c.r.y, c.r.z); tmp.q.setFromEuler(tmp.e); const s = c.on ? 1 : 0.0001; tmp.m.compose(c.p, tmp.q, tmp.w.set(s, s, s)); conf.m.setMatrixAt(i, tmp.m);
        }); conf.m.instanceMatrix.needsUpdate = true; if (!live) conf.m.visible = false;
      }
      if (orbs.m.visible) { orbs.t += dt; let live = false; for (let i = 0; i < orbs.N; i++) { const k = clamp((orbs.t - i * 0.028) / 0.75, 0, 1), e = E.io(k); if (k < 1) live = true; tmp.v.lerpVectors(orbs.a, orbs.b, e); tmp.v.y += Math.sin(k * Math.PI) * orbs.h + Math.sin(i * 2.4) * 0.3; tmp.v.z += Math.cos(i * 1.7) * 0.5 * Math.sin(k * Math.PI); const s = k <= 0 || k >= 1 ? 0.0001 : 0.6 + 0.6 * Math.sin(k * Math.PI); tmp.m.compose(tmp.v, tmp.q.identity(), tmp.w.set(s, s, s)); orbs.m.setMatrixAt(i, tmp.m); } orbs.m.instanceMatrix.needsUpdate = true; if (!live) orbs.m.visible = false; }

      // wheel
      if (wheel.g.visible) {
        wheel.on = near(wheel.on, wheel.want, wheel.want ? 9 : 14, dt); const s = Math.max(0.001, wheel.on); wheel.g.scale.setScalar(s); if (!wheel.want && wheel.on < 0.02) wheel.g.visible = false;
        const k = clamp((clockNow() - wheel.t0) / wheel.ms, 0, 1), e = 1 - Math.pow(1 - k, 3.4), a = mix(wheel.a0, wheel.a1, e); wheel.disc.rotation.z = a; const st = (Math.PI * 2) / Math.max(1, wheel.n), id = Math.floor(a / st + 0.5);
        if (id !== wheel.last) { if (wheel.last && wheel.tick && k < 1) wheel.tick(wheel.labels[((id % wheel.n) + wheel.n) % wheel.n], k); wheel.last = id; wheel.kick = 1; }
        wheel.kick = near(wheel.kick, 0, 14, dt); wheel.ptr.rotation.z = wheel.kick * 0.32 * (k < 1 ? 1 : 0); wheel.g.rotation.y = still ? 0 : Math.sin(now * 0.9) * 0.1;
        const bl = wheel.bulbs; for (let i = 0; i < bl.count; i++) { const on = k >= 1 ? 0.5 + 0.5 * Math.sin(now * 7) : (Math.floor(now * 9) + i) % 4 === 0 ? 1 : 0.12; bl.setColorAt(i, tmpc.setRGB(3.2 * on + 0.2, 2.1 * on + 0.12, 0.7 * on + 0.04)); } bl.instanceColor.needsUpdate = true;
      }
      // trophy
      trophy.on = near(trophy.on, trophy.want, 2.6, dt); trophy.g.visible = trophy.on > 0.01; if (trophy.g.visible) { const e = trophy.on; trophy.g.position.set(trophy.x, trophy.y - 0.35 + (1 - e) * 7 + (still ? 0 : Math.sin(now * 1.5) * 0.09), 0.1); trophy.g.scale.setScalar(0.35 + 0.5 * e); trophy.g.rotation.y = still ? 0.4 : now * 1.1; trophy.ring.rotation.z = now * 2; }
      sky.position.copy(camera.position); stars.position.copy(camera.position);
      // light and dark on the floor
      for (let i = 0; i < 6; i++) { const b = beams[i], c = b.u.uC.value; floorU.uPool.value[i].set(b.to.x, b.to.z, b.m.visible ? beamNow.k : 0); floorU.uPoolC.value[i].copy(c); }
      teams.forEach((t, k) => floorU.uDark.value[k].set(t.x, t.z, 1.95, 0.72)); { const y = bot.g.position.y; floorU.uDark.value[2].set(bot.g.position.x, bot.g.position.z, 1 + y * 0.12, clamp(0.62 - y * 0.075, 0, 0.6)); }
      floorU.uDark.value[3].set(wheel.g.position.x, wheel.g.position.z, 2.4, wheel.g.visible ? 0.4 * wheel.on : 0);
    }
    const smooth = (x) => x * x * (3 - 2 * x); const tmpc = new T.Color(); let beamPh = 0, sweepAt = 2, hs = 0;
    mouse.tx = 0; mouse.ty = 0;

    function draw() {
      renderer.info.reset(); const mir = tier.mirror > 0 && camera.position.y < 12.5 && !asleep; floorU.uMirOn.value = mir ? 1 : 0;
      floor.visible = camera.position.y < 14.5; shade.visible = floor.visible && tier.shadow > 0; renderer.shadowMap.needsUpdate = shade.visible; if (mir) renderMirror(); renderer.setRenderTarget(rt); renderer.render(scene, camera);
      let src = rt; levels.forEach((l, i) => { thr.uniforms.t.value = src.texture; thr.uniforms.first.value = i ? 0 : 1; thr.uniforms.px.value.set(1 / src.width, 1 / src.height); pass(thr, l); src = l; });
      renderer.autoClear = false; for (let i = levels.length - 1; i > 0; i--) { ups.uniforms.t.value = levels[i].texture; ups.uniforms.px.value.set(1 / levels[i].width, 1 / levels[i].height); pass(ups, levels[i - 1]); } renderer.autoClear = true;
      fin.uniforms.t.value = rt.texture; fin.uniforms.b.value = levels[0].texture; fin.uniforms.bk.value = 0.36 / Math.sqrt(levels.length); pass(fin, ldr);
      edge.uniforms.t.value = ldr.texture; pass(edge, null);
    }

    // ------------------------------------------------------------------ loop and quality
    let raf = 0, last = 0, times = [], graceUntil = 0, before = 0, settled = false;
    const remember = (n) => { try { localStorage.setItem('sgt:gfx', n + ':' + Date.now()); } catch (e) { /* ignore */ } };
    // How long the graphics card itself works on a frame (Chrome and Edge on computers): there is no other honest way to
    // know that there is room for more. Frames alone only say "60", with the card half asleep or about to choke.
    const gl = renderer.getContext(), clockExt = !FORCED && !MANUAL && gl.getExtension('EXT_disjoint_timer_query_webgl2');
    let asked = [], costs = [], ticks = 0, noUltra = false;
    function timed(f) {
      if (!clockExt || settled || ++ticks % 6 || asked.length > 3) return f();
      const q = gl.createQuery(); gl.beginQuery(clockExt.TIME_ELAPSED_EXT, q); f(); gl.endQuery(clockExt.TIME_ELAPSED_EXT); asked.push(q);
    }
    function readClock() {
      while (asked.length && gl.getQueryParameter(asked[0], gl.QUERY_RESULT_AVAILABLE)) {
        const q = asked.shift(); if (!gl.getParameter(clockExt.GPU_DISJOINT_EXT) && performance.now() > graceUntil) costs.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q);
      }
      if (costs.length < 24) return; const m = costs.sort((a, b) => a - b)[18]; costs = []; api.gpu = m;
      if (tierName === 'high' && !noUltra && m < 4 && innerWidth * innerHeight < 4.2e6) setTier('ultra'); // (ultra asks for about twice as much: 8 of the 16 ms of a frame)
      else if (tierName === 'ultra' && m > 9) { noUltra = true; setTier('high'); }
    }
    function setTier(n) { tierName = n; tier = TIERS[n]; api.tier = n; resize(); graceUntil = performance.now() + 2500; }
    function measure(ms) {
      if (FORCED || settled || ms > 400 || performance.now() < graceUntil) return; times.push(ms); if (times.length < 50) return;
      const m = times.slice().sort((a, b) => a - b)[25]; times = [];
      if (tierName === 'ultra' && m > 18.5) { noUltra = true; setTier('high'); return; } // (never at the price of a frame)
      if (m <= 25) return;
      const i = ORDER.indexOf(tierName);
      // Lowering did not help and frames come at a steady 30 a second: the browser is saving battery, not struggling.
      if (before && m < 36 && m > before * 0.93) { settled = true; if (i > 1) setTier(ORDER[i - 1]); return; }
      before = m;
      if (i < ORDER.length - 1) { setTier(ORDER[i + 1]); remember(tierName); }
      else if (squeeze > 0.6) { squeeze = 0.55; setTier(tierName); }
      else if (m > 70 && mode === 'board' && !away) stopAll('slow');
    }
    function loop(t) {
      raf = requestAnimationFrame(loop); const ms = t - last; last = t; if (MANUAL) return;
      measure(ms); try { update(Math.min(0.05, Math.max(0, ms / 1000))); timed(draw); if (clockExt) readClock(); } catch (e) { console.error('[sgt] 3D arena stopped', e); stopAll('error: ' + (e && e.message)); }
    }
    function wake() { asleep = false; if (!raf && active && !document.hidden) { last = performance.now(); graceUntil = last + 2500; raf = requestAnimationFrame(loop); } }
    function halt() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    function stopAll(why) {
      active = false; api.on = false; api.why = why; halt(); document.body.classList.remove('sgt3d', 'sgt-away'); canvas.remove(); if (window.SGTBg) window.SGTBg.start();
      if (why === 'slow') remember('off');
      try { renderer.dispose(); } catch (e) { /* ignore */ }
    }
    // The graphics card restarted (driver update, laptop waking up): the arena is built again with the newest state.
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault(); if (!active) return; const s = api.state;
      stopAll('context lost'); api.sync = (n) => { api.pending = n; }; api.pending = s;
      if (++rebuilt <= 3) setTimeout(boot, 800 * rebuilt);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); else if (!asleep) wake(); });
    let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (active) { resize(); relay = 3; } }, 120); });
    addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; const c = e.target && e.target.closest ? e.target.closest('[data-cell]') : null; if (c) { const r = c.getBoundingClientRect(); mouse.tx = (e.clientX - r.left) / r.width * 2 - 1; mouse.ty = (e.clientY - r.top) / r.height * 2 - 1; } const id = c && c.getAttribute('data-cell'); tiles.forEach((t) => { t.over = !!id && t.id === id; }); }, { passive: true });
    // During the applause any click goes straight back to the board.
    addEventListener('pointerdown', () => { if (active && mode === 'show' && homeAt && homeAt - now > 0.25) homeAt = now; }, true);

    document.body.appendChild(canvas); active = true; resize(); update(0.001);
    renderer.compile(scene, camera); draw(); // builds every shader while the cover is still on screen
    api.on = true; api.tier = tierName; api.sync = (s) => { api.state = s; try { sync(s); } catch (e) { console.error('[sgt]', e); stopAll('error: ' + e.message); } }; api.cue = (n, d) => { try { cue(n, d); } catch (e) { console.error('[sgt]', e); stopAll('error: ' + e.message); } };
    api.step = (s) => { if (asleep) return; const n = Math.max(1, Math.round(s / 0.0333)); for (let i = 0; i < n; i++) update(s / n); draw(); };
    api.info = () => ({ tier: tierName, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, w: W, h: H, shot, mode, now, away });
    document.body.classList.add('sgt3d'); if (window.SGTBg) window.SGTBg.stop();
    if (api.pending) { const s = api.pending; api.pending = null; api.sync(s); if (!s.intro) { relay = 3; IDLE(); wake(); } }
    if (new Set(params.keys()).has('gfx')) document.documentElement.setAttribute('data-sgt', 'ready');
    dispatchEvent(new Event('sgt:ready'));
  }
  // The game may call sync() before the arena exists: keep the newest state for it.
  api.sync = (s) => { api.pending = s; };
})();
