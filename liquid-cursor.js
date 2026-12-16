/* =========================================================
   DOBO SHOWCASE — liquid cursor for the "Pick your tool" section
   The pointer drives a GPU fluid simulation over the section. The fluid's
   dye field is thresholded into a liquid shape, shaded with a glossy edge
   in the selected tool's colour, and blended with `difference` so the text
   and previews underneath stay readable. The liquid slowly heals away.

   Fluid solver adapted from "liquid cursor reveal" by Philip Nisevich
   https://github.com/philipnisevich/liquid-cursor-reveal

   MIT License

   Copyright (c) 2026 Philip Nisevich

   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions:

   The above copyright notice and this permission notice shall be included in all
   copies or substantial portions of the Software.

   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE.
   ========================================================= */
import * as THREE from "three";

const CONFIG = {
  simResolution: 192,        // velocity/pressure grid
  dyeResolution: 512,        // dye grid
  pressureIterations: 18,
  velocityDissipation: 0.962,
  densityDissipation: 0.985, // liquid lingers, then heals
  mouseForce: 2600,
  splatRadius: 0.00028,      // brush size for a viewport-tall canvas; scaled to the section below
  splatAmount: 1.0,
  revealSize: 3.3,
  edgeSoftness: 0.5,
  edgeWidth: 0.012,
  idleSeconds: 12,           // stop simulating after this long without movement
};

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const ADVECT_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uVelocity, uSource;
  uniform vec2 texelSize;
  uniform float dt, dissipation;
  void main() {
    vec2 vel = texture2D(uVelocity, vUv).xy;
    gl_FragColor = dissipation * texture2D(uSource, vUv - dt * vel * texelSize);
  }
`;

const SPLAT_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTarget;
  uniform float aspectRatio, radius;
  uniform vec3 color;
  uniform vec2 point;
  void main() {
    vec2 p = vUv - point;
    p.x *= aspectRatio;
    vec3 splat = exp(-dot(p, p) / radius) * color;
    gl_FragColor = vec4(texture2D(uTarget, vUv).xyz + splat, 1.0);
  }
`;

const DIVERGENCE_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uVelocity;
  uniform vec2 texelSize;
  void main() {
    float L = texture2D(uVelocity, vUv - vec2(texelSize.x, 0.0)).x;
    float R = texture2D(uVelocity, vUv + vec2(texelSize.x, 0.0)).x;
    float T = texture2D(uVelocity, vUv + vec2(0.0, texelSize.y)).y;
    float B = texture2D(uVelocity, vUv - vec2(0.0, texelSize.y)).y;
    vec2 C = texture2D(uVelocity, vUv).xy;
    if (vUv.x - texelSize.x < 0.0) { L = -C.x; }
    if (vUv.x + texelSize.x > 1.0) { R = -C.x; }
    if (vUv.y - texelSize.y < 0.0) { B = -C.y; }
    if (vUv.y + texelSize.y > 1.0) { T = -C.y; }
    gl_FragColor = vec4(0.5 * (R - L + T - B), 0.0, 0.0, 1.0);
  }
`;

const PRESSURE_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uPressure, uDivergence;
  uniform vec2 texelSize;
  void main() {
    float L = texture2D(uPressure, vUv - vec2(texelSize.x, 0.0)).x;
    float R = texture2D(uPressure, vUv + vec2(texelSize.x, 0.0)).x;
    float T = texture2D(uPressure, vUv + vec2(0.0, texelSize.y)).x;
    float B = texture2D(uPressure, vUv - vec2(0.0, texelSize.y)).x;
    float div = texture2D(uDivergence, vUv).x;
    gl_FragColor = vec4((L + R + T + B - div) * 0.25, 0.0, 0.0, 1.0);
  }
`;

const GRADIENT_SUBTRACT_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uPressure, uVelocity;
  uniform vec2 texelSize;
  void main() {
    float L = texture2D(uPressure, vUv - vec2(texelSize.x, 0.0)).x;
    float R = texture2D(uPressure, vUv + vec2(texelSize.x, 0.0)).x;
    float T = texture2D(uPressure, vUv + vec2(0.0, texelSize.y)).x;
    float B = texture2D(uPressure, vUv - vec2(0.0, texelSize.y)).x;
    gl_FragColor = vec4(texture2D(uVelocity, vUv).xy - 0.5 * vec2(R - L, T - B), 0.0, 1.0);
  }
`;

// Liquid shading: threshold the dye into a shape, light it from its own
// height field for a glossy rim, output premultiplied alpha.
const COMPOSITE_FRAG = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D tDye;
  uniform vec2 dyeTexel;
  uniform vec3 uColor;
  uniform float revealSize, edgeSoftness, edgeWidth;
  void main() {
    float d = texture2D(tDye, vUv).r * revealSize;
    float mask = smoothstep(edgeSoftness, edgeSoftness + edgeWidth, d);
    if (mask <= 0.0) { gl_FragColor = vec4(0.0); return; }
    float h = min(d, 2.0);
    float hx = min(texture2D(tDye, vUv + vec2(dyeTexel.x * 2.0, 0.0)).r * revealSize, 2.0) - min(texture2D(tDye, vUv - vec2(dyeTexel.x * 2.0, 0.0)).r * revealSize, 2.0);
    float hy = min(texture2D(tDye, vUv + vec2(0.0, dyeTexel.y * 2.0)).r * revealSize, 2.0) - min(texture2D(tDye, vUv - vec2(0.0, dyeTexel.y * 2.0)).r * revealSize, 2.0);
    vec3 n = normalize(vec3(-hx * 2.2, -hy * 2.2, 1.0));
    float diffuse = .78 + .22 * dot(n, normalize(vec3(-.4, .6, .7)));
    float spec = pow(max(dot(n, normalize(vec3(-.35, .55, 1.))), 0.), 40.) * smoothstep(.5, 1.2, h);
    vec3 col = uColor * diffuse + vec3(spec * .55);
    gl_FragColor = vec4(clamp(col, 0., 1.) * mask, mask);
  }
`;

function start(section) {
  const holder = document.createElement("div");
  holder.className = "liquid";
  holder.setAttribute("aria-hidden", "true");
  section.prepend(holder);

  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.autoClear = false;
  holder.appendChild(renderer.domElement);
  if (!renderer.extensions.has("EXT_color_buffer_float") && !renderer.extensions.has("EXT_color_buffer_half_float")) {
    throw new Error("no float render targets");
  }

  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const quad = new THREE.Mesh(geo, null);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  const blit = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(scene, camera); };

  const fbo = (n, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(n, n, {
    wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, minFilter: filter, magFilter: filter,
    format: THREE.RGBAFormat, type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false,
  });
  const double = (n, filter) => ({ read: fbo(n, filter), write: fbo(n, filter), swap() { [this.read, this.write] = [this.write, this.read]; } });

  const velocity = double(CONFIG.simResolution);
  const pressure = double(CONFIG.simResolution, THREE.NearestFilter);
  const divergence = fbo(CONFIG.simResolution, THREE.NearestFilter);
  const dye = double(CONFIG.dyeResolution);
  const simTexel = new THREE.Vector2(1 / CONFIG.simResolution, 1 / CONFIG.simResolution);
  const dyeTexel = new THREE.Vector2(1 / CONFIG.dyeResolution, 1 / CONFIG.dyeResolution);

  const program = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const advectMat = program(ADVECT_FRAG, { uVelocity: { value: null }, uSource: { value: null }, texelSize: { value: simTexel }, dt: { value: 1 }, dissipation: { value: 1 } });
  const splatMat = program(SPLAT_FRAG, { uTarget: { value: null }, aspectRatio: { value: 1 }, color: { value: new THREE.Vector3() }, point: { value: new THREE.Vector2() }, radius: { value: CONFIG.splatRadius } });
  const divergenceMat = program(DIVERGENCE_FRAG, { uVelocity: { value: null }, texelSize: { value: simTexel } });
  const pressureMat = program(PRESSURE_FRAG, { uPressure: { value: null }, uDivergence: { value: null }, texelSize: { value: simTexel } });
  const gradientMat = program(GRADIENT_SUBTRACT_FRAG, { uPressure: { value: null }, uVelocity: { value: null }, texelSize: { value: simTexel } });
  const compositeMat = program(COMPOSITE_FRAG, {
    tDye: { value: null }, dyeTexel: { value: dyeTexel }, uColor: { value: new THREE.Color("#c8ff3e") },
    revealSize: { value: CONFIG.revealSize }, edgeSoftness: { value: CONFIG.edgeSoftness }, edgeWidth: { value: CONFIG.edgeWidth },
  });

  let w = 1, h = 1;
  const resize = () => {
    const r = holder.getBoundingClientRect();
    w = Math.max(1, r.width); h = Math.max(1, r.height);
    renderer.setSize(w, h, false);
    splatMat.uniforms.aspectRatio.value = w / h;
    // keep the brush the same on-screen size however tall the section is
    splatMat.uniforms.radius.value = CONFIG.splatRadius * Math.pow(innerHeight / h, 2);
  };
  new ResizeObserver(resize).observe(holder);
  resize();

  const pointer = { x: 0, y: 0, px: 0, py: 0, moved: false, fresh: true };
  let lastInput = -1e9, visible = false, running = false;

  const splat = (x, y, dx, dy, amount) => {
    splatMat.uniforms.uTarget.value = velocity.read.texture;
    splatMat.uniforms.point.value.set(x, y);
    splatMat.uniforms.color.value.set(dx, dy, 0);
    blit(splatMat, velocity.write); velocity.swap();
    splatMat.uniforms.uTarget.value = dye.read.texture;
    splatMat.uniforms.color.value.set(amount, amount, amount);
    blit(splatMat, dye.write); dye.swap();
  };

  const step = () => {
    if (pointer.moved) {
      if (!pointer.fresh) {
        const dx = pointer.x - pointer.px, dy = pointer.y - pointer.py;
        if (Math.abs(dx) + Math.abs(dy) > 0) splat(pointer.x, pointer.y, dx * CONFIG.mouseForce, dy * CONFIG.mouseForce * (h / innerHeight), CONFIG.splatAmount);
      }
      pointer.px = pointer.x; pointer.py = pointer.y; pointer.moved = false; pointer.fresh = false;
    }
    advectMat.uniforms.texelSize.value = simTexel;
    advectMat.uniforms.uVelocity.value = velocity.read.texture;
    advectMat.uniforms.uSource.value = velocity.read.texture;
    advectMat.uniforms.dissipation.value = CONFIG.velocityDissipation;
    blit(advectMat, velocity.write); velocity.swap();

    advectMat.uniforms.texelSize.value = dyeTexel;
    advectMat.uniforms.uVelocity.value = velocity.read.texture;
    advectMat.uniforms.uSource.value = dye.read.texture;
    advectMat.uniforms.dissipation.value = CONFIG.densityDissipation;
    blit(advectMat, dye.write); dye.swap();

    divergenceMat.uniforms.uVelocity.value = velocity.read.texture;
    blit(divergenceMat, divergence);
    renderer.setRenderTarget(pressure.read); renderer.clear(true, false, false);
    pressureMat.uniforms.uDivergence.value = divergence.texture;
    for (let i = 0; i < CONFIG.pressureIterations; i++) {
      pressureMat.uniforms.uPressure.value = pressure.read.texture;
      blit(pressureMat, pressure.write); pressure.swap();
    }
    gradientMat.uniforms.uPressure.value = pressure.read.texture;
    gradientMat.uniforms.uVelocity.value = velocity.read.texture;
    blit(gradientMat, velocity.write); velocity.swap();
  };

  // Liquid takes the selected tool's colour, easing between tools
  const target = new THREE.Color("#c8ff3e");
  const syncColor = () => {
    const c = document.querySelector(".pick.is-active")?.style.getPropertyValue("--c1");
    if (c) target.set(c.trim());
    compositeMat.uniforms.uColor.value.lerp(target, 0.08);
  };

  const frame = () => {
    if (!visible || performance.now() - lastInput > CONFIG.idleSeconds * 1000) {
      running = false;
      renderer.setRenderTarget(null); renderer.clear();
      return;
    }
    step();
    syncColor();
    compositeMat.uniforms.tDye.value = dye.read.texture;
    blit(compositeMat, null);
    requestAnimationFrame(frame);
  };
  const wake = () => { if (!running && visible) { running = true; requestAnimationFrame(frame); } };

  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || !visible) return;
    const r = holder.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) { pointer.fresh = true; return; }
    pointer.x = x; pointer.y = y; pointer.moved = true;
    lastInput = performance.now();
    wake();
  }, { passive: true });

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(holder);
  section.classList.add("has-liquid");
}

/* ---------- Boot: desktop pointers with WebGL2 only ---------- */
const section = document.querySelector("#projects");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (section && finePointer && !reduce) {
  try {
    const ok = !!document.createElement("canvas").getContext("webgl2");
    if (ok) start(section);
  } catch (err) {
    document.querySelector("#projects .liquid")?.remove();
    console.warn("DOBO liquid cursor disabled:", err);
  }
}
