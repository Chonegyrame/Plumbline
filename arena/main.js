// ============================================================
// PLUMBLINE — floating light-colosseum arena concept
// Three.js. Everything procedural — no art assets.
// The grid floor is the answer space: distance from the
// central axis = how wrong you were. The demo runner shows a
// "player" landing on a cell after an answer.
// ============================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// ---------- palette ----------
const GOLD = new THREE.Color(1.0, 0.72, 0.35);
const WARM = new THREE.Color(1.0, 0.92, 0.78);
const MAGENTA = new THREE.Color(1.0, 0.31, 0.66);
const VOID = new THREE.Color(0x05030f);

const CELL = 2.0; // grid cell size in world units
const R_FLOOR = 22;

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
// diagnostics: a multi-second black screen = the GPU driver resetting.
// log both events so we can prove or rule that out from the console.
renderer.domElement.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  console.error('[arena] WebGL context LOST — GPU driver reset');
});
renderer.domElement.addEventListener('webglcontextrestored', () => {
  console.error('[arena] WebGL context RESTORED');
});
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x070512, 0.0048);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.5, 900);
camera.position.set(30, 15, 26);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 4, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.55;
controls.enablePan = false;
controls.minDistance = 14;
controls.maxDistance = 70;
controls.maxPolarAngle = 1.38;

// the whole arena floats gently
const arena = new THREE.Group();
scene.add(arena);
const spinners = [];

// ---------- background: deep space gradient ----------
{
  const geo = new THREE.SphereGeometry(450, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    uniforms: {},
    vertexShader: `
      varying vec3 vP;
      void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vP;
      void main(){
        float h = normalize(vP).y;            // -1 .. 1
        vec3 top  = vec3(0.012,0.008,0.045);
        vec3 mid  = vec3(0.055,0.038,0.13);
        vec3 bot  = vec3(0.02,0.012,0.05);
        vec3 c = mix(mid, top, smoothstep(0.05, 0.7, h));
        c = mix(bot, c, smoothstep(-0.5, 0.05, h));
        // faint warm glow at the horizon behind the arena
        c += vec3(0.045,0.026,0.01) * pow(max(0.0, 1.0-abs(h-0.02)*6.0), 2.0);
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  scene.add(new THREE.Mesh(geo, mat));
}

// ---------- lights ----------
scene.add(new THREE.AmbientLight(0x1a1636, 0.55));
const key = new THREE.DirectionalLight(0xffe3b3, 0.85);
key.position.set(18, 32, 12);
scene.add(key);
const gateL1 = new THREE.PointLight(0xffc46b, 28, 36, 1.8);
gateL1.position.set(24, 3, 0);
const gateL2 = gateL1.clone();
gateL2.position.set(-24, 3, 0);
arena.add(gateL1, gateL2);

// ---------- the grid floor (the answer space) ----------
const MAXCELLS = 8;
const floorUniforms = {
  uTime: { value: 0 },
  uCell: { value: CELL },
  uCells: { value: Array.from({ length: MAXCELLS }, () => new THREE.Vector4(999, 999, 0, 0)) },
  uBurst: { value: new THREE.Vector4(0, 0, -10, 0) }, // x,z,startTime,strength
};
{
  const geo = new THREE.CircleGeometry(R_FLOOR, 96);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: floorUniforms,
    vertexShader: `
      varying vec3 vW;
      void main(){
        vec4 w = modelMatrix * vec4(position,1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform float uTime, uCell;
      uniform vec4 uCells[${MAXCELLS}];
      uniform vec4 uBurst;
      varying vec3 vW;

      float gridLine(vec2 c){
        // guard fwidth against 0 → 0.0/0.0 = NaN, which the bloom pass would spray fullscreen
        vec2 g = abs(fract(c - 0.5) - 0.5) / max(fwidth(c), vec2(1e-5));
        return 1.0 - min(min(g.x, g.y), 1.0);
      }

      void main(){
        vec2 p = vW.xz;
        float r = length(p);
        vec3 gold = vec3(1.0, 0.72, 0.35);

        // grid: fine cells + major every 5
        float fine  = gridLine(p / uCell);
        float major = gridLine(p / (uCell * 5.0));

        // central axis (the log scale) runs along X, through the gates
        float ax = exp(-pow(vW.z / 0.16, 2.0));
        float ticks  = exp(-pow(mod(p.x + 1.0, 2.0) - 1.0, 2.0) / 0.004)
                     * exp(-pow(vW.z / 0.55, 2.0)) * 0.55;
        float ticks10 = exp(-pow(mod(p.x + 5.0, 10.0) - 5.0, 2.0) / 0.012)
                     * exp(-pow(vW.z / 1.0, 2.0)) * 0.9;

        // slow breathing rings from the centre
        float pulse = smoothstep(0.86, 1.0, sin(r * 0.55 - uTime * 1.1))
                    * max(0.0, 1.0 - r / 24.0);

        // lit cells (players moving to their answers)
        // w encodes the owner: 0 = you (gold), 1 = opponent (magenta), 2 = truth (red)
        vec3 glowCol = vec3(0.0);
        for (int i = 0; i < ${MAXCELLS}; i++){
          vec2 cc = uCells[i].xy;
          float inten = uCells[i].z;
          if (inten <= 0.001) continue;
          vec2 lc = p - (cc + 0.5) * uCell;
          float d = length(lc) / uCell;
          float g = inten * exp(-d * d * 3.2);
          vec3 cCol = uCells[i].w < 0.5 ? gold
                    : (uCells[i].w < 1.5 ? vec3(0.45, 0.62, 1.0) : vec3(1.0, 0.30, 0.16));
          glowCol += cCol * g;
        }

        // impact ripple from a landed answer
        float age = uTime - uBurst.z;
        float ring = 0.0;
        if (age > 0.0 && age < 2.0){
          float d = length(p - uBurst.xy);
          ring = exp(-pow((d - age * 9.0) / 1.25, 2.0)) * exp(-age * 1.9) * uBurst.w;
        }

        vec3 base = vec3(0.035, 0.028, 0.075);
        vec3 col = base
          + gold * (fine * 0.10 + major * 0.17)
          + gold * ax * 0.85
          + gold * (ticks + ticks10) * 0.6
          + vec3(0.55, 0.45, 0.95) * pulse * 0.12
          + glowCol * 1.7
          + vec3(1.0, 0.35, 0.2) * ring * 1.4
          + gold * 0.05 * exp(-r * r / 40.0);

        float alpha = 1.0 - smoothstep(20.4, 22.0, r);
        // sanitize before the bloom pass: zero any NaN (self-inequality is true only for NaN), cap Inf
        col = mix(col, vec3(0.0), vec3(notEqual(col, col)));
        col = clamp(col, 0.0, 32.0);
        gl_FragColor = vec4(col, alpha);
      }`
  });
  const floor = new THREE.Mesh(geo, mat);
  arena.add(floor);
}

// rim of the platform — a bright edge the bloom can catch
{
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(R_FLOOR, 0.10, 12, 128),
    new THREE.MeshStandardMaterial({ color: 0x000000, emissive: GOLD, emissiveIntensity: 2.2 })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.05;
  arena.add(rim);
}

// broken light track floating just outside the rim
{
  const mat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: GOLD, emissiveIntensity: 1.1 });
  const track = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(new THREE.TorusGeometry(26, 0.06, 8, 48, Math.PI * 0.34), mat);
    seg.rotation.x = Math.PI / 2;
    seg.rotation.z = i * Math.PI * 0.5 + 0.4;
    track.add(seg);
  }
  track.position.y = 0.5;
  track.userData.spinY = 0.05;
  arena.add(track);
  spinners.push(track);
}

// ---------- the stands: stepped terraces with a live crowd ----------
const crowdLights = [];
function stands(rInner, baseY, rows) {
  const rowStep = 1.7, rise = 0.8;
  const gateHalf = 0.16; // keep the two gates on the X axis clear
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x100c26, roughness: 0.75, metalness: 0.25, side: THREE.DoubleSide });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: GOLD, emissiveIntensity: 0.85 });

  // one seated silhouette: body + head, merged so the whole crowd is one draw call
  const bodyG = new THREE.BoxGeometry(0.4, 0.52, 0.26); bodyG.translate(0, 0.26, 0);
  const headG = new THREE.SphereGeometry(0.16, 8, 6); headG.translate(0, 0.62, 0);
  const person = mergeGeometries([bodyG, headG]);
  const crowdMat = new THREE.MeshStandardMaterial({ color: 0x0d0a1e, roughness: 0.85, metalness: 0.1 });

  const seats = [];
  const lights = [];

  for (let row = 0; row < rows; row++) {
    const r = rInner + row * rowStep;
    const y = baseY + row * rise;

    const deck = new THREE.Mesh(new THREE.RingGeometry(r - 0.85, r + 0.85, 128), deckMat);
    deck.rotation.x = -Math.PI / 2; deck.position.y = y; arena.add(deck);

    const lip = new THREE.Mesh(new THREE.TorusGeometry(r - 0.85, 0.035, 6, 128), lipMat);
    lip.rotation.x = Math.PI / 2; lip.position.y = y + 0.02; arena.add(lip);

    const count = Math.floor((Math.PI * 2 * r) / 1.05);
    for (let i = 0; i < count; i++) {
      const a = (i / count + (row % 2) * 0.5 / count) * Math.PI * 2;
      const w = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(w) < gateHalf || Math.abs(Math.abs(w) - Math.PI) < gateHalf) continue;
      if (Math.random() < 0.22) continue; // empty seats read as real
      seats.push({ a, r: r + (Math.random() - 0.5) * 0.3, y, s: 0.85 + Math.random() * 0.35 });
      if (Math.random() < 0.05) lights.push({ a, r, y });
    }
  }

  const crowd = new THREE.InstancedMesh(person, crowdMat, seats.length);
  crowd.frustumCulled = false; // instances ring the arena; default culling blinks them out
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const col = new THREE.Color();
  seats.forEach((s, i) => {
    q.setFromAxisAngle(up, -s.a + Math.PI / 2 + (Math.random() - 0.5) * 0.24);
    m.compose(new THREE.Vector3(Math.cos(s.a) * s.r, s.y, Math.sin(s.a) * s.r), q, new THREE.Vector3(s.s, s.s, s.s));
    crowd.setMatrixAt(i, m);
    col.setHSL(0.70 + Math.random() * 0.08, 0.25, 0.045 + Math.random() * 0.07);
    crowd.setColorAt(i, col);
  });
  arena.add(crowd);

  // phone lights scattered through the dark
  if (lights.length) {
    const lm = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.07, 6, 4),
      new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffd9a0, emissiveIntensity: 2.8 }),
      lights.length
    );
    lm.frustumCulled = false;
    const qi = new THREE.Quaternion();
    lights.forEach((L, i) => {
      m.compose(
        new THREE.Vector3(Math.cos(L.a) * L.r + (Math.random() - 0.5) * 0.25, L.y + 0.78, Math.sin(L.a) * L.r + (Math.random() - 0.5) * 0.25),
        qi, new THREE.Vector3(1, 1, 1)
      );
      lm.setMatrixAt(i, m);
    });
    arena.add(lm);
    crowdLights.push(lm.material);
  }

  // dark wall behind the top row with a light band on its crown
  const wallR = rInner + rows * rowStep + 0.8;
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(wallR, wallR, 2.6, 128, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x0b0820, roughness: 0.8, side: THREE.DoubleSide })
  );
  wall.position.y = baseY + rows * rise + 0.9; arena.add(wall);
  const band = new THREE.Mesh(new THREE.TorusGeometry(wallR, 0.055, 8, 128), lipMat.clone());
  band.material.emissiveIntensity = 1.5;
  band.rotation.x = Math.PI / 2; band.position.y = baseY + rows * rise + 2.2; arena.add(band);
}
stands(27.5, 2.2, 4);
stands(35.5, 6.2, 5);
stands(45.0, 11.0, 6);

// floodlight masts ringing the bowl
{
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x141030, roughness: 0.5, metalness: 0.6 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xfff1d0, emissiveIntensity: 3.0 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const h = 9 + (i % 2) * 2;
    const x = Math.cos(a) * 57, z = Math.sin(a) * 57;
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.5, h, 0.5), mastMat);
    mast.position.set(x, 12 + h / 2, z);
    arena.add(mast);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.5, 0.5), lampMat);
    lamp.position.set(x, 12 + h + 0.25, z);
    lamp.lookAt(0, 2, 0);
    arena.add(lamp);
  }
}

// ---------- the ribbon board: a 360° LED screen between tier 1 and 2 ----------
let ledTex = null;
{
  const c = document.createElement('canvas');
  c.width = 4096; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0714';
  g.fillRect(0, 0, c.width, c.height);

  // fit the message into one 2048px tile so the wrap is seamless
  const msg = 'PLUMBLINE   ◆   GUSTAV  VS  VEGA   ◆   ROUND 3   ◆';
  let fs = 92;
  g.font = `700 ${fs}px system-ui, "Segoe UI", sans-serif`;
  const w = g.measureText(msg).width;
  if (w > 1940) { fs = Math.floor(fs * 1940 / w); g.font = `700 ${fs}px system-ui, "Segoe UI", sans-serif`; }
  g.textBaseline = 'middle';
  for (const x0 of [0, 2048]) {
    g.fillStyle = '#d89a4e';
    g.fillText(msg, x0 + 50, 82);
  }
  // LED pixel structure
  g.fillStyle = 'rgba(0,0,0,0.35)';
  for (let y = 0; y < c.height; y += 4) g.fillRect(0, y, c.width, 1);
  g.fillStyle = 'rgba(0,0,0,0.2)';
  for (let x = 0; x < c.width; x += 4) g.fillRect(x, 0, 1, c.height);

  ledTex = new THREE.CanvasTexture(c);
  ledTex.wrapS = THREE.RepeatWrapping;
  ledTex.colorSpace = THREE.SRGBColorSpace;
  ledTex.repeat.x = 2;

  const geo = new THREE.CylinderGeometry(35.35, 35.35, 1.35, 160, 1, true);
  geo.scale(-1, 1, 1); // flip so the inner face reads the right way round
  const mat = new THREE.MeshStandardMaterial({
    color: 0x000000, emissive: 0xffffff, emissiveMap: ledTex,
    emissiveIntensity: 0.62, side: THREE.DoubleSide,
  });
  const ribbon = new THREE.Mesh(geo, mat);
  ribbon.position.y = 6.35;
  arena.add(ribbon);

  // thin gold trim above and below the screen
  [5.55, 7.15].forEach((y) => {
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(35.4, 0.04, 6, 128),
      new THREE.MeshStandardMaterial({ color: 0x000000, emissive: GOLD, emissiveIntensity: 0.7 })
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.y = y;
    arena.add(trim);
  });
}

// ---------- the banderoll section between tier 2 and 3 ----------
{
  const c = document.createElement('canvas');
  c.width = 2048; c.height = 256;
  const g = c.getContext('2d');
  const PANEL = 256;
  for (let i = 0; i < 8; i++) {
    const x = i * PANEL;
    g.fillStyle = i % 2 ? '#151034' : '#1b1440';
    g.fillRect(x, 0, PANEL, 256);
    // gold frame
    g.strokeStyle = 'rgba(255,196,107,0.55)';
    g.lineWidth = 5;
    g.strokeRect(x + 10, 12, PANEL - 20, 232);
    // alternating content: wordmark / diamond
    if (i % 2) {
      g.fillStyle = '#c9a25e';
      g.font = '700 64px system-ui, "Segoe UI", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('PLUMBLINE', x + PANEL / 2, 130);
    } else {
      g.fillStyle = i === 4 ? '#ff4fa8' : '#c9a25e';
      g.font = '700 110px system-ui, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('◆', x + PANEL / 2, 132);
    }
    g.textAlign = 'left';
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.x = 4;

  const geo = new THREE.CylinderGeometry(45.05, 45.05, 1.5, 160, 1, true);
  geo.scale(-1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x0e0b22, emissive: 0xffffff, emissiveMap: tex,
    emissiveIntensity: 0.38, side: THREE.DoubleSide,
  });
  const band = new THREE.Mesh(geo, mat);
  band.position.y = 11.15;
  arena.add(band);
}

// ---------- halo rings above ----------
function halo(radius, y, tube, color, intensity, tilt, speed) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius, tube, 10, 128),
    new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity })
  );
  ring.rotation.x = Math.PI / 2 + tilt;
  ring.position.y = y;
  ring.userData.spin = speed;
  arena.add(ring);
  spinners.push(ring);
}
halo(16, 16, 0.10, GOLD, 1.8, 0.10, 0.10);
halo(27, 22, 0.07, MAGENTA, 1.2, -0.07, -0.06);

// ---------- underside: the arena floats on a crystal cone ----------
{
  const cone = new THREE.Mesh(
    new THREE.CylinderGeometry(R_FLOOR, 1.4, 14, 64, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x0c0920, roughness: 0.55, metalness: 0.45, side: THREE.DoubleSide })
  );
  cone.position.y = -7;
  arena.add(cone);
  [[17, -2.5, 1.0], [10, -6, 0.7], [4.5, -10, 0.5]].forEach(([r, y, k]) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(r, 0.06, 8, 96),
      new THREE.MeshStandardMaterial({ color: 0x000000, emissive: GOLD, emissiveIntensity: k })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    arena.add(ring);
  });
}

// ---------- orbiting shards ----------
const shards = [];
{
  const geo = new THREE.TetrahedronGeometry(1, 0);
  const dark = new THREE.MeshStandardMaterial({ color: 0x141030, roughness: 0.5, metalness: 0.5, flatShading: true });
  const mesh = new THREE.InstancedMesh(geo, dark, 46);
  mesh.frustumCulled = false;
  for (let i = 0; i < 46; i++) {
    shards.push({
      r: 30 + Math.random() * 22,
      y: -18 + Math.random() * 11,
      a: Math.random() * Math.PI * 2,
      s: 0.2 + Math.random() * 0.5,
      w: (0.02 + Math.random() * 0.05) * (Math.random() < 0.5 ? 1 : -1),
      rot: Math.random() * Math.PI * 2,
      wr: (Math.random() - 0.5) * 0.6,
    });
  }
  mesh.userData.isShards = true;
  arena.add(mesh);
  shards.mesh = mesh;

  // a few glowing ones
  const lit = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: GOLD, emissiveIntensity: 2.0 });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.28 + Math.random() * 0.2, 0), i === 4
      ? new THREE.MeshStandardMaterial({ color: 0x000000, emissive: MAGENTA, emissiveIntensity: 1.6 })
      : lit);
    s.userData.orbit = { r: 26 + Math.random() * 18, y: 4 + Math.random() * 16, a: Math.random() * Math.PI * 2, w: 0.05 + Math.random() * 0.06 };
    arena.add(s);
    spinners.push(s);
  }
}

// ---------- soft light beams ----------
const beamMat = (color, opacity) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uColor: { value: color }, uOpacity: { value: opacity } },
  vertexShader: `
    varying float vY; varying vec3 vN; varying vec3 vV;
    void main(){
      vY = uv.y;
      vec4 w = modelMatrix * vec4(position,1.0);
      vN = normalize(mat3(modelMatrix) * normal);
      vV = normalize(cameraPosition - w.xyz);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `
    uniform vec3 uColor; uniform float uOpacity;
    varying float vY; varying vec3 vN; varying vec3 vV;
    void main(){
      // clamp the pow bases >= 0: float error can push them slightly negative -> pow() = NaN
      float fade = pow(max(0.0, 1.0 - vY), 1.7);
      float fres = pow(max(0.0, 1.0 - abs(dot(normalize(vV), normalize(vN)))), 1.1);
      gl_FragColor = vec4(uColor, clamp(fade * (0.3 + 0.7 * fres) * uOpacity, 0.0, 1.0));
    }`
});
{
  const geo = new THREE.CylinderGeometry(0.5, 3.4, 26, 24, 1, true);
  [0.7, 2.8, 4.9].forEach((a) => {
    const beam = new THREE.Mesh(geo, beamMat(new THREE.Color(1.0, 0.93, 0.8), 0.10));
    const r = 15;
    beam.position.set(Math.cos(a) * r, 13, Math.sin(a) * r);
    beam.rotation.z = Math.cos(a) * 0.16;
    beam.rotation.x = -Math.sin(a) * 0.16;
    beam.userData.sway = { a, phase: Math.random() * 6 };
    arena.add(beam);
    spinners.push(beam);
  });
}

// ---------- dust + stars ----------
function spriteTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,240,210,1)');
  grad.addColorStop(0.35, 'rgba(255,220,160,0.45)');
  grad.addColorStop(1, 'rgba(255,220,160,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
const dustGeo = new THREE.BufferGeometry();
const DUST = 500;
{
  const pos = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    const r = Math.sqrt(Math.random()) * 26, a = Math.random() * Math.PI * 2;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = Math.random() * 18;
    pos[i * 3 + 2] = Math.sin(a) * r;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.16, map: spriteTexture(), transparent: true, opacity: 0.5,
    depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffdca0,
  });
  arena.add(new THREE.Points(dustGeo, mat));
}
{
  const N = 1400;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const tints = [[1, 1, 1], [0.8, 0.75, 1], [1, 0.85, 0.6]];
  for (let i = 0; i < N; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(300 + Math.random() * 80);
    pos.set([v.x, Math.abs(v.y) * 0.9 - 20, v.z], i * 3);
    const t = tints[(Math.random() * 3) | 0];
    const b = 0.4 + Math.random() * 0.6;
    col.set([t[0] * b, t[1] * b, t[2] * b], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size: 1.1, vertexColors: true, transparent: true, opacity: 0.85, fog: false, sizeAttenuation: true });
  scene.add(new THREE.Points(g, m));
}

// ---------- the answer demo: a runner lights cells, then a column lands ----------
const activeCells = []; // transient trail cells {cx, cz, i, col}
const heldCells = [];   // persistent marks: locked answers + the truth
const columns = [];     // {mesh, born, life}
const colGeo = new THREE.CylinderGeometry(0.7, 1.1, 10, 20, 1, true);

function lightCell(cx, cz, i, colorIdx) { activeCells.push({ cx, cz, i, col: colorIdx }); }

// the truth ALWAYS lands dead center — the plumb line falls plumb.
// the arena is an error space: distance thrown from center = how wrong you were.
// `onLand` fires on the frame the column reaches full height, so the DOM can
// stamp the truth NUMBER on the same beat as the physical landing.
function spawnTruthColumn(onLand) {
  const mesh = new THREE.Mesh(colGeo, beamMat(new THREE.Color(1.0, 0.34, 0.18), 0.9));
  mesh.position.set(0, 5, 0);
  mesh.scale.y = 0.04;
  arena.add(mesh);
  columns.push({ mesh, born: clockTime, life: 5.5, onLand });
  floorUniforms.uBurst.value.set(0, 0, clockTime, 1.0);
}

// demo duel: truth slams the center, the blast knocks each player outward
// into their own half — west is you, east is the opponent. Mirror symmetric.
let demoTimer = 2.2;
let runners = [];
let pendingTruth = null;

// ---------- the broadcast camera ----------
// during a round the camera CUTS to the shot: side-on, you left, opponent
// right, truth center. free orbit only between rounds.
let camAnim = null;
let camReleaseAt = 0;
const SHOT_POS = new THREE.Vector3(0, 13, 41);
const SHOT_TGT = new THREE.Vector3(0, 3.5, 0);

// TWO match framings, not one. A single shot used to serve the whole round,
// framed wide enough that a fatal fly-off stays on screen — which meant every
// round paid, in character legibility, for a moment that happens once a match.
//
//   ANSWER — close and low. You spend ~80% of a match here, so this is the one
//            that has to read: close enough to see a blob brace or lean.
//   REVEAL — the old wide framing. Pulls back as answers lock, so the world
//            physically opens up for the verdict. The widening IS the drama.
//
// Both are live-tunable: run with ?dev and drag. See dev-panel.js.
// Answering shot: Gustav's values, dialled in the ?dev panel 2026-08-06.
const ANSWER_POS = new THREE.Vector3(0, 4.1, 14.4);
const ANSWER_TGT = new THREE.Vector3(0, -1.1, 0);

// Framed to cover the FULL width of the floor — a fatal blow throws you past
// the rim, and that has to happen on screen. The low target pushes the
// duellists into the upper half, clear of the HUD card.
const MATCH_POS = new THREE.Vector3(0, 7, 25);
const MATCH_TGT = new THREE.Vector3(0, -4.5, 0);

// where the current cut is heading — mutated by cutToShot()
const shotPos = SHOT_POS.clone();
const shotTgt = SHOT_TGT.clone();

function cutToShot(pos, tgt, dur) {
  if (pos) shotPos.copy(pos);
  if (tgt) shotTgt.copy(tgt);
  controls.enabled = false;
  camAnim = {
    t: 0, dur: dur == null ? 0.9 : dur,
    fromPos: camera.position.clone(),
    fromTgt: controls.target.clone(),
  };
}
function releaseCamera() {
  controls.target.copy(SHOT_TGT);
  shotPos.copy(SHOT_POS); shotTgt.copy(SHOT_TGT);
  controls.enabled = true;
  camAnim = null;
}

function startAnswerDemo() {
  heldCells.length = 0; // new round wipes the previous round's marks
  runners = [];
  pendingTruth = { at: clockTime + 0.9 };
  resetBlobs(); // the duelists return to centre for the new round
  cutToShot();
}

let firstCycle = true;
function fireKnockback() {
  // a fatal blow throws you PAST the rim — the platform has 11 cells per half
  const fatalIdx = firstCycle ? ((Math.random() * 2) | 0)
    : (Math.random() < 0.28 ? ((Math.random() * 2) | 0) : -1);
  firstCycle = false;
  const err = (i) => (fatalIdx === i ? 14 : 1 + ((Math.random() * 7) | 0));
  const mkKnock = (dir, lane, colorIdx, e) => {
    const fatal = e > 11;
    const cells = [];
    // thrown outward from the center, cell by cell, into your own half —
    // but never marked past the rim: past the rim you aren't on the board anymore
    for (let k = 0; k < Math.min(e, 11); k++) cells.push([dir < 0 ? -1 - k : k, lane]);
    return { cells, idx: 0, next: 0, colorIdx, dir, lane, fatal };
  };
  const e0 = err(0), e1 = err(1);
  runners = [
    mkKnock(-1, -1, 0, e0), // you: hurled west, gold
    mkKnock(1, 0, 1, e1),   // opponent: hurled east, blue
  ];
  knockBlob(youBlob, -1, e0); // the figures take the same blow as the floor marks
  knockBlob(oppBlob, 1, e1);
}

// death: carried over the rim, falling into the void below the island
const fallers = [];
function spawnFaller(dir, lane, colorIdx) {
  const col = colorIdx === 0 ? 0xffb85c : 0x73a0ff;
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x000000, emissive: col, emissiveIntensity: 2.6, transparent: true, opacity: 1 })
  );
  m.position.set(dir * (R_FLOOR - 0.6), 0.6, (lane + 0.5) * CELL);
  arena.add(m);
  fallers.push({ mesh: m, vx: dir * (6.5 + Math.random() * 2), vy: 3, born: clockTime });
}

// ---------- the duelists: two blob characters on the floor ----------
// These replace the abstract lit "players" with real figures. Distance
// thrown from centre = error. A hat rides the head anchor -> a future
// skin/cosmetic sticks to the character through every bounce and fall.
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const clampv = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- the world's real scale ----------
// Fixing a physical scale is what makes knockback legible: a small hit has to
// still MOVE you relative to your own body, and a big hit has to send you
// genuinely flying. Shrinking the duellists buys both at once — the floor is a
// stadium, not a boxing ring.
//   change BLOB_HEIGHT_M to resize the characters; nothing else needs touching.
const ARENA_DIAMETER_M = 50;
const BLOB_HEIGHT_M = 1.0;
const UNITS_PER_M = (R_FLOOR * 2) / ARENA_DIAMETER_M;   // world units in one metre
const BLOB_RAW_HEIGHT = 3.12;                            // makeBlob's unscaled height
const BLOB_SCALE = (BLOB_HEIGHT_M * UNITS_PER_M) / BLOB_RAW_HEIGHT;

function makeBlob(color, facesCentreFromLeft, withHat) {
  const char = new THREE.Group();
  const facing = new THREE.Group();
  facing.rotation.y = facesCentreFromLeft ? Math.PI / 2 : -Math.PI / 2; // eyes toward centre
  char.add(facing);
  const bodyPivot = new THREE.Group(); // squash scales from the ground up
  facing.add(bodyPivot);

  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05 });
  const bodyR = 1.2;
  const body = new THREE.Mesh(new THREE.SphereGeometry(bodyR, 40, 32), mat);
  body.scale.set(1, 1.3, 1);
  body.position.y = bodyR * 1.3; // base sits on the floor
  bodyPivot.add(body);
  const headY = bodyR * 1.3 * 2 - 0.2;

  const white = new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x140f1c, roughness: 0.3 });
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 20), white);
    eye.position.set(sx * 0.42, headY * 0.74, 0.96); bodyPivot.add(eye);
    const pup = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), dark);
    pup.position.set(sx * 0.42, headY * 0.74, 1.16); bodyPivot.add(pup);
  }
  const hands = [];
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.38, 22, 22), mat);
    h.position.set(sx * 1.34, 0.95, 0.16); bodyPivot.add(h); hands.push(h);
  }
  if (withHat) { // COSMETIC anchor demo: a party hat parented to the head
    const hat = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.66, 1.1, 24),
      new THREE.MeshStandardMaterial({ color: 0xff5aa0, roughness: 0.5 }));
    cone.position.y = 0.55; hat.add(cone);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0x4a3300, emissiveIntensity: 0.4 }));
    pom.position.y = 1.16; hat.add(pom);
    hat.position.set(0, headY + 0.2, 0.06);
    hat.rotation.z = facesCentreFromLeft ? -0.12 : 0.12;
    bodyPivot.add(hat);
  }
  char.scale.setScalar(BLOB_SCALE); // 1 metre tall on a 50-metre floor
  arena.add(char);
  return { char, bodyPivot, hands, x: 0, y: 0, lean: 0, spin: 0, lastY: 0, homeX: 0, lane: 0, kb: null, dead: false };
}

const youBlob = makeBlob(0xf0b64c, true, true);   // gold, west half, wears the hat
const oppBlob = makeBlob(0x7fb0e0, false, false);  // steel, east half
youBlob.homeX = -2.5; youBlob.lane = -1;
oppBlob.homeX = 2.5; oppBlob.lane = 0;
function seatBlob(b) { b.x = b.homeX; b.y = 0; b.lean = 0; b.spin = 0; b.lastY = 0; b.dead = false; b.kb = null; b.char.position.set(b.x, 0, (b.lane + 0.5) * CELL); }
seatBlob(youBlob); seatBlob(oppBlob);

function knockBlob(b, dir, e) {
  const fatal = e > 11;
  b.kb = {
    t: -0.12, dur: 0.85,                       // negative t = wind-up crouch
    x0: b.x, x1: dir * (fatal ? R_FLOOR + 6 : Math.min(e, 11) * CELL),
    hop: clampv(0.8 + e * 0.18, 0.8, 3.4),
    lean: dir * clampv(0.3 + e * 0.05, 0.3, 0.95),
    die: fatal, falling: false, fallV: 0
  };
}
function homeBlob(b) {                          // walk back to centre for the next round
  if (b.dead) { b.x = b.homeX; b.y = 0; b.lastY = 0; }
  b.dead = false;
  b.kb = { t: 0, dur: 0.6, x0: b.x, x1: b.homeX, hop: 0.5, lean: 0, die: false, falling: false, fallV: 0, returning: true };
}
function resetBlobs() { homeBlob(youBlob); homeBlob(oppBlob); }

function updateBlobs(dt, time) {
  for (const b of [youBlob, oppBlob]) {
    if (b.kb) {
      const k = b.kb;
      if (k.falling) {                          // tumbling into the void
        k.fallV += 26 * dt; b.y -= k.fallV * dt;
        b.x += Math.sign(k.x1 || 1) * 5 * dt; b.spin += 8 * dt;
        if (b.y < -40) { b.kb = null; b.dead = true; }
      } else {
        k.t += dt;
        if (k.t < 0) {                          // crouch
          b.y = 0; b.lean = k.lean * 0.15 * (1 - (-k.t / 0.12));
        } else {
          const p = clampv(k.t / k.dur, 0, 1);
          const ease = k.returning ? (p * p * (3 - 2 * p)) : easeOutBack(p);
          b.x = k.x0 + (k.x1 - k.x0) * ease;
          b.y = Math.sin(p * Math.PI) * k.hop;
          b.lean = k.lean * Math.sin(p * Math.PI);
          if (p >= 1) {
            if (k.die) { k.falling = true; k.fallV = -2; }
            else { b.kb = null; b.y = 0; b.lean = 0; }
          }
        }
      }
    }
    // squash & stretch from vertical velocity; idle breathing at rest.
    // While braced (the gather before a verdict) the blob holds a shallow
    // crouch and its breathing goes shallow — anticipation, not sleep.
    const vy = (b.y - b.lastY) / Math.max(dt, 1e-4);
    b.lastY = b.y;
    b.braceAmt = b.braceAmt || 0;
    b.braceAmt += ((b.brace && !b.kb ? 1 : 0) - b.braceAmt) * Math.min(1, dt * 6);
    const idleSy = 1 + Math.sin(time * 2.0 + b.homeX) * 0.03 * (1 - b.braceAmt * 0.7) - b.braceAmt * 0.1;
    const sy = b.kb ? clampv(1 + vy * 0.06, 0.6, 1.35) : idleSy;
    const sxz = 1 / Math.sqrt(sy);
    b.bodyPivot.scale.set(sxz, sy, sxz);
    const splay = clampv(Math.abs(vy) * 0.09, 0, 0.7);
    b.hands[0].position.x = -1.34 - splay; b.hands[0].position.y = 0.95 + splay * 0.5;
    b.hands[1].position.x = 1.34 + splay; b.hands[1].position.y = 0.95 + splay * 0.5;
    b.char.position.set(b.x, b.y, (b.lane + 0.5) * CELL);
    b.char.rotation.z = -b.lean + (b.kb && b.kb.falling ? b.spin : 0);
  }
}

function tickDemo(dt) {
  demoTimer -= dt;
  if (DEMO_ON && demoTimer <= 0 && !pendingTruth) {
    startAnswerDemo();
    demoTimer = 10.0; // let the round's marks sit readable before the next cycle
  }
  if (runners.length > 6) runners = runners.filter((r) => r.idx < r.cells.length);
  for (const r of runners) {
    if (r.idx >= r.cells.length) continue;
    r.next -= dt;
    if (r.next <= 0) {
      const c = r.cells[r.idx];
      lightCell(c[0], c[1], 1.0, r.colorIdx);
      r.idx++;
      r.next = 0.05; // it's a blast — fast
      // came to rest: your landing spot stays marked. distance = your error.
      // unless the blow was fatal — then you go over the edge instead.
      if (r.idx >= r.cells.length && !r.fatal) {
        // non-fatal: leave a scorch mark where the figure came to rest.
        // fatal: the blob itself falls into the void (see updateBlobs).
        heldCells.push({ cx: c[0], cz: c[1], col: r.colorIdx, i: 1.1 });
      }
    }
  }
  if (pendingTruth && clockTime >= pendingTruth.at) {
    spawnTruthColumn();
    fireKnockback(); // the blast hurls both players outward
    camReleaseAt = clockTime + 5.4; // hold the shot through the tableau
    pendingTruth = null;
  }
  // decay lit cells, write the strongest into the uniform array
  for (const c of activeCells) c.i -= dt * 1.35;
  for (let i = activeCells.length - 1; i >= 0; i--) if (activeCells[i].i <= 0) activeCells.splice(i, 1);
  // held marks first (they never decay), trails fill the remaining slots
  const pulseK = 0.85 + 0.15 * Math.sin(clockTime * 3.2);
  const merged = [
    ...heldCells.map((c) => ({ ...c, i: c.col === 2 ? c.i * pulseK : c.i })),
    ...[...activeCells].sort((a, b) => b.i - a.i),
  ].slice(0, MAXCELLS);
  for (let i = 0; i < MAXCELLS; i++) {
    const u = floorUniforms.uCells.value[i];
    if (i < merged.length) u.set(merged[i].cx, merged[i].cz, Math.min(merged[i].i, 1.2), merged[i].col);
    else u.set(999, 999, 0, 0);
  }
  // columns rise then fade
  for (let i = columns.length - 1; i >= 0; i--) {
    const c = columns[i];
    const age = clockTime - c.born;
    const grow = Math.min(age / 0.12, 1);
    c.mesh.scale.y = 0.04 + grow * 0.96;
    if (c.onLand && grow >= 1) { const f = c.onLand; c.onLand = null; f(); }
    // hold at full strength, then a slow burn-off
    const HOLD = 1.8;
    const fade = age < HOLD ? 1 : Math.max(0, 1 - (age - HOLD) / (c.life - HOLD));
    c.mesh.material.uniforms.uOpacity.value = 0.9 * fade * fade;
    if (fade <= 0) { arena.remove(c.mesh); c.mesh.material.dispose(); columns.splice(i, 1); }
  }
}

// ---------- post ----------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.45, 0.82);
composer.addPass(bloom);
composer.addPass(new OutputPass());

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

// ---------- impact time: hitstop / slow-mo / screenshake ----------
// The whole scene runs off ONE clock (clockTime). A hitstop freezes that
// clock for a few frames — shaders, blobs, columns, camera cuts all hold the
// impact frame together, which is what makes a hit feel HEAVY. The DOM is
// deliberately unaffected. Trauma-squared shake per the game-feel research:
// linear trauma, squared amplitude, with a little roll — shake without
// rotation reads as vibration, not impact.
const REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let hitstopUntil = 0;   // performance.now() ms — real time, so freeze length is framerate-proof
let slowmoUntil = 0;
let trauma = 0;
function hitstop(ms) { if (!REDUCED_MOTION) hitstopUntil = performance.now() + ms; }
function slowmo(ms) { if (!REDUCED_MOTION) slowmoUntil = performance.now() + ms; }
function addTrauma(x) { if (!REDUCED_MOTION) trauma = Math.min(1, trauma + x); }

// the gather: the world goes quiet while the court considers (0 = live, 1 = hushed)
let hush = 0, hushTarget = 0;

// ---------- loop ----------
let clockTime = 0;
const clock = new THREE.Clock();
const dustPos = dustGeo.attributes.position;

function frame() {
  const rawDt = clock.getDelta();
  if (rawDt > 0.4) console.warn('[arena] frame stall: ' + rawDt.toFixed(2) + 's');
  let dt = Math.min(rawDt, 0.05);
  const nowMs = performance.now();
  if (nowMs < hitstopUntil) dt = 0;               // the impact frame, held
  else if (nowMs < slowmoUntil) dt *= 0.45;       // the fall over the rim
  clockTime += dt;
  floorUniforms.uTime.value = clockTime;

  arena.position.y = Math.sin(clockTime * 0.35) * 0.35;

  for (const s of spinners) {
    if (s.userData.spin) s.rotation.z += s.userData.spin * dt;
    if (s.userData.spinY) s.rotation.y += s.userData.spinY * dt;
    if (s.userData.orbit) {
      const o = s.userData.orbit;
      o.a += o.w * dt;
      s.position.set(Math.cos(o.a) * o.r, o.y + Math.sin(clockTime * 0.5 + o.r) * 0.8, Math.sin(o.a) * o.r);
      s.rotation.x += dt * 0.4; s.rotation.y += dt * 0.3;
    }
    if (s.userData.sway) {
      const w = s.userData.sway;
      s.rotation.y = Math.sin(clockTime * 0.15 + w.phase) * 0.2;
    }
  }

  // shards orbit slowly
  if (shards.mesh) {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    shards.forEach((s, i) => {
      s.a += s.w * dt;
      s.rot += s.wr * dt;
      e.set(s.rot, s.a, s.rot * 0.7);
      q.setFromEuler(e);
      m.compose(
        new THREE.Vector3(Math.cos(s.a) * s.r, s.y + Math.sin(clockTime * 0.4 + i) * 0.6, Math.sin(s.a) * s.r),
        q, new THREE.Vector3(s.s, s.s, s.s)
      );
      shards.mesh.setMatrixAt(i, m);
    });
    shards.mesh.instanceMatrix.needsUpdate = true;
  }

  // dust drifts upward
  for (let i = 0; i < DUST; i++) {
    let y = dustPos.getY(i) + dt * 0.35;
    if (y > 18) y = 0;
    dustPos.setY(i, y);
  }
  dustPos.needsUpdate = true;

  // the crowd's lights breathe — and HUSH while the court considers.
  // Silence before impact is the cheapest tension there is.
  hush += (hushTarget - hush) * Math.min(1, dt * 4.0);
  crowdLights.forEach((mat, i) => {
    // During the charge the stands drop away to almost nothing and the breathing
    // speeds up — a crowd going QUIET is more frightening than a crowd going
    // loud, and it's the one instrument here that can't leak which side is about
    // to be hit. Costs nothing: the crowd was already modelled and idle.
    const rate = 2.1 + charge * 6.5;
    const swell = 1 + charge * 0.5 * Math.sin(clockTime * rate * 1.7 + i * 1.3);
    mat.emissiveIntensity =
      (2.4 + Math.sin(clockTime * rate + i * 2.7) * 0.6) * (1 - hush * 0.7) * (1 - charge * 0.82) * swell;
  });

  // the ribbon board circulates (and stills during the hush)
  if (ledTex) ledTex.offset.x = (ledTex.offset.x + dt * 0.014 * (1 - hush)) % 1;

  // the fallen tumble into the void
  for (let i = fallers.length - 1; i >= 0; i--) {
    const f = fallers[i];
    const age = clockTime - f.born;
    f.vy -= 22 * dt;
    f.vx *= Math.pow(0.6, dt);
    f.mesh.position.x += f.vx * dt;
    f.mesh.position.y += f.vy * dt;
    const fade = Math.max(0, 1 - Math.max(0, age - 0.8) / 1.6);
    f.mesh.material.opacity = fade;
    f.mesh.material.emissiveIntensity = 2.6 * fade;
    if (fade <= 0) {
      arena.remove(f.mesh);
      f.mesh.material.dispose();
      f.mesh.geometry.dispose();
      fallers.splice(i, 1);
    }
  }

  tickDemo(dt);
  updateBlobs(dt, clockTime);
  updateCharge(dt);
  fadeCharge(dt);
  updateGavel(dt);
  updateShocks(dt);

  // broadcast-camera choreography
  if (camAnim) {
    camAnim.t += dt;
    const p = Math.min(camAnim.t / camAnim.dur, 1);
    const k = p * p * (3 - 2 * p); // smooth in-out
    camera.position.lerpVectors(camAnim.fromPos, shotPos, k);
    const tgt = new THREE.Vector3().lerpVectors(camAnim.fromTgt, shotTgt, k);
    camera.lookAt(tgt);
    if (p >= 1) { camAnim = null; camera.position.copy(shotPos); }
  } else if (!controls.enabled) {
    camera.position.copy(shotPos);
    camera.lookAt(shotTgt); // hold the shot
  }
  if (camReleaseAt && clockTime >= camReleaseAt) {
    releaseCamera();
    camReleaseAt = 0;
  }
  // shell camera: dolly toward the UI's target distance while the arena slowly
  // spins. Skipped during a broadcast shot — otherwise the dolly and the shot
  // lerp fight each other for the camera every frame.
  if (controls.enabled && !camAnim) {
    const off = camera.position.clone().sub(controls.target);
    const cur = off.length();
    if (cur > 0.001 && Math.abs(cur - targetDist) > 0.01) {
      const nd = cur + (targetDist - cur) * Math.min(1, dt * 2.0);
      camera.position.copy(controls.target).add(off.multiplyScalar(nd / cur));
    }
  }
  if (controls.enabled) controls.update();

  // screenshake rides ON TOP of whatever placed the camera this frame (cut,
  // hold, or free orbit). Applied after lookAt/controls so the roll survives.
  // During a hitstop dt is 0, so the displaced impact frame simply holds.
  if (trauma > 0) {
    trauma = Math.max(0, trauma - dt * 1.35);
    const s = trauma * trauma;
    const tt = clockTime * 37;
    camera.position.x += (Math.sin(tt * 1.3) + Math.sin(tt * 2.9 + 1.7)) * 0.5 * s * 0.85;
    camera.position.y += (Math.sin(tt * 1.7 + 2.1) + Math.sin(tt * 3.7)) * 0.5 * s * 0.6;
    camera.rotation.z += (Math.sin(tt * 2.3 + 0.7) + Math.sin(tt * 4.1 + 3.1)) * 0.5 * s * 0.035;
  }

  composer.render();
  requestAnimationFrame(frame);
}

// ---------- shell UI: navbar / play / mode boxes drive the arena camera ----------
let DEMO_ON = false;                 // auto knockback demo OFF — the UI drives the arena now
const HOME_DIST = 56, ZOOM_DIST = 30;
let targetDist = HOME_DIST;          // land on the full-size, slowly-spinning arena

// ---------- the gavel: the court's verdict, physically delivered ----------
// The truth column is EVIDENCE; the gavel is SENTENCE. It materializes above
// the centre, cocks back, falls hard, and the strike is the exact frame the
// damage lands and the loser is launched — hitstop, shake, shockwave and blow
// all keyed to one contact instant, all scaled by one `impact` scalar
// (damage / cap). A graze taps; a haymaker rocks the frame.
const gavelMats = [];
const gavel = (() => {
  const g = new THREE.Group();
  const reg = (m) => { m.transparent = true; gavelMats.push(m); return m; };
  const core = reg(new THREE.MeshStandardMaterial({
    color: 0x241540, roughness: 0.35, metalness: 0.55,
    emissive: 0x5a35c8, emissiveIntensity: 0.55,
  }));
  const gold = reg(new THREE.MeshStandardMaterial({
    color: 0x7a5a18, roughness: 0.3, metalness: 0.7,
    emissive: 0xf2b957, emissiveIntensity: 2.0,
  }));
  const violet = reg(new THREE.MeshStandardMaterial({
    color: 0x1a1030, roughness: 0.4, metalness: 0.3,
    emissive: 0x8a5cff, emissiveIntensity: 1.3,
  }));

  // head: axis along X, strikes with its face
  const head = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 6.2, 28), core);
  head.rotation.z = Math.PI / 2;
  g.add(head);
  for (const sx of [-1, 1]) { // gold rims at each striking face
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.17, 14, 40), gold);
    rim.rotation.y = Math.PI / 2;
    rim.position.x = sx * 3.1;
    g.add(rim);
  }
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.1, 12, 40), gold);
  band.rotation.y = Math.PI / 2;
  g.add(band);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 7.4, 14), violet);
  handle.position.y = 1.5 + 3.7;
  g.add(handle);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 16), gold);
  pommel.position.y = 1.5 + 7.4;
  g.add(pommel);

  g.visible = false;
  arena.add(g); // rides the arena's bob like everything else on the floor
  return g;
})();

// ---------- THE CHARGE: anticipation, scaled to the size of the blow ----------
// The reveal used to deliver everything in one clump at the gavel, so there was
// nothing to wait for. The charge splits the information in two: the world tells
// you HOW BIG this is before it tells you WHO it lands on. Since the damage is
// the GAP between the two answers, "this is a big one" means exactly "one of us
// nailed it and one of us didn't" — felt by both players at once, neither
// knowing which they are.
//
// Everything here is dead centre and symmetric BY CONSTRUCTION. A charge that
// leaned toward the loser's side would leak the answer and kill the moment.
//
// It scales to near-nothing for a graze on purpose. A ten-round match cannot
// afford ceremony on every round — small rounds get waved through, and that
// contrast is what makes a big one land.
const CHARGE_MIN = 0.22, CHARGE_MAX = 2.1;
export function chargeDuration(impact) {
  return CHARGE_MIN + (CHARGE_MAX - CHARGE_MIN) * Math.pow(Math.min(1, Math.max(0, impact)), 1.5);
}

let charge = 0;           // 0..1, drives crowd + gather glow
let chargeAnim = null;

// the gather: light drawn INTO the point where the truth will land
const gatherGlow = (() => {
  const g = new THREE.Mesh(
    new THREE.CircleGeometry(1, 48),
    new THREE.MeshBasicMaterial({
      color: 0xffc978, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }),
  );
  g.rotation.x = -Math.PI / 2;
  g.position.y = 0.09;
  g.visible = false;
  arena.add(g);
  return g;
})();

// ---------- the judge ----------
// Gustav's call: an astral judge-god, seen only as the SHADOW it casts across
// the floor. A shadow is the right answer for a reason beyond cost — the reveal
// camera looks slightly DOWN, so a figure big enough to swing this gavel would
// sit far above the frame and never be seen. The shadow implies the scale
// instead of asserting it, and it reads at every camera angle we might pick.
const judgeShadow = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');

  // soft-edged silhouette: hood, shoulders, and one arm raised with the gavel.
  // Blurred hard — a crisp shadow would read as a decal stuck on the floor.
  x.filter = 'blur(9px)';
  x.fillStyle = '#000';
  x.beginPath(); x.ellipse(256, 150, 54, 66, 0, 0, Math.PI * 2); x.fill();      // hood
  x.beginPath();                                                                 // shoulders → robe
  x.moveTo(160, 232); x.quadraticCurveTo(256, 196, 352, 232);
  x.lineTo(410, 470); x.quadraticCurveTo(256, 430, 102, 470); x.closePath(); x.fill();
  x.lineWidth = 34; x.strokeStyle = '#000'; x.lineCap = 'round';                 // raised arm
  x.beginPath(); x.moveTo(330, 250); x.quadraticCurveTo(408, 190, 402, 104); x.stroke();
  x.lineWidth = 54;                                                              // gavel head
  x.beginPath(); x.moveTo(360, 84); x.lineTo(446, 84); x.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 30),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0.07, -7);
  m.visible = false;
  arena.add(m);
  return m;
})();

// Starts the charge. onDone fires when the world is fully wound up — the truth
// column lands on that frame, so the anticipation resolves INTO the evidence
// rather than running alongside it.
function playCharge(impact, onDone) {
  if (REDUCED_MOTION) { if (onDone) onDone(); return; }
  const dur = chargeDuration(impact);
  chargeAnim = { t: 0, dur, impact, onDone };
  gatherGlow.visible = true;
  judgeShadow.visible = true;
}

function updateCharge(dt) {
  if (!chargeAnim) return;
  const a = chargeAnim;
  a.t += dt;
  const p = Math.min(a.t / a.dur, 1);
  charge = p * a.impact;         // a graze barely disturbs the world at all

  // the glow contracts as it brightens: energy drawn to a point, not a bloom
  const s = 13 - 10 * (p * p);
  gatherGlow.scale.set(s, s, s);
  gatherGlow.material.opacity = 0.06 + 0.5 * p * p * (0.35 + a.impact * 0.65);

  // the judge resolves out of the dark. Held well under 1 — the moment it
  // becomes crisp it stops being a presence and starts being a sprite.
  judgeShadow.material.opacity = p * (0.2 + a.impact * 0.42);
  const js = 1.25 - 0.3 * p;
  judgeShadow.scale.set(js, js, js);

  if (p >= 1) {
    chargeAnim = null;
    if (a.onDone) a.onDone();
  }
}

// the strike: the shadow lunges as the arm comes down, then lets go
function judgeStrike(impact) {
  judgeShadow.scale.set(1.05 + impact * 0.25, 1, 1.32 + impact * 0.5);
  judgeShadow.material.opacity = 0.28 + impact * 0.5;
}
function fadeCharge(dt) {
  if (chargeAnim) return;
  if (charge > 0) charge = Math.max(0, charge - dt * 1.1);
  if (gatherGlow.visible) {
    gatherGlow.material.opacity = Math.max(0, gatherGlow.material.opacity - dt * 2.2);
    if (gatherGlow.material.opacity <= 0) gatherGlow.visible = false;
  }
  if (judgeShadow.visible) {
    judgeShadow.material.opacity = Math.max(0, judgeShadow.material.opacity - dt * 0.85);
    if (judgeShadow.material.opacity <= 0) judgeShadow.visible = false;
  }
}

const GAVEL_REST_Y = 1.5;   // head radius — face touching the floor
let gavelAnim = null;

// phase lengths (s). appear→cock→fall; strike fires at the end of `fall`.
const G_APPEAR = 0.35, G_COCK = 0.3, G_FALL = 0.2, G_SETTLE = 0.55, G_FADE = 0.4;

function playGavel(impact, onStrike) {
  if (REDUCED_MOTION) { if (onStrike) onStrike(); return; }
  gavel.visible = true;
  gavel.position.set(0, 30, 0);
  gavel.rotation.set(0, 0, 0);
  gavelMats.forEach((m) => { m.opacity = 0; });
  gavelAnim = { phase: 'appear', t: 0, impact, onStrike };
}

function updateGavel(dt) {
  if (!gavelAnim) return;
  const a = gavelAnim;
  a.t += dt;
  const ease = (p) => p * p * (3 - 2 * p);
  if (a.phase === 'appear') {          // materialize, drifting down
    const p = Math.min(a.t / G_APPEAR, 1);
    gavelMats.forEach((m) => { m.opacity = p; });
    gavel.position.y = 30 - ease(p) * 6;
    gavel.rotation.y = (1 - p) * 0.6;
    if (p >= 1) { a.phase = 'cock'; a.t = 0; }
  } else if (a.phase === 'cock') {     // the wind-up: a breath upward
    const p = Math.min(a.t / G_COCK, 1);
    gavel.position.y = 24 + ease(p) * 2.2;
    gavel.rotation.z = ease(p) * -0.14;
    if (p >= 1) { a.phase = 'fall'; a.t = 0; }
  } else if (a.phase === 'fall') {     // the sentence comes down FAST
    const p = Math.min(a.t / G_FALL, 1);
    gavel.position.y = 26.2 - p * p * (26.2 - GAVEL_REST_Y);
    gavel.rotation.z = -0.14 * (1 - p);
    if (p >= 1) {
      gavel.position.y = GAVEL_REST_Y;
      a.phase = 'settle'; a.t = 0;
      // THE CONTACT FRAME — everything keys off this instant
      spawnShock(a.impact);
      judgeStrike(a.impact);   // the arm comes down: the shadow lunges with it
      floorUniforms.uBurst.value.set(0, 0, clockTime, 0.7 + a.impact * 0.9);
      hitstop(55 + a.impact * 45);
      addTrauma(0.28 + a.impact * 0.55);
      if (a.onStrike) { const f = a.onStrike; a.onStrike = null; f(); }
    }
  } else if (a.phase === 'settle') {   // a short honest bounce, then rest
    const p = Math.min(a.t / G_SETTLE, 1);
    gavel.position.y = GAVEL_REST_Y + Math.sin(p * Math.PI) * 0.7 * (1 - p);
    if (p >= 1) { a.phase = 'fade'; a.t = 0; }
  } else if (a.phase === 'fade') {     // dissolve back into the astral
    const p = Math.min(a.t / G_FADE, 1);
    gavelMats.forEach((m) => { m.opacity = 1 - p; });
    gavel.position.y = GAVEL_REST_Y + ease(p) * 2.4;
    if (p >= 1) { gavel.visible = false; gavelAnim = null; }
  }
}

// the strike's shockwave — an expanding gold ring on the floor
const shocks = [];
const shockGeo = new THREE.RingGeometry(0.86, 1.0, 64);
shockGeo.rotateX(-Math.PI / 2);
function spawnShock(impact) {
  const m = new THREE.Mesh(shockGeo, new THREE.MeshBasicMaterial({
    color: 0xffd38a, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  }));
  m.position.y = 0.12;
  arena.add(m);
  shocks.push({ mesh: m, t: 0, dur: 0.65, max: 9 + impact * 11 });
}
function updateShocks(dt) {
  for (let i = shocks.length - 1; i >= 0; i--) {
    const s = shocks[i];
    s.t += dt;
    const p = Math.min(s.t / s.dur, 1);
    const scale = 1 + (1 - Math.pow(1 - p, 2)) * s.max;
    s.mesh.scale.set(scale, 1, scale);
    s.mesh.material.opacity = 0.9 * (1 - p) * (1 - p);
    if (p >= 1) {
      arena.remove(s.mesh);
      s.mesh.material.dispose();
      shocks.splice(i, 1);
    }
  }
}

// ---------- arena API: the surface the game engine drives ----------
// The engine (game/match.js) knows nothing about three.js. It emits events;
// this adapter turns them into physics. Everything below is presentation —
// no scoring, no rules.
const HOME_X = 2.5;                  // where a blob stands at full health
const RIM_X = R_FLOOR - 1.6;         // the last spot still ON the platform
const xForCells = (cells) => HOME_X + (cells / 11) * (RIM_X - HOME_X);

// Drive a blob to an ABSOLUTE cumulative position. `blowCells` is how hard
// THIS round hit (drives hop height and lean), separate from where it lands —
// that's what makes a small nudge late in a match still read as a small nudge.
function driveBlob(b, dir, totalCells, blowCells, fatal) {
  b.kb = {
    t: -0.12, dur: fatal ? 0.95 : 0.7 + Math.min(blowCells, 6) * 0.05,
    x0: b.x,
    x1: dir * (fatal ? R_FLOOR + 6 : xForCells(Math.min(totalCells, 11))),
    hop: clampv(0.5 + blowCells * 0.42, 0.35, 3.4),
    lean: dir * clampv(0.2 + blowCells * 0.12, 0.2, 0.95),
    die: !!fatal, falling: false, fallV: 0
  };
}

// The scorch trail: cells lit from the previous resting place out to the new
// one, so the eye reads the DISTANCE MOVED, not just the endpoint.
function markTrail(dir, lane, colorIdx, fromCells, toCells, fatal) {
  const a = Math.max(0, Math.floor(fromCells));
  const bEnd = Math.min(Math.ceil(toCells), 11);
  const cells = [];
  for (let k = a; k <= bEnd; k++) cells.push([dir < 0 ? -1 - k : k, lane]);
  runners.push({ cells, idx: 0, next: 0, colorIdx, dir, lane, fatal: !!fatal });
}

const ArenaAPI = {
  // called when a match begins: clear the floor, seat both blobs, cut the shot
  beginMatch() {
    heldCells.length = 0;
    runners = [];
    seatBlob(youBlob); seatBlob(oppBlob);
    youBlob.x = -HOME_X; oppBlob.x = HOME_X;
    youBlob.brace = oppBlob.brace = false;
    hushTarget = 0; trauma = 0;
    gavelAnim = null; gavel.visible = false;
    chargeAnim = null; charge = 0;
    gatherGlow.visible = false; gatherGlow.material.opacity = 0;
    judgeShadow.visible = false; judgeShadow.material.opacity = 0;
    cutToShot(ANSWER_POS, ANSWER_TGT, 1.2);
    camReleaseAt = 0;
  },

  // a new question: come back in close for the part the player actually plays
  playRoundStart() {
    cutToShot(ANSWER_POS, ANSWER_TGT, 0.7);
  },

  // the gather: answers are locked, the world goes quiet, both duellists brace.
  // the camera pulls back here — the widening is the intake of breath before
  // the truth column lands.
  playGather() {
    hushTarget = 1;
    youBlob.brace = oppBlob.brace = true;
    cutToShot(MATCH_POS, MATCH_TGT, 0.9);
  },

  // the charge: the world winds up in proportion to how big the blow will be,
  // WITHOUT revealing who takes it. onDone fires when it peaks — the truth
  // lands on that frame. See playCharge() for why this exists.
  playCharge(impact, onDone) { playCharge(impact, onDone); },
  chargeMs(impact) { return chargeDuration(impact) * 1000; },

  // the truth lands dead centre — always. the arena is an error space.
  // onLand fires the frame the column reaches full height (the DOM stamps
  // the truth number on that beat).
  playReveal(r, onLand) {
    camReleaseAt = 0;
    spawnTruthColumn(onLand);
  },

  // the sentence: the gavel falls; onStrike fires on the contact frame —
  // the HUD applies damage inside it, so the number and the blow share the
  // same instant. impact scales hitstop/shake/shockwave.
  playVerdict(r, onStrike) {
    const impact = Math.min(1, Math.max(0, (r.damage || 0) / 3000));
    playGavel(impact, onStrike);
  },

  // the blow itself: only the round's loser is moved
  playDamage(d) {
    hushTarget = 0;
    youBlob.brace = oppBlob.brace = false;
    const loserIsYou = d.loser === 'you';
    const b = loserIsYou ? youBlob : oppBlob;
    const dir = loserIsYou ? -1 : 1;
    const side = loserIsYou ? d.you : d.opp;
    const before = Math.abs(b.x) <= HOME_X + 0.01 ? 0 : ((Math.abs(b.x) - HOME_X) / (RIM_X - HOME_X)) * 11;
    const blow = Math.max(0, side.cells - before);

    driveBlob(b, dir, side.cells, blow, d.fatal);
    markTrail(dir, b.lane, loserIsYou ? 0 : 1, before, side.cells, d.fatal);

    // a death gets the camera's full attention: swing toward the doomed side
    // and let time thicken while they go over the rim
    if (d.fatal && !REDUCED_MOTION) {
      cutToShot(new THREE.Vector3(dir * 6, 6, 24), new THREE.Vector3(dir * 13, -3, 0), 0.5);
      slowmo(750);
    }
  },

  playMatchEnd() {
    camReleaseAt = clockTime + 3.2;  // hand the camera back for the result card
  },

  endMatch() {
    seatBlob(youBlob); seatBlob(oppBlob);
    youBlob.x = -HOME_X; oppBlob.x = HOME_X;
    youBlob.brace = oppBlob.brace = false;
    hushTarget = 0;
    heldCells.length = 0;
    runners = [];
    gavelAnim = null; gavel.visible = false;
    chargeAnim = null; charge = 0;
    gatherGlow.visible = false; gatherGlow.material.opacity = 0;
    judgeShadow.visible = false; judgeShadow.material.opacity = 0;
    releaseCamera();
  },

  zoom(dist) { targetDist = dist; },

  // ---- dev-only surface, used by dev-panel.js (loaded only with ?dev) ----
  // Handing out the live vectors lets the panel mutate the framing in place and
  // see it on the next frame, with no rebuild and no separate preview path —
  // what you tune is literally what the match uses.
  _dev: {
    shots: { answer: { pos: ANSWER_POS, tgt: ANSWER_TGT }, reveal: { pos: MATCH_POS, tgt: MATCH_TGT } },
    preview(which, dur) {
      const s = which === 'reveal'
        ? { pos: MATCH_POS, tgt: MATCH_TGT }
        : { pos: ANSWER_POS, tgt: ANSWER_TGT };
      cutToShot(s.pos, s.tgt, dur == null ? 0.45 : dur);
    },
    // re-apply without a transition, so dragging a slider tracks the pointer
    apply(which) {
      const s = which === 'reveal'
        ? { pos: MATCH_POS, tgt: MATCH_TGT }
        : { pos: ANSWER_POS, tgt: ANSWER_TGT };
      shotPos.copy(s.pos); shotTgt.copy(s.tgt);
      camAnim = null;
      controls.enabled = false;
    },

    // Run the whole reveal — gather, pull-back, truth column, gavel, impact,
    // launch — on demand, at whatever framing is currently dialled in. Moving
    // the camera alone tells you nothing: the reveal shot exists to hold a
    // gavel drop and a body thrown past the rim, so you have to SEE that
    // happen to judge it. Beats mirror hud.js BEAT so the rehearsal matches
    // the real thing.
    rehearse(kind) {
      const DAMAGE = { graze: 260, solid: 1300, haymaker: 2900, fatal: 3000 };
      const damage = DAMAGE[kind] == null ? 1300 : DAMAGE[kind];
      const fatal = kind === 'fatal';

      // always start from a clean, repeatable pose
      seatBlob(youBlob); seatBlob(oppBlob);
      youBlob.x = -HOME_X; oppBlob.x = HOME_X;
      heldCells.length = 0;
      runners = [];
      gavelAnim = null; gavel.visible = false;
    chargeAnim = null; charge = 0;
    gatherGlow.visible = false; gatherGlow.material.opacity = 0;
    judgeShadow.visible = false; judgeShadow.material.opacity = 0;
      trauma = 0;

      const cells = fatal ? 14 : Math.max(1, Math.round((damage / 3000) * 8));
      const r = { damage };
      const d = { loser: 'opp', you: { cells: 0 }, opp: { cells }, fatal };

      const impact = Math.min(1, damage / 3000);
      cutToShot(ANSWER_POS, ANSWER_TGT, 0.25);
      setTimeout(() => {
        ArenaAPI.playGather();
        // charge → truth → gavel, the same elastic chain the real reveal runs
        playCharge(impact, () => {
          ArenaAPI.playReveal(r, () => {});
          setTimeout(() => ArenaAPI.playVerdict(r, () => ArenaAPI.playDamage(d)), 1750);
        });
      }, 260);
      if (fatal) setTimeout(() => { seatBlob(oppBlob); oppBlob.x = HOME_X; }, 9000);
    },
  },
};

// ---------- shell wiring ----------
const uiEl = (id) => document.getElementById(id);
const hudRoot = uiEl('hud');
let match = null, hud = null, demo = null;

const showScreen = (id) => {
  ['landing', 'modes', 'lobby'].forEach((s) => uiEl(s).classList.toggle('hidden', s !== id));
  uiEl('backBtn').classList.toggle('hidden', id === 'landing');
};

let room = null;

function teardown() {
  if (demo) { demo.stop(); demo = null; }
  if (hud) { hud.destroy(); hud = null; }
  if (match) { match.destroy(); match = null; }
  if (room) { room.leave(); room = null; }
}

let lastMatchOpts = null; // remembered so replay restarts the SAME mode

async function startMatch(opts = {}) {
  lastMatchOpts = opts;
  const [{ createMatch }, { createHud }, { createBotOpponent }] = await Promise.all([
    import('./game/match.js'),
    import('./game/hud.js'),
    import('./game/opponent.js'),
  ]);
  teardown();

  showScreen(null);
  targetDist = ZOOM_DIST;
  ArenaAPI.beginMatch();

  const seed = opts.seed ?? ((Math.random() * 1e9) | 0);
  // Who sits opposite is now chosen HERE, not inside the engine. Swapping this
  // for a recorded ghost or a remote peer is the whole online plan.
  match = createMatch({
    ...opts,
    seed,
    opponent: createBotOpponent({
      preset: opts.botPreset || 'steady',
      seed: seed ^ 0x5f3759df,
    }),
  });
  hud = createHud(hudRoot, match, ArenaAPI);
  match.start();
}

// Demo / attract mode: two bots duel each other on the real arena, forever.
// It runs the SAME engine as a played match — real questions, real scoring,
// real cumulative knockback — so it doubles as a physics soak test.
async function startDemo() {
  const [{ createDemo }, { createHud }] = await Promise.all([
    import('./game/demo.js'),
    import('./game/hud.js'),
  ]);
  teardown();

  showScreen(null);
  targetDist = ZOOM_DIST;

  demo = createDemo({
    arena: ArenaAPI,
    seed: (Math.random() * 1e9) | 0,
    // each re-rack builds a new match, so the HUD is rebuilt with it
    onMatch: (m, info) => {
      match = m;
      ArenaAPI.beginMatch();
      if (hud) hud.destroy();
      hud = createHud(hudRoot, m, ArenaAPI, { spectator: true, youName: info.youName });
    },
  });
}

// ---------- online: duel a friend ----------
//
// Both browsers run their own copy of the engine on the same seed. Neither is
// authoritative and neither needs to be: scoring is deterministic, so the same
// two answers produce the same damage on both screens without anyone asking a
// server. See game/net.js for what that buys and what it costs.
async function startOnline({ code, host }) {
  const [{ createMatch }, { createHud }, { createRemoteOpponent }, net] = await Promise.all([
    import('./game/match.js'),
    import('./game/hud.js'),
    import('./game/opponent.js'),
    import('./game/net.js'),
  ]);

  const nameField = uiEl('playerName');
  const myName = (nameField.value || '').trim().slice(0, 14) || 'Anonymous';
  localStorage.setItem('plumbline:name', myName);

  const err = uiEl('lobbyErr');
  const showErr = (msg) => { err.textContent = msg; err.classList.remove('hidden'); };
  err.classList.add('hidden');

  if (host) {
    uiEl('lobbyActions').classList.add('hidden');
    uiEl('lobbyLink').classList.remove('hidden');
    uiEl('linkField').value = net.roomLink(code);
  } else {
    uiEl('lobbyActions').classList.add('hidden');
    uiEl('lobbySub').textContent = 'joining ' + code + '…';
    uiEl('lobbyLink').classList.remove('hidden');
    uiEl('linkField').value = net.roomLink(code);
    uiEl('waitMsg').textContent = 'connecting…';
  }

  let opponentCtl = null;

  room = net.createRoom({
    code,
    host,
    name: myName,
    onPeer: (peer) => { uiEl('waitMsg').textContent = peer + ' is here — starting…'; },
    onMessage: (kind, payload) => { if (opponentCtl) opponentCtl.receive(kind, payload); },
    onLeave: () => {
      if (match && match.state.phase !== 'match_end') showErr('Your opponent left the duel.');
      teardown();
      ArenaAPI.endMatch();
      targetDist = HOME_DIST;
      showScreen('lobby');
      uiEl('lobbyActions').classList.remove('hidden');
      uiEl('lobbyLink').classList.add('hidden');
    },
    onStart: ({ seed, peerName }) => {
      showScreen(null);
      targetDist = ZOOM_DIST;
      ArenaAPI.beginMatch();

      opponentCtl = createRemoteOpponent({ room, name: peerName });
      match = createMatch({
        seed,
        opponent: opponentCtl,
        // No shared Next button exists, so the match paces itself identically
        // on both screens instead of waiting on either player.
        timings: { autoNextMs: 2600 },
      });
      hud = createHud(hudRoot, match, ArenaAPI, { youName: myName, online: true });
      match.start();
    },
  });
}

async function openLobby(prefillCode) {
  const net = await import('./game/net.js');
  teardown();
  ArenaAPI.endMatch();
  targetDist = HOME_DIST;
  showScreen('lobby');

  uiEl('lobbyActions').classList.remove('hidden');
  uiEl('lobbyLink').classList.add('hidden');
  uiEl('lobbyErr').classList.add('hidden');
  uiEl('playerName').value = localStorage.getItem('plumbline:name') || '';

  if (prefillCode) {
    uiEl('lobbyTitle').textContent = 'Join the duel';
    uiEl('lobbySub').textContent = 'Room ' + prefillCode + ' — pick a name and go.';
    uiEl('lobbyActions').innerHTML = '<button class="go wide" id="joinBtn">Join</button>';
    uiEl('joinBtn').addEventListener('click', () => startOnline({ code: prefillCode, host: false }));
  } else {
    uiEl('lobbyTitle').textContent = 'Duel a friend';
    uiEl('lobbySub').textContent = 'Pick a name, then send the link.';
    uiEl('lobbyActions').innerHTML = '<button class="go wide" id="hostBtn">Create a duel</button>';
    uiEl('hostBtn').addEventListener('click', () => startOnline({ code: net.newRoomCode(), host: true }));
  }
  setTimeout(() => uiEl('playerName').focus(), 80);
}

function quitMatch() {
  teardown();
  ArenaAPI.endMatch();
  targetDist = HOME_DIST;
  showScreen('landing');
}

uiEl('playBtn').addEventListener('click', () => showScreen('modes'));

// Real modes. Each playable mode picks its question pool; 'friend' is the
// Phase-4 invite-link slot — locked until the Supabase async duel exists.
const MODES = {
  reasoning: () => startMatch({ botPreset: 'steady', pool: 'reasoning' }),
  gk: () => startMatch({ botPreset: 'steady', pool: 'gk' }),
  spectate: () => startDemo(),
  friend: () => openLobby(null),   // no longer "coming soon" — it's live
};
document.querySelectorAll('.modebox').forEach((box) => {
  box.addEventListener('click', () => {
    const run = MODES[box.dataset.mode];
    if (run) run();
  });
});

uiEl('backBtn').addEventListener('click', quitMatch);
// Replay = same mode, same opts, fresh seed (createMatch rolls one when unset).
// Online matches never reach this: a rematch needs both players to agree, so
// the HUD leaves the button out entirely.
hudRoot.addEventListener('plumbline:replay', () => {
  if (lastMatchOpts) startMatch(lastMatchOpts);
});

// Copy the invite link.
document.addEventListener('click', (e) => {
  if (e.target && e.target.id === 'copyLink') {
    navigator.clipboard.writeText(uiEl('linkField').value);
    e.target.textContent = 'Copied ✓';
    setTimeout(() => { e.target.textContent = 'Copy'; }, 1600);
  }
});

// Arriving on ?m=CODE means someone sent you a duel — go straight to the lobby
// with the room prefilled rather than making them hunt for the mode card.
(async () => {
  const net = await import('./game/net.js');
  const code = net.roomFromUrl();
  if (code) openLobby(code);
})();

// Tuning rig. Dynamically imported so it is not in the bundle a player loads —
// visit ?dev to get camera sliders and the card-style switcher.
if (new URLSearchParams(location.search).has('dev')) {
  import('./dev-panel.js')
    .then((m) => m.mountDevPanel(ArenaAPI))
    .catch((e) => console.warn('[dev] panel failed to load', e));
}

frame();
