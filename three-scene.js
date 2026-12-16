/* =========================================================
   DOBO SHOWCASE — 3D layer (Three.js)
   - Hero: liquid-chrome blob with orbit rings and particles
   - Audience cards: one glossy object per audience
   - Creators: glowing blob that travels as you scroll
   - CTA: slow chrome ring
   Every scene pauses when off screen. If WebGL is missing,
   nothing here runs and the CSS visuals stay in place.
   ========================================================= */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const isTouch = matchMedia("(hover: none)").matches;
const small = Math.min(innerWidth, innerHeight) < 700;
const DPR = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
const LIME = new THREE.Color("#c8ff3e");
const VIOLET = new THREE.Color("#8b6cff");
const EMBER = new THREE.Color("#ff6b4a");

const webglOK = (() => {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
})();

/* ---------- Shared pointer + scroll state ---------- */
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
if (!isTouch) {
  addEventListener("mousemove", (e) => {
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = -((e.clientY / innerHeight) * 2 - 1);
  }, { passive: true });
}
let scrollV = 0, lastScroll = scrollY;

/* ---------- Generic stage: one renderer per container ---------- */
const stages = [];
function createStage(container, { fov = 35, z = 7, env = true, build }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(DPR);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.className = "stage__canvas";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
  camera.position.z = z;

  if (env) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }

  const stage = { container, renderer, scene, camera, visible: false, w: 1, h: 1, t: 0 };
  stage.update = build(stage) || (() => {});

  const resize = () => {
    const r = container.getBoundingClientRect();
    stage.w = Math.max(1, r.width); stage.h = Math.max(1, r.height);
    renderer.setSize(stage.w, stage.h, false);
    camera.aspect = stage.w / stage.h;
    camera.updateProjectionMatrix();
    stage.onResize?.();
  };
  new ResizeObserver(resize).observe(container);
  resize();

  new IntersectionObserver(([e]) => { stage.visible = e.isIntersecting; }, { rootMargin: "120px" }).observe(container);
  stages.push(stage);
  return stage;
}

const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  pointer.sx += (pointer.x - pointer.sx) * 0.05;
  pointer.sy += (pointer.y - pointer.sy) * 0.05;
  const s = scrollY;
  scrollV += ((s - lastScroll) - scrollV) * 0.1;
  lastScroll = s;
  for (const st of stages) {
    if (!st.visible) continue;
    st.t += dt;
    st.update(st.t, dt);
    st.renderer.render(st.scene, st.camera);
  }
  requestAnimationFrame(loop);
}

/* ---------- GLSL: 3D simplex noise (Ashima Arts, MIT) ---------- */
const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

/* ---------- Shared blob vertex shader: noise-displaced sphere ---------- */
const BLOB_VERT = /* glsl */ `
      uniform float uTime, uAmp, uFreq; uniform vec2 uMouse;
      varying vec3 vN; varying vec3 vV; varying float vNoise;
      ${NOISE}
      float field(vec3 d){
        vec3 q = d * uFreq + vec3(uMouse * .35, 0.);
        return snoise(q + vec3(uTime*.12, uTime*.08, -uTime*.05)) * .8
             + snoise(q * 1.9 - uTime*.09) * .14;
      }
      vec3 disp(vec3 p){ vec3 d = normalize(p); return d * (1. + uAmp * field(d)); }
      void main(){
        vec3 n0 = normalize(position);
        vec3 t = normalize(cross(n0, abs(n0.y) > .99 ? vec3(1.,0.,0.) : vec3(0.,1.,0.)));
        vec3 b = cross(n0, t);
        float e = .012;
        vec3 p0 = disp(position), p1 = disp(position + t*e), p2 = disp(position + b*e);
        vec3 n = normalize(cross(p1 - p0, p2 - p0));
        vNoise = field(n0);
        vec4 wp = modelMatrix * vec4(p0, 1.);
        vN = normalize(mat3(modelMatrix) * n);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`;

/* ---------- Hero: liquid chrome blob ---------- */
function heroScene(stage) {
  const { scene, camera } = stage;
  const group = new THREE.Group();
  scene.add(group);

  const uniforms = {
    uTime: { value: 0 }, uAmp: { value: 0.12 }, uFreq: { value: 0.85 },
    uMouse: { value: new THREE.Vector2() },
    uC1: { value: LIME.clone() }, uC2: { value: VIOLET.clone() }, uC3: { value: EMBER.clone() },
  };
  const blobMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: BLOB_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uC1, uC2, uC3;
      varying vec3 vN; varying vec3 vV; varying float vNoise;
      // Dark studio: neutral softboxes, coloured light only from the sides
      vec3 studio(vec3 r){
        vec3 c = mix(vec3(.006,.006,.009), vec3(.03,.03,.038), smoothstep(-1., 1., r.y));
        c += vec3(1.,.98,.95) * smoothstep(.66, .72, r.y) * 1.4;                          // overhead softbox, crisp edge
        c += vec3(.95) * smoothstep(.84, .9, r.x) * smoothstep(.5, .3, abs(r.y)) * 1.1;    // tall strip, right
        c += vec3(.6) * smoothstep(.9, .95, -r.x) * smoothstep(.4, .2, abs(r.y - .1)) * .7;// small strip, left
        c += uC1 * smoothstep(.5, .95, r.x) * smoothstep(-.1, -.7, r.y) * .9;              // lime kicker, low right
        c += uC2 * smoothstep(.6, 1., -r.x) * smoothstep(.0, -.5, r.y) * .6;               // violet, low left
        c += uC3 * smoothstep(.9, 1., -r.y) * .12;                                       // ember floor bounce
        return c;
      }
      void main(){
        vec3 n = normalize(vN), v = normalize(vV);
        vec3 r = reflect(-v, n);
        float fr = pow(1. - max(dot(n, v), 0.), 3.);
        vec3 col = studio(r) * .95;
        // thin-film shimmer, kept subtle
        vec3 film = .5 + .5 * cos(6.2831 * (vec3(0., .33, .67) + fr*.8 + vNoise*.35 + uTime*.03));
        col *= mix(vec3(1.), .6 + film*.8, .18);
        // coloured rim: lime on the right, violet on the left
        vec3 rimC = mix(uC2, uC1, smoothstep(-.4, .5, n.x + n.y*.25));
        col += rimC * fr * 1.25;
        col = col / (1. + col);
        col = pow(col, vec3(.88));
        gl_FragColor = vec4(col, 1.);
      }`,
  });
  const detail = small ? 28 : 56;
  const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1, detail), blobMat);
  group.add(blob);

  // Orbit rings + a small moon riding the first one
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xf3f0e8, transparent: true, opacity: 0.22 });
  const rings = [1.75, 2.15].map((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0045, 8, 256), ringMat.clone());
    m.rotation.set(Math.PI * (0.5 + 0.09 * (i ? -1 : 1)), 0.32 * (i ? -1 : 1), 0);
    m.material.opacity = i ? 0.12 : 0.24;
    group.add(m);
    return m;
  });
  const moon = new THREE.Mesh(new THREE.SphereGeometry(0.07, 32, 32), new THREE.MeshBasicMaterial({ color: LIME }));
  rings[0].add(moon);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: LIME, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  moonGlow.scale.setScalar(0.7);
  moon.add(moonGlow);

  // Particle halo
  const N = small ? 500 : 1000;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
  const palette = [LIME, VIOLET, new THREE.Color("#f3f0e8"), EMBER];
  for (let i = 0; i < N; i++) {
    const r = 1.55 + Math.pow(Math.random(), 2.2) * 2.1;
    const a = Math.random() * Math.PI * 2;
    const y = (Math.random() - 0.5) * (0.2 + r * 0.08);
    pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    const c = palette[Math.random() < 0.8 ? 2 : Math.floor(Math.random() * 2)];
    col.set([c.r, c.g, c.b], i * 3);
    size[i] = Math.random() * 1.3 + 0.35;
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  pg.setAttribute("color", new THREE.BufferAttribute(col, 3));
  pg.setAttribute("size", new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPR: { value: DPR }, uFade: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float size; attribute vec3 color; varying vec3 vC; varying float vA;
      uniform float uTime, uPR;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_PointSize = size * uPR * (26. / -mv.z);
        vA = .35 + .65 * (.5 + .5 * sin(uTime * 1.6 + position.x * 7. + position.z * 5.));
        vC = color;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA; uniform float uFade;
      void main(){
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, 0., d);
        gl_FragColor = vec4(vC, a * a * vA * .7 * uFade);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  points.rotation.x = 0.28;
  group.add(points);

  // Layout: blob sits upper-right on wide screens, top-centre on tall ones
  const base = { x: 0, y: 0, s: 1 };
  stage.onResize = () => {
    const vh = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    const vw = vh * camera.aspect;
    if (camera.aspect > 1.15) { base.x = vw * 0.2; base.y = vh * 0.13; base.s = Math.min(1.35, vh * 0.17); }
    else { base.x = 0; base.y = vh * 0.2; base.s = Math.min(vw * 0.24, 1.1); }
  };
  stage.onResize();

  // Intro: grows in after the preloader
  let intro = 0, introTarget = window.__doboIntro ? 1 : 0;
  addEventListener("dobo:intro", () => (introTarget = 1));
  setTimeout(() => (introTarget = 1), 4500);

  const canvas = stage.renderer.domElement;
  return (t) => {
    intro += (introTarget - intro) * 0.035;
    const p = Math.min(Math.max(scrollY / innerHeight, 0), 1);
    const ease = 1 - Math.pow(1 - intro, 3);

    uniforms.uTime.value = t;
    uniforms.uAmp.value = 0.1 + 0.035 * Math.sin(t * 0.6) + p * 0.16 + Math.min(Math.abs(scrollV) * 0.004, 0.12);
    uniforms.uMouse.value.set(pointer.sx, pointer.sy);
    points.material.uniforms.uTime.value = t;

    group.position.set(base.x + pointer.sx * 0.18, base.y + pointer.sy * 0.12 + p * 1.6, 0);
    group.scale.setScalar(base.s * (0.55 + 0.45 * ease) * (1 + p * 0.25));
    blob.rotation.set(pointer.sy * 0.35 + t * 0.05, pointer.sx * 0.5 + t * 0.12 + p * 1.4, 0);
    rings[0].rotation.z = t * 0.22;
    rings[1].rotation.z = -t * 0.14;
    moon.position.set(Math.cos(t * 0.9) * 1.75, Math.sin(t * 0.9) * 1.75, 0);
    points.rotation.y = t * 0.035 + pointer.sx * 0.15;
    canvas.style.opacity = (ease * (1 - p * 0.85)).toFixed(3);
  };
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.3, "rgba(255,255,255,.35)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------- Creators: glowing blob that travels with scroll ---------- */
function glowScene(stage) {
  const { scene, camera } = stage;
  const section = stage.container.closest(".creators") || stage.container;
  let cols = (window.DOBO_CREATORS || []).map((c) => new THREE.Color(c.color || "#c8ff3e"));
  if (cols.length < 2) cols = [LIME, VIOLET, EMBER];

  const uniforms = {
    uTime: { value: 0 }, uAmp: { value: 0.14 }, uFreq: { value: 1.05 },
    uMouse: { value: new THREE.Vector2() },
    uA: { value: cols[0].clone() }, uB: { value: cols[1].clone() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: BLOB_VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uA, uB;
      varying vec3 vN; varying vec3 vV; varying float vNoise;
      void main(){
        vec3 n = normalize(vN), v = normalize(vV);
        float facing = max(dot(n, v), 0.);
        float fr = pow(1. - facing, 2.2);
        float bands = .5 + .5 * sin(vNoise * 9. + uTime * 1.1);
        vec3 col = mix(uA * .62, uB * .7, bands * .3);            // luminous gel body
        col += mix(uA, vec3(1.), .35) * pow(facing, 3.) * .75;      // hot core
        col += mix(uA, vec3(1.), .2) * fr * 1.5;                    // glowing rim
        col = col / (1. + col * .35);
        gl_FragColor = vec4(col, 1.);
      }`,
  });

  const mover = new THREE.Group();     // position + stretch along motion
  const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(1, small ? 24 : 40), mat);
  const tex = glowTexture();
  const halo = (scale, opacity) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: cols[0], transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    sp.scale.setScalar(scale);
    sp.renderOrder = -1;
    return sp;
  };
  const haloWide = halo(9, 0.5), haloNear = halo(3.4, 0.8);
  scene.add(haloWide, mover);
  mover.add(haloNear, blob);

  // Comet trail: sprites that follow recent positions
  const TRAIL = small ? 10 : 18;
  const trail = Array.from({ length: TRAIL }, () => { const sp = halo(1, 0); scene.add(sp); return sp; });
  const history = [];

  let vw = 1, vh = 1, size = 1;
  stage.onResize = () => {
    vh = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    vw = vh * camera.aspect;
    size = Math.min(vh * 0.15, vw * 0.2);
  };
  stage.onResize();

  const pos = new THREE.Vector2(vw * 0.3, vh * 0.3), prev = pos.clone(), tmpC = new THREE.Color();
  let stretch = 0, angle = 0, first = true;

  return (t) => {
    const r = section.getBoundingClientRect();
    const p = Math.min(Math.max((innerHeight - r.top) / (r.height + innerHeight), 0), 1);

    // Path: a sweeping S-curve across the section, wide on desktop, tighter on phones
    const ax = camera.aspect > 1 ? 0.34 : 0.26;
    const tx = Math.sin(p * Math.PI * 2.4 + 0.6) * vw * ax + pointer.sx * 0.4;
    const ty = Math.cos(p * Math.PI * 1.7) * vh * 0.26 + pointer.sy * 0.25;
    if (first) { pos.set(tx, ty); prev.copy(pos); first = false; }
    pos.x += (tx - pos.x) * 0.06;
    pos.y += (ty - pos.y) * 0.06;

    // Squash and stretch along the direction of travel
    const dx = pos.x - prev.x, dy = pos.y - prev.y, speed = Math.hypot(dx, dy);
    if (speed > 0.002) angle = Math.atan2(dy, dx);
    stretch += (Math.min(speed * 6, 0.45) - stretch) * 0.15;
    prev.copy(pos);

    mover.position.set(pos.x, pos.y, 0);
    mover.rotation.z = angle;
    mover.scale.set(size * (1 + stretch), size * (1 - stretch * 0.45), size);
    blob.rotation.set(t * 0.21, t * 0.17, 0);
    haloWide.position.set(pos.x, pos.y, -0.5);

    // Colour walks through the creators' card colours as you scroll
    const f = p * (cols.length - 1), i = Math.min(Math.floor(f), cols.length - 2), k = f - i;
    const e = k * k * (3 - 2 * k);
    uniforms.uA.value.copy(cols[i]).lerp(cols[i + 1], e);
    uniforms.uB.value.copy(cols[Math.min(i + 1, cols.length - 1)]).lerp(cols[(i + 2) % cols.length], e);
    tmpC.copy(uniforms.uA.value);
    haloWide.material.color.copy(tmpC);
    haloNear.material.color.copy(tmpC);

    uniforms.uTime.value = t;
    uniforms.uAmp.value = 0.13 + 0.03 * Math.sin(t * 0.8) + Math.min(Math.abs(scrollV) * 0.006, 0.22);
    uniforms.uMouse.value.set(pointer.sx, pointer.sy);

    history.unshift(pos.x, pos.y);
    if (history.length > TRAIL * 4) history.length = TRAIL * 4;
    trail.forEach((sp, j) => {
      const h = Math.min(j * 4, history.length - 2);
      sp.position.set(history[h], history[h + 1], -0.2);
      const fade = 1 - j / TRAIL;
      sp.material.color.copy(tmpC);
      sp.material.opacity = fade * fade * 0.45 * Math.min(speed * 40, 1);
      sp.scale.setScalar(size * (2.6 * fade + 0.4));
    });
  };
}

/* ---------- Audience objects ---------- */
function glossy(color, extra = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, metalness: 0.35, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08,
    iridescence: 0.55, iridescenceIOR: 1.6, envMapIntensity: 1.25, ...extra,
  });
}
function rim(scene, color) {
  const key = new THREE.DirectionalLight(color, 3.2); key.position.set(3, 2, 2);
  const back = new THREE.DirectionalLight(0xffffff, 1.4); back.position.set(-3, 1, -3);
  scene.add(key, back, new THREE.AmbientLight(0xffffff, 0.15));
}
function floatTilt(obj, stage, t, base = 0) {
  const r = stage.container.getBoundingClientRect();
  const inView = 1 - Math.min(Math.abs((r.top + r.height / 2) / innerHeight - 0.5), 1);
  obj.position.y = Math.sin(t * 0.9 + base) * 0.12;
  obj.rotation.x += ((pointer.sy * 0.4) - obj.rotation.x + Math.sin(t * 0.5) * 0.2) * 0.04;
  obj.rotation.y = t * 0.35 + pointer.sx * 0.5 + base + r.top * 0.0015;
  obj.scale.setScalar(0.85 + inView * 0.2);
}

const SCENES = {
  knot(stage) {
    const { scene } = stage; rim(scene, LIME);
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.95, 0.3, small ? 180 : 320, 48, 2, 3), glossy(LIME));
    scene.add(knot);
    return (t) => floatTilt(knot, stage, t, 0);
  },
  crystal(stage) {
    const { scene } = stage; rim(scene, VIOLET);
    const g = new THREE.Group(); scene.add(g);
    const gem = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 0), glossy(VIOLET, { flatShading: true, metalness: 0.5, roughness: 0.1 }));
    const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 1), new THREE.MeshBasicMaterial({ color: VIOLET, wireframe: true, transparent: true, opacity: 0.28 }));
    const sat = new THREE.Mesh(new THREE.SphereGeometry(0.14, 32, 32), glossy(new THREE.Color("#f3f0e8"), { metalness: 0.9, roughness: 0.2 }));
    g.add(gem, cage, sat);
    return (t) => {
      floatTilt(g, stage, t, 1.3);
      cage.rotation.set(-t * 0.18, -t * 0.25, 0);
      sat.position.set(Math.cos(t * 1.1) * 1.9, Math.sin(t * 0.7) * 0.5, Math.sin(t * 1.1) * 1.9);
    };
  },
  books(stage) {
    const { scene } = stage; rim(scene, EMBER);
    const g = new THREE.Group(); scene.add(g);
    const shades = ["#ff6b4a", "#f3f0e8", "#ff9a6b"];
    const slabs = shades.map((c, i) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(1.9 - i * 0.18, 0.36, 1.25, 6, 0.09), glossy(new THREE.Color(c), { metalness: i === 1 ? 0.15 : 0.4 }));
      m.position.y = (i - 1) * 0.48;
      m.rotation.y = (i - 1) * 0.28;
      g.add(m);
      return m;
    });
    return (t) => {
      floatTilt(g, stage, t, 2.6);
      g.rotation.x = 0.35 + pointer.sy * 0.2;
      slabs.forEach((m, i) => { m.position.y = (i - 1) * (0.48 + 0.06 * Math.sin(t * 1.2 + i)); m.rotation.y = (i - 1) * 0.28 + Math.sin(t * 0.8 + i) * 0.08; });
    };
  },
  ring(stage) {
    const { scene } = stage; rim(scene, LIME);
    const g = new THREE.Group(); scene.add(g);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.12, 64, 260), glossy(new THREE.Color("#d8d8e0"), { metalness: 1, roughness: 0.14, iridescence: 0.35 }));
    g.add(torus);
    const beads = [VIOLET, EMBER, LIME].map((c, i) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.16 + i * 0.04, 32, 32), glossy(c, { metalness: 0.6 }));
      g.add(b);
      return b;
    });
    return (t) => {
      const r = stage.container.getBoundingClientRect();
      g.position.y = -0.3;
      g.rotation.x = 1.2 + pointer.sy * 0.15 + r.top * 0.0004;
      g.rotation.y = pointer.sx * 0.25;
      torus.rotation.z = t * 0.12 + scrollV * 0.002;
      beads.forEach((b, i) => {
        const a = t * (0.35 + i * 0.12) + i * 2.1;
        b.position.set(Math.cos(a) * 2.25, Math.sin(a) * 2.25, Math.sin(t + i) * 0.1);
      });
    };
  },
};

/* ---------- Boot ---------- */
if (webglOK) {
  try {
    const hero = document.querySelector("[data-scene='hero']");
    if (hero) createStage(hero, { env: false, build: heroScene });
    const glow = document.querySelector("[data-scene='glow']");
    if (glow) createStage(glow, { env: false, z: 10, build: glowScene });
    document.querySelectorAll("[data-scene]:not([data-scene='hero']):not([data-scene='glow'])").forEach((el) => {
      const build = SCENES[el.dataset.scene];
      if (!build) return;
      const z = el.dataset.scene === "ring" ? 8.5 : 6.3;
      createStage(el, { z, build });
      el.closest(".stack__art, .cta")?.classList.add("has-3d");
    });
    document.documentElement.classList.add("has-3d");
    requestAnimationFrame(loop);
  } catch (err) {
    console.warn("DOBO 3D disabled:", err);
  }
}
