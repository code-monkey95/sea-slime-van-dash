// Sea Slime Van Dash 3D — a cartoon open-town driving game for Phil.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './RoundedBoxGeometry.js';

const $ = id => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ------------------------------------------------------------------ renderer, scene, light
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const mobile = matchMedia('(pointer:coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const SKY_TOP = new THREE.Color('#4f8fd6'), SKY_HOR = new THREE.Color('#cfe6f5');
scene.fog = new THREE.Fog(SKY_HOR, 140, 520);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.5, 1200);
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

// sky dome with a soft gradient
{
  const g = new THREE.SphereGeometry(900, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: SKY_TOP }, hor: { value: SKY_HOR } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 p; void main(){ float h = clamp(normalize(p).y*2.2,0.,1.); gl_FragColor = vec4(mix(hor, top, h),1.); }'
  });
  scene.add(new THREE.Mesh(g, m));
}
scene.add(new THREE.HemisphereLight('#dceeff', '#5c7a3a', 1.1));
const sun = new THREE.DirectionalLight('#fff3dd', 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
const S = 70;
Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 300 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

// ------------------------------------------------------------------ materials
const mats = {};
const mat = (c, o = {}) => (mats[c + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0, ...o }));
const glass = new THREE.MeshStandardMaterial({ color: '#1d3557', roughness: 0.15, metalness: 0.3 });
function at(m, x, y, z) { m.position.set(x, y, z); return m; }
function shadowed(m) { m.castShadow = true; m.receiveShadow = true; return m; }
function box(w, h, d, c, r = 0.2, o) {
  const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
  return shadowed(new THREE.Mesh(g, typeof c === 'string' ? mat(c, o) : c));
}
function cyl(rt, rb, h, c, seg = 16) { return shadowed(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), typeof c === 'string' ? mat(c) : c)); }
function ball(r, c, o) { return shadowed(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), typeof c === 'string' ? mat(c, o) : c)); }

// ------------------------------------------------------------------ world layout
const ROADS = [-150, -90, -30, 30, 90, 150];
const RW = 12, HALF = 172;
const colliders = [];          // {x,z,hx,hz} boxes
const circles = [];            // {x,z,r,obj?,kind}
const world = new THREE.Group(); scene.add(world);

// ground with gentle colour variation
{
  const g = new THREE.PlaneGeometry(1400, 1400, 140, 140);
  g.rotateX(-Math.PI / 2);
  const col = [], c = new THREE.Color(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const n = Math.sin(x * 0.05) * Math.cos(z * 0.043) + Math.sin(x * 0.013 + z * 0.02);
    c.set('#6aa84f').lerp(new THREE.Color('#8cc063'), 0.5 + n * 0.25);
    const d = Math.max(Math.abs(x), Math.abs(z));
    if (d > 200) p.setY(i, Math.pow((d - 200) / 60, 2) * 4 * (1 + 0.4 * n));   // hills outside town
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  ground.receiveShadow = true; world.add(ground);
}
// distant mountains with snow
{
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2 + rand(-0.08, 0.08), r = rand(430, 520), h = rand(70, 150);
    const m = new THREE.Mesh(new THREE.ConeGeometry(rand(70, 120), h, 7, 1), mat('#6f7f8f', { flatShading: true }));
    m.position.set(Math.cos(a) * r, h / 2 - 5, Math.sin(a) * r); m.rotation.y = rand(0, 3);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 7, 1), mat('#f4f7fa', { flatShading: true }));
    const k = h * 0.32; cap.scale.set(m.geometry.parameters.radius * 0.33, k, m.geometry.parameters.radius * 0.33);
    cap.position.y = h / 2 - k / 2 + 0.5; m.add(cap); world.add(m);
  }
}
// roads, pavements, dashes
{
  const asphalt = mat('#3e4248', { roughness: 0.95 }), kerb = mat('#c9c5bd'), dashM = mat('#f1f1e8');
  const len = HALF * 2 + RW;
  const dashGeo = new THREE.PlaneGeometry(0.35, 3); dashGeo.rotateX(-Math.PI / 2);
  const dashes = [];
  for (const r of ROADS) {
    for (const vertical of [true, false]) {
      const road = new THREE.Mesh(new THREE.PlaneGeometry(vertical ? RW : len, vertical ? len : RW), asphalt);
      road.rotation.x = -Math.PI / 2; road.position.set(vertical ? r : 0, 0.03, vertical ? 0 : r); road.receiveShadow = true; world.add(road);
      for (const s of [-1, 1]) {
        const k = new THREE.Mesh(new THREE.BoxGeometry(vertical ? 1.6 : len, 0.25, vertical ? len : 1.6), kerb);
        k.position.set(vertical ? r + s * (RW / 2 + 0.8) : 0, 0.12, vertical ? 0 : r + s * (RW / 2 + 0.8)); k.receiveShadow = true; world.add(k);
      }
      for (let t = -HALF; t < HALF; t += 8) {
        if (ROADS.some(q => Math.abs(q - t) < RW)) continue;
        dashes.push(vertical ? [r, t, 0] : [t, r, Math.PI / 2]);
      }
    }
  }
  const im = new THREE.InstancedMesh(dashGeo, dashM, dashes.length), o = new THREE.Object3D();
  dashes.forEach(([x, z, a], i) => { o.position.set(x, 0.05, z); o.rotation.set(0, a, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.receiveShadow = true; world.add(im);
}
// block helpers
const blocks = [];
for (const bx of [-120, -60, 0, 60, 120]) for (const bz of [-120, -60, 0, 60, 120]) blocks.push([bx, bz]);
const special = {
  '120,120': 'crag', '-120,120': 'camp', '0,-60': 'chippy', '60,0': 'garage', '-60,-120': 'busstop',
  '-120,-60': 'field', '120,-120': 'drivethru', '0,0': 'square', '-60,60': 'skate', '60,120': 'woods', '-120,0': 'trail', '120,-60': 'woods'
};
const places = {};
const trees = [];
function addTree(x, z, s = 1, kind) {
  trees.push([x, z, s, kind ?? (Math.random() < 0.5 ? 'pine' : 'round')]);
  circles.push({ x, z, r: 0.9 * s, kind: 'tree' });
}
const HOUSE_COLS = ['#f4e3c1', '#f2c7a5', '#dfe8e2', '#f6efe4', '#e7d3a8', '#cfdbe9', '#f0d6d6'];
const ROOF_COLS = ['#a8462e', '#7f3b2b', '#5a6470', '#8c5a3c'];
function roofGeo(w, d, h) {
  const s = new THREE.Shape(); s.moveTo(-w / 2 - 0.4, 0); s.lineTo(0, h); s.lineTo(w / 2 + 0.4, 0); s.lineTo(-w / 2 - 0.4, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: d + 0.8, bevelEnabled: false }); g.translate(0, 0, -(d + 0.8) / 2); return g;
}
const winGeo = new THREE.PlaneGeometry(1.2, 1.4), frameGeo = new THREE.PlaneGeometry(1.45, 1.65), windows = [];
function house(x, z, w, d, h, rot = 0, col, roofCol) {
  const g = new THREE.Group();
  g.add(at(box(w, h, d, col ?? HOUSE_COLS[Math.floor(Math.random() * HOUSE_COLS.length)], 0.25), 0, h / 2, 0));
  const roof = shadowed(new THREE.Mesh(roofGeo(w, d, Math.min(w, d) * 0.45), mat(roofCol ?? ROOF_COLS[Math.floor(Math.random() * ROOF_COLS.length)])));
  roof.position.y = h; g.add(roof);
  // windows on the long sides, a door on the front
  const fl = Math.max(1, Math.floor(h / 3));
  for (let f = 0; f < fl; f++) for (let i = -w / 2 + 1.6; i < w / 2 - 1; i += 2.6) for (const s of [-1, 1]) {
    windows.push([g, i, 1.8 + f * 3, s * (d / 2 + 0.03), s > 0 ? 0 : Math.PI]);
  }
  const door = box(1.3, 2.2, 0.2, '#4a2f22', 0.05); door.position.set(0, 1.1, d / 2 + 0.05); g.add(door);
  g.position.set(x, 0, z); g.rotation.y = rot; world.add(g);
  const sw = Math.abs(Math.cos(rot)) > 0.5;
  colliders.push({ x, z, hx: (sw ? w : d) / 2 + 0.3, hz: (sw ? d : w) / 2 + 0.3 });
  return g;
}
function sign(text, bg = '#c0392b', fg = '#fff', w = 6) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const c = cv.getContext('2d'); c.fillStyle = bg; c.fillRect(0, 0, 512, 128);
  c.fillStyle = fg; c.font = 'bold 64px "Trebuchet MS",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
}
function rock(x, z, s, col = '#b79a8a') {
  const g = new THREE.IcosahedronGeometry(s, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const f = 1 + Math.sin(p.getX(i) * 3.1 + p.getZ(i) * 1.7) * 0.12; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.85, p.getZ(i) * f); }
  g.computeVertexNormals();
  const m = shadowed(new THREE.Mesh(g, mat(col, { flatShading: true })));
  m.position.set(x, s * 0.55, z); m.rotation.y = rand(0, 6); world.add(m);
  circles.push({ x, z, r: s * 0.95, kind: 'rock' });
  return m;
}

// skate park: deck SK.h high, bowl floor radius r0 at street level, wall curving up to the lip at r1
const SK = { x: 1e9, z: 1e9, half: 17, h: 2.4, r0: 4.5, r1: 10.5, rampLen: 6, rampW: 7,
  kickers: [{ x: -12, z: -9, len: 3.5, h: 1.0, w: 3, ry: Math.PI / 2 }, { x: 12, z: -9, len: 3.5, h: 1.0, w: 3, ry: Math.PI / 2 }] };
function skateY(r) { if (r <= SK.r0) return 0; if (r >= SK.r1) return SK.h; const t = (r - SK.r0) / (SK.r1 - SK.r0); return SK.h * t * t; }
function skateH(x, z) {
  const dx = x - SK.x, dz = z - SK.z;
  if (Math.abs(dx) <= SK.half && Math.abs(dz) <= SK.half) {
    let y = skateY(Math.hypot(dx, dz));
    if (y >= SK.h) for (const k of SK.kickers) { const u = dz - (k.z - k.len); if (Math.abs(dx - k.x) <= k.w / 2 && u >= 0 && u <= k.len) y = SK.h + k.h * u / k.len; }
    return y;
  }
  if (Math.abs(dx) <= SK.rampW / 2 && dz > SK.half && dz < SK.half + SK.rampLen) return SK.h * (1 - (dz - SK.half) / SK.rampLen);
  return null;
}
for (const [bx, bz] of blocks) {
  const kind = special[bx + ',' + bz] ?? 'houses';
  if (kind === 'houses' || kind === 'chippy' || kind === 'busstop') {
    // a ring of houses facing the roads
    for (const [ox, oz, rot] of [[-12, -15, Math.PI], [12, -15, Math.PI], [-12, 15, 0], [12, 15, 0]]) {
      if (kind === 'chippy' && ox > 0 && oz > 0) continue;
      house(bx + ox, bz + oz, rand(8, 11), rand(7, 9), rand(5, 9), rot);
    }
    for (let i = 0; i < 3; i++) addTree(bx + rand(-6, 6), bz + rand(-4, 4), rand(0.9, 1.3));
  }
  if (kind === 'chippy') {
    const shop = house(bx + 12, bz + 15, 10, 8, 5, 0, '#2f6fb0', '#22303d');
    const s = sign('FISH & CHIPS', '#ffd23f', '#1d3557', 7); s.position.set(0, 4.2, 4.12); shop.add(s);
    places.chippy = { x: bx + 12, z: bz + 22.5, label: 'the chippy' };
  }
  if (kind === 'busstop') {
    const shelter = new THREE.Group();
    shelter.add(at(box(4, 0.2, 1.6, '#2b7a3d', 0.05), 0, 2.6, 0));
    for (const sx of [-1.8, 1.8]) shelter.add(at(cyl(0.08, 0.08, 2.6, '#cfd4d8'), sx, 1.3, -0.6));
    const s = sign('BUS', '#2b7a3d', '#fff', 1.6); s.position.set(0, 3.2, 0.81); shelter.add(s);
    shelter.position.set(bx + 6, 0, bz + 25.5); world.add(shelter);
    places.busstop = { x: bx + 2, z: bz + 22, label: 'the bus stop' };
  }
  if (kind === 'garage') {
    const g = new THREE.Group();
    g.add(at(box(14, 0.6, 10, '#9aa3ab', 0.1), 0, 6.3, 0));
    for (const sx of [-6.7, 6.7]) g.add(at(box(0.6, 6, 10, '#d1d6db', 0.1), sx, 3, 0));
    g.add(at(box(14, 6, 0.6, '#d1d6db', 0.1), 0, 3, -4.7));
    const s = sign('VAN REPAIRS', '#e63946', '#fff', 8); s.position.set(0, 7.2, 5.1); g.add(s);
    g.position.set(bx, 0, bz + 14); world.add(g);
    colliders.push({ x: bx - 6.7, z: bz + 14, hx: 0.5, hz: 5 }, { x: bx + 6.7, z: bz + 14, hx: 0.5, hz: 5 }, { x: bx, z: bz + 9.3, hx: 7, hz: 0.5 });
    places.garage = { x: bx, z: bz + 15, r: 3.5, label: 'the garage bay' };
    house(bx - 12, bz - 14, 9, 8, 6, Math.PI); house(bx + 12, bz - 14, 9, 8, 7, Math.PI);
  }
  if (kind === 'crag') {
    const cols = ['#c9a38f', '#b98b78', '#d8b7a0'];
    for (let i = 0; i < 14; i++) rock(bx + rand(-18, 18), bz + rand(-18, 14), rand(2.5, 6), cols[i % 3]);
    const big = rock(bx, bz - 4, 9, '#c39582'); big.scale.y = 1.4;
    places.crag = { x: bx - 2, z: bz + 22, label: 'the crag' };
    for (let i = 0; i < 6; i++) addTree(bx + rand(-20, 20), bz + rand(-20, 20), rand(1, 1.4), 'pine');
  }
  if (kind === 'camp') {
    const lake = new THREE.Mesh(new THREE.CircleGeometry(15, 40), new THREE.MeshStandardMaterial({ color: '#3d8fc6', roughness: 0.1, metalness: 0.2 }));
    lake.rotation.x = -Math.PI / 2; lake.position.set(bx - 4, 0.06, bz - 6); world.add(lake);
    circles.push({ x: bx - 4, z: bz - 6, r: 15, kind: 'water' });
    for (const [tx, tz, c] of [[14, 8, '#e76f51'], [8, 16, '#2a9d8f'], [17, 16, '#f4a261']]) {
      const t = shadowed(new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.8, 4), mat(c, { flatShading: true })));
      t.position.set(bx + tx, 1.4, bz + tz); t.rotation.y = Math.PI / 4; world.add(t);
    }
    const fire = ball(0.6, '#ff7b00', { emissive: '#ff5500', emissiveIntensity: 1.2 }); fire.position.set(bx + 12, 0.4, bz + 13); world.add(fire);
    places.camp = { x: bx + 10, z: bz + 22, label: 'the campsite' };
    for (let i = 0; i < 10; i++) addTree(bx + rand(-22, 22), bz + rand(-22, -12), rand(1, 1.5), 'pine');
  }
  if (kind === 'trail') {
    const pts = [[bx, bz + 20], [bx - 14, bz + 8], [bx - 6, bz - 8], [bx + 12, bz - 16], [bx + 16, bz + 6]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], L = Math.hypot(x1 - x0, z1 - z0);
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(4, L + 4), mat('#9b7a52', { roughness: 1 }));
      seg.rotation.x = -Math.PI / 2; seg.rotation.z = -Math.atan2(x1 - x0, z1 - z0); seg.position.set((x0 + x1) / 2, 0.04, (z0 + z1) / 2); seg.receiveShadow = true; world.add(seg);
    }
    const nearTrail = (x, z) => pts.some(([px, pz], i) => i < pts.length - 1 && (() => { const [qx, qz] = pts[i + 1]; const t = clamp(((x - px) * (qx - px) + (z - pz) * (qz - pz)) / ((qx - px) ** 2 + (qz - pz) ** 2), 0, 1); return Math.hypot(x - (px + t * (qx - px)), z - (pz + t * (qz - pz))) < 6; })());
    for (let i = 0; i < 60 && trees.length < 400; i++) { const x = bx + rand(-21, 21), z = bz + rand(-21, 21); if (!nearTrail(x, z)) addTree(x, z, rand(0.9, 1.5), 'pine'); }
    places.trail = { x: bx, z: bz + 22, label: 'the bike trail' };
    places.trailCps = pts.slice(1);
  }
  if (kind === 'slope') {
    const snow = new THREE.Mesh(new THREE.PlaneGeometry(48, 48, 8, 8), mat('#f4f8fb', { roughness: 0.9 }));
    snow.rotation.x = -Math.PI / 2; snow.position.set(bx, 0.05, bz); snow.receiveShadow = true; world.add(snow);
    const gates = [[bx - 10, bz + 14], [bx + 10, bz + 6], [bx - 8, bz - 2], [bx + 9, bz - 10], [bx - 6, bz - 18]];
    gates.forEach(([x, z], i) => {
      for (const s of [-1, 1]) {
        const pole = cyl(0.12, 0.12, 2.4, i % 2 ? '#1d4ed8' : '#d62828'); pole.position.set(x + s * 2.6, 1.2, z); world.add(pole);
        const fl = box(0.9, 0.6, 0.04, i % 2 ? '#1d4ed8' : '#d62828', 0.02); fl.position.set(x + s * 2.6 - s * 0.45, 2.1, z); world.add(fl);
      }
    });
    for (let i = 0; i < 9; i++) {
      const x = bx + (i % 2 ? -1 : 1) * rand(16, 22), z = bz + rand(-21, 21);
      addTree(x, z, rand(1, 1.4), 'pine');
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.6, 8), mat('#ffffff', { flatShading: true })); cap.position.set(x, 6.2 * 1.1, z); world.add(cap);
    }
    places.slope = { x: bx, z: bz + 22, label: 'the top of the slope' };
    places.slopeGates = gates;
  }
  if (kind === 'field' || kind === 'woods') {
    for (let i = 0; i < (kind === 'woods' ? 26 : 5); i++) addTree(bx + rand(-21, 21), bz + rand(-21, 21), rand(0.9, 1.6));
  }
  if (kind === 'square') {
    const f = cyl(3.5, 3.8, 1, '#c9c5bd', 24); f.position.set(bx, 0.5, bz); world.add(f);
    const w = cyl(3, 3, 0.2, mat('#5fa8d3', { roughness: 0.1 })); w.position.set(bx, 1.02, bz); world.add(w);
    const sp = cyl(0.4, 0.6, 3, '#c9c5bd'); sp.position.set(bx, 2, bz); world.add(sp);
    circles.push({ x: bx, z: bz, r: 3.9, kind: 'rock' });
    for (const [ox, oz] of [[-15, -15], [15, -15], [-15, 15], [15, 15]]) addTree(bx + ox, bz + oz, 1.2, 'round');
  }
  if (kind === 'skate') {
    // raised concrete deck with a real bowl sunk into it, a roll-in ramp, two kickers and a rail
    SK.x = bx; SK.z = bz;
    const conc = mat('#c9c9c4', { roughness: 0.85 }), wall = mat('#b3b7bb', { roughness: 0.7, side: THREE.DoubleSide });
    const deck = new THREE.Shape(); deck.moveTo(-SK.half, -SK.half); deck.lineTo(SK.half, -SK.half); deck.lineTo(SK.half, SK.half); deck.lineTo(-SK.half, SK.half); deck.lineTo(-SK.half, -SK.half);
    const hole = new THREE.Path(); hole.absarc(0, 0, SK.r1, 0, Math.PI * 2, true); deck.holes.push(hole);
    const dg = new THREE.ExtrudeGeometry(deck, { depth: SK.h, bevelEnabled: false, curveSegments: 48 }); dg.rotateX(-Math.PI / 2);
    const dm = shadowed(new THREE.Mesh(dg, conc)); dm.position.set(bx, 0, bz); world.add(dm);
    const prof = []; for (let i = 0; i <= 16; i++) { const r = SK.r0 + (SK.r1 - SK.r0) * i / 16; prof.push(new THREE.Vector2(r, skateY(r, 0) + 0.01)); }
    const bowl = shadowed(new THREE.Mesh(new THREE.LatheGeometry(prof, 64), wall)); bowl.position.set(bx, 0, bz); world.add(bowl);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(SK.r0 + 0.05, 48), mat('#9aa6b2')); floor.rotation.x = -Math.PI / 2; floor.position.set(bx, 0.02, bz); floor.receiveShadow = true; world.add(floor);
    const lip = shadowed(new THREE.Mesh(new THREE.TorusGeometry(SK.r1, 0.14, 8, 72), mat('#8a9096', { metalness: 0.7, roughness: 0.3 }))); lip.rotation.x = Math.PI / 2; lip.position.set(bx, SK.h, bz); world.add(lip);
    const stripe = new THREE.Mesh(new THREE.RingGeometry(SK.r1 + 0.15, SK.r1 + 0.6, 72), mat('#ff5fa2')); stripe.rotation.x = -Math.PI / 2; stripe.position.set(bx, SK.h + 0.02, bz); world.add(stripe);
    // wedges: roll-in ramp down to the street, and two kickers on the deck
    const wedge = (len, ht, wd, c) => { const t = new THREE.Shape(); t.moveTo(0, 0); t.lineTo(len, 0); t.lineTo(0, ht); t.lineTo(0, 0); const g = new THREE.ExtrudeGeometry(t, { depth: wd, bevelEnabled: false }); g.translate(0, 0, -wd / 2); return shadowed(new THREE.Mesh(g, mat(c, { roughness: 0.6 }))); };
    const ramp = wedge(SK.rampLen, SK.h, SK.rampW, '#a9adb2'); ramp.rotation.y = -Math.PI / 2; ramp.position.set(bx, 0, bz + SK.half); world.add(ramp);
    for (const k of SK.kickers) { const w = wedge(k.len, k.h, k.w, '#e0b23a'); w.rotation.y = k.ry; w.position.set(bx + k.x, SK.h, bz + k.z); world.add(w); }
    const rail = box(8, 0.12, 0.12, mat('#d9a400', { metalness: 0.6 }), 0.04); rail.position.set(bx, SK.h + 0.8, bz - 14.5); world.add(rail);
    for (const sx of [-3.6, 3.6]) { const l = cyl(0.06, 0.06, 0.8, '#555'); l.position.set(bx + sx, SK.h + 0.4, bz - 14.5); world.add(l); }
    const sg = sign('SKATE PARK', '#ff5fa2', '#fff', 8); sg.position.set(bx - 10, SK.h + 4, bz + SK.half - 0.5); world.add(sg);
    for (const sx of [-4.2, 4.2]) { const p = cyl(0.12, 0.12, 4, '#555'); p.position.set(bx - 10 + sx, SK.h + 2, bz + SK.half - 0.6); world.add(p); }
    places.skate = { x: bx, z: bz + SK.half + SK.rampLen + 1, label: 'the skate park' };
    // laps carve round the bowl wall, halfway up
    const rr = (SK.r0 + SK.r1) / 2 + 0.6;
    places.skateCps = [0, 1, 2].flatMap(() => [0, 1, 2, 3].map(i => [bx + Math.sin(i * Math.PI / 2) * rr, bz + Math.cos(i * Math.PI / 2) * rr]));
  }
}
// instanced windows (one draw call for all of them)
{
  const gi = new THREE.InstancedMesh(winGeo, glass, windows.length), fi = new THREE.InstancedMesh(frameGeo, mat('#ffffff'), windows.length);
  const o = new THREE.Object3D(), m = new THREE.Matrix4();
  windows.forEach(([g, x, y, z, ry], i) => {
    g.updateMatrixWorld(true);
    o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.updateMatrix();
    m.multiplyMatrices(g.matrixWorld, o.matrix); gi.setMatrixAt(i, m);
    o.position.set(x, y, z - Math.sign(z) * 0.01); o.updateMatrix(); m.multiplyMatrices(g.matrixWorld, o.matrix); fi.setMatrixAt(i, m);
  });
  world.add(fi, gi);
}
// instanced trees
{
  const trunkG = new THREE.CylinderGeometry(0.25, 0.35, 2.2, 8); trunkG.translate(0, 1.1, 0);
  const pineG = new THREE.ConeGeometry(1.6, 4.2, 8); pineG.translate(0, 4, 0);
  const roundG = new THREE.IcosahedronGeometry(1.8, 1); roundG.translate(0, 3.6, 0);
  const pines = trees.filter(t => t[3] === 'pine'), rounds = trees.filter(t => t[3] !== 'pine');
  const mk = (geo, m, list) => {
    const im = new THREE.InstancedMesh(geo, m, list.length); const o = new THREE.Object3D();
    list.forEach(([x, z, s], i) => { o.position.set(x, 0, z); o.scale.setScalar(s); o.rotation.y = rand(0, 6); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.castShadow = true; im.receiveShadow = true; world.add(im);
  };
  mk(trunkG, mat('#6b4a2f'), trees);
  mk(pineG, mat('#2f6b3a', { flatShading: true }), pines);
  mk(roundG, mat('#4f9a3c', { flatShading: true }), rounds);
}
// lampposts along the roads: knock them over for cash (and heat)
const lamps = [];
{
  const poleM = mat('#2f3a44'), headM = mat('#fff6cc', { emissive: '#ffe9a0', emissiveIntensity: 0.6 });
  for (const r of ROADS) for (let t = -140; t <= 140; t += 30) {
    if (ROADS.some(q => Math.abs(q - t) < RW + 3)) continue;
    for (const [x, z] of [[r + RW / 2 + 1.2, t + 7], [t + 7, r - RW / 2 - 1.2]]) {
      const g = new THREE.Group();
      const pole = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 5, 8), poleM)); pole.position.y = 2.5; g.add(pole);
      const arm = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.12, 0.12), poleM)); arm.position.set(-0.5, 4.95, 0); g.add(arm);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), headM); head.position.set(-1, 4.8, 0); g.add(head);
      g.position.set(x, 0, z); world.add(g);
      const L = { g, x, z, down: false, fall: 0, ax: 0, az: 0 };
      lamps.push(L); circles.push({ x, z, r: 0.5, kind: 'lamp', lamp: L });
    }
  }
}

// ------------------------------------------------------------------ characters (cartoon versions of Pip and Phil)
function skinTex(base, ink) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  c.fillStyle = base; c.fillRect(0, 0, 128, 128);
  if (ink) { c.strokeStyle = ink; c.lineWidth = 5; for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(rand(0, 128), rand(0, 128), rand(6, 22), rand(0, 6), rand(0, 6)); c.stroke(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 });
}
function person(o) {
  const g = new THREE.Group(), skin = mat(o.skin ?? '#f2c6a8');
  const cap = (r, l, m) => shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 12), m));
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.18, 1.0, 0); g.add(hip); legs.push(hip);
    const leg = cap(0.16, 0.75, mat(o.legs)); leg.position.y = -0.45; hip.add(leg);
    const shoe = box(0.26, 0.16, 0.42, o.shoes ?? '#333', 0.06); shoe.position.set(0, -0.92, 0.06); hip.add(shoe);
  }
  const torso = cap(0.33, 0.55, mat(o.top)); torso.position.y = 1.32; torso.scale.set(1, 1, 0.75); g.add(torso);
  const armM = o.tattoo ? skinTex(o.skin ?? '#e9b894', o.tattoo) : skin;
  const arms = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.43, 1.6, 0);
    const upper = cap(0.1, 0.3, mat(o.sleeves ? o.top : (o.skin ?? '#f2c6a8'))); upper.position.y = -0.2; pivot.add(upper);
    const fore = cap(0.09, 0.32, armM); fore.position.y = -0.55; pivot.add(fore);
    g.add(pivot); arms.push(pivot);
  }
  const head = new THREE.Group(); head.position.y = 2.05; g.add(head);
  head.add(ball(0.3, skin));
  for (const s of [-1, 1]) {
    const eye = ball(0.065, '#ffffff'); eye.position.set(s * 0.11, 0.04, 0.26); head.add(eye);
    const iris = ball(0.04, '#4a90c8'); iris.position.set(s * 0.11, 0.04, 0.31); head.add(iris);
    const pup = ball(0.018, '#111'); pup.position.set(s * 0.11, 0.04, 0.345); head.add(pup);
  }
  const nose = ball(0.05, skin); nose.position.set(0, -0.02, 0.3); head.add(nose);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.015, 6, 16, Math.PI), mat('#8a3b3b')); smile.position.set(0, -0.1, 0.27); smile.rotation.z = Math.PI; head.add(smile);
  const hairM = mat(o.hair);
  const top = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 12, 0, Math.PI * 2, 0, Math.PI * (o.longHair ? 0.55 : 0.42)), hairM));
  top.position.y = 0.02; top.rotation.x = o.longHair ? -0.15 : -0.35; head.add(top);
  if (o.longHair) {
    const back = box(0.62, 0.8, 0.22, hairM, 0.1); back.position.set(0, -0.32, -0.16); head.add(back);
    for (const s of [-1, 1]) { const side = box(0.12, 0.62, 0.2, hairM, 0.05); side.position.set(s * 0.29, -0.22, 0.04); head.add(side); }
  }
  if (o.beard) {
    const b = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.29, 20, 10, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), mat(o.beard))); b.position.set(0, 0.0, 0.03); head.add(b);
    const tash = box(0.22, 0.05, 0.06, o.beard, 0.02); tash.position.set(0, -0.06, 0.29); head.add(tash);
  }
  if (o.shades) { const sh = box(0.5, 0.09, 0.1, mat('#2546b8', { metalness: 0.6, roughness: 0.2 }), 0.04); sh.position.set(0, 0.25, 0.22); sh.rotation.x = -0.5; head.add(sh); }
  if (o.helmet) { const h = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.35, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(o.helmet, { roughness: 0.3 }))); h.position.y = 0.04; head.add(h); }
  if (o.earring) { const e = ball(0.03, '#111'); e.position.set(0.3, -0.05, 0); head.add(e); }
  g.userData = { arms, head, legs };
  return g;
}
const PIP = { hair: '#f1dc9e', longHair: true, top: '#e85d9a', legs: '#22252b', shades: true, shoes: '#3a6fb0' };
const PHIL = { hair: '#7a5236', beard: '#8b7766', top: '#6d747c', sleeves: false, legs: '#3b3f46', tattoo: '#3d4b5c', skin: '#e9b894', earring: true };
const pip = person(PIP); scene.add(pip);
const philDriver = person(PHIL); philDriver.scale.setScalar(0.62);

// ------------------------------------------------------------------ the van (yellow, bike on the back)
const vanPaint = new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.45, metalness: 0.1 });
function makeVan() {
  const v = new THREE.Group(), body = new THREE.Group(); v.add(body);
  const Y = vanPaint;
  body.add(at(box(2.1, 1.9, 4.2, Y, 0.35), 0, 1.55, -0.3));
  body.add(at(box(2.0, 1.0, 1.4, Y, 0.35), 0, 1.05, 2.3));
  const ws = box(1.85, 0.9, 0.12, glass, 0.06); ws.position.set(0, 1.95, 1.73); ws.rotation.x = -0.35; body.add(ws);
  for (const s of [-1, 1]) {
    const w1 = box(0.08, 0.7, 1.1, glass, 0.04); w1.position.set(s * 1.06, 1.95, 1.05); body.add(w1);
    const w2 = box(0.08, 0.6, 1.5, glass, 0.04); w2.position.set(s * 1.06, 2.0, -1.0); body.add(w2);
    const stripe = box(0.06, 0.18, 4.6, '#1d3557', 0.03); stripe.position.set(s * 1.07, 1.15, 0); body.add(stripe);
    const mirror = box(0.3, 0.25, 0.12, '#222', 0.04); mirror.position.set(s * 1.18, 1.85, 1.45); body.add(mirror);
  }
  const bump = box(2.15, 0.35, 0.35, '#2a2d33', 0.12); bump.position.set(0, 0.6, 3.0); body.add(bump);
  const bumpR = box(2.15, 0.35, 0.35, '#2a2d33', 0.12); bumpR.position.set(0, 0.6, -2.45); body.add(bumpR);
  for (const s of [-1, 1]) {
    const hl = ball(0.17, '#fffbe6', { emissive: '#fff2b3', emissiveIntensity: 0.8 }); hl.position.set(s * 0.7, 1.15, 3.0); body.add(hl);
    const tl = box(0.25, 0.4, 0.06, mat('#d62828', { emissive: '#a00', emissiveIntensity: 0.4 }), 0.03); tl.position.set(s * 0.85, 1.4, -2.42); body.add(tl);
  }
  // roof bars and a mountain bike on the back
  for (const z of [-1.6, 0.6]) { const bar = box(1.9, 0.08, 0.08, '#222', 0.02); bar.position.set(0, 2.55, z); body.add(bar); }
  const bike = new THREE.Group();
  for (const z of [-0.55, 0.55]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.05, 8, 20), mat('#151515')); wh.position.set(0, 0, z); wh.rotation.y = Math.PI / 2; bike.add(wh); }
  const frame = box(0.06, 0.06, 1.0, '#e63946', 0.02); frame.position.y = 0.15; bike.add(frame);
  bike.position.set(0, 1.4, -2.75); body.add(bike); v.userData.rackBike = bike;
  philDriver.position.set(0.45, 0.55, 1.1); body.add(philDriver);
  const wheels = [];
  for (const [x, z] of [[-1, 2.2], [1, 2.2], [-1, -1.7], [1, -1.7]]) {
    const w = new THREE.Group(), spin = new THREE.Group(); w.add(spin);
    const tyre = cyl(0.48, 0.48, 0.36, '#1b1b1b', 20); tyre.rotation.z = Math.PI / 2; spin.add(tyre);
    const hub = cyl(0.26, 0.26, 0.38, '#c0c4c8', 12); hub.rotation.z = Math.PI / 2; spin.add(hub);
    const spoke = box(0.4, 0.08, 0.08, '#8a9096', 0.02); spoke.position.x = 0; spoke.rotation.x = 0; spoke.scale.set(1, 1, 1); spoke.position.set(0, 0, 0); spoke.rotation.z = 0; spoke.rotation.y = Math.PI / 2; spin.add(spoke);
    w.position.set(x * 0.98, 0.48, z); v.add(w); wheels.push(w);
  }
  Object.assign(v.userData, { body, wheels });
  return v;
}
const van = makeVan(); scene.add(van);
const pipSeat = person(PIP); pipSeat.scale.setScalar(0.62); pipSeat.position.set(-0.45, 0.55, 1.1); pipSeat.visible = false; van.userData.body.add(pipSeat);

// ------------------------------------------------------------------ other cars, police, sheep
function makeCar(col, cop) {
  const c = new THREE.Group();
  c.add(at(box(1.9, 0.9, 4, col, 0.35), 0, 0.85, 0));
  c.add(at(box(1.7, 0.75, 2.1, col, 0.3), 0, 1.6, -0.2));
  for (const s of [-1, 1]) { const w = box(0.06, 0.5, 1.7, glass, 0.03); w.position.set(s * 0.86, 1.62, -0.2); c.add(w); }
  const f = box(1.5, 0.5, 0.06, glass, 0.03); f.position.set(0, 1.6, 0.86); f.rotation.x = -0.4; c.add(f);
  for (const [x, z] of [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]]) { const t = cyl(0.38, 0.38, 0.3, '#1b1b1b', 14); t.rotation.z = Math.PI / 2; t.position.set(x, 0.38, z); c.add(t); }
  if (cop) {
    const stripe = box(1.95, 0.25, 4.05, '#1d4ed8', 0.05); stripe.position.y = 0.95; c.add(stripe);
    const red = box(0.5, 0.2, 0.3, mat('#ff2222', { emissive: '#ff0000', emissiveIntensity: 2 }), 0.05); red.position.set(-0.35, 2.05, -0.2); c.add(red);
    const blue = box(0.5, 0.2, 0.3, mat('#2255ff', { emissive: '#0033ff', emissiveIntensity: 2 }), 0.05); blue.position.set(0.35, 2.05, -0.2); c.add(blue);
    c.userData.lights = [red, blue];
  }
  scene.add(c); return c;
}
const traffic = [];
for (let i = 0; i < 6; i++) {
  const loop = i % 2 === 0;
  const lane = ROADS[1 + (i % 4)];
  traffic.push({ obj: makeCar(['#f4f4f2', '#e8e8e6', '#ffffff'][i % 3]), vertical: loop, road: lane, t: rand(-HALF, HALF), dir: i % 3 === 0 ? -1 : 1, speed: rand(9, 13), cd: 0 });
}
const cop = { obj: makeCar('#ffffff', true), on: false, x: 0, z: 0, h: 0, speed: 0 };
cop.obj.visible = false;
const sheep = [];
function makeSheep() {
  const g = new THREE.Group();
  const wool = mat('#f4f1ea'), dark = mat('#2a2522');
  const b = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), wool)); b.scale.set(1.1, 0.85, 1.4); b.position.y = 0.95; g.add(b);
  const h = ball(0.32, dark); h.position.set(0, 1.05, 1.05); g.add(h);
  for (const s of [-1, 1]) { const e = ball(0.06, '#fff'); e.position.set(s * 0.12, 1.12, 1.33); g.add(e); }
  for (const [x, z] of [[-0.35, 0.5], [0.35, 0.5], [-0.35, -0.5], [0.35, -0.5]]) { const l = cyl(0.08, 0.08, 0.6, dark, 8); l.position.set(x, 0.3, z); g.add(l); }
  scene.add(g); return g;
}
for (const [fx, fz] of [[-120, -60], [120, -120], [-120, 0]]) for (let i = 0; i < 4; i++) sheep.push({ obj: makeSheep(), x: fx + rand(-15, 15), z: fz + rand(-15, 15), h: rand(0, 6), t: rand(0, 3), home: [fx, fz], cd: 0 });

// floating arrow over the van that points at the job
const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.6, 4), mat('#ffd23f', { emissive: '#ff9f1c', emissiveIntensity: 0.6 }));
arrow.rotation.x = Math.PI / 2; const arrowHolder = new THREE.Group(); arrowHolder.add(arrow); scene.add(arrowHolder);
// glowing ring at the target
const ring = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.25, 8, 40), mat('#ffd23f', { emissive: '#ffb703', emissiveIntensity: 1.4 }));
ring.rotation.x = Math.PI / 2; scene.add(ring);
const beam = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 30, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
scene.add(beam);

// ------------------------------------------------------------------ flag, cash bags, Phil the climber
const flag = new THREE.Group();
{
  const pole = cyl(0.1, 0.1, 5, '#333'); pole.position.y = 2.5; flag.add(pole);
  const cloth = box(1.8, 1.1, 0.06, mat('#ffd23f', { emissive: '#ffb703', emissiveIntensity: 0.4 }), 0.03); cloth.position.set(0.95, 4.4, 0); flag.add(cloth);
  scene.add(flag); flag.visible = false;
}
const bagGeo = new THREE.IcosahedronGeometry(0.7, 1);
const bags = [];
function roadSpot() {
  const r = ROADS[Math.floor(Math.random() * ROADS.length)], t = rand(-150, 150), v = Math.random() < 0.5;
  return v ? [r + rand(-3, 3), t] : [t, r + rand(-3, 3)];
}
for (let i = 0; i < 8; i++) {
  const m = shadowed(new THREE.Mesh(bagGeo, mat('#d9b44a', { metalness: 0.4, roughness: 0.35 })));
  const tie = box(0.5, 0.25, 0.5, '#8a6a20', 0.1); tie.position.y = 0.7; m.add(tie);
  const [x, z] = roadSpot(); m.position.set(x, 1.1, z); scene.add(m); bags.push({ m, x, z, t: 0 });
}

// ------------------------------------------------------------------ the road to Spain (built far away; fog hides it from town)
const X0 = 3000, HWL = 2300;
const hwX = z => X0 + 70 * Math.sin(z / 260) + 28 * Math.sin(z / 90 + 1);
const hw = new THREE.Group(); scene.add(hw);
{
  const g = new THREE.PlaneGeometry(1000, HWL + 900, 40, 120); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + X0, z = p.getZ(i) + HWL / 2, d = Math.abs(x - hwX(z));
    if (d > 60) p.setY(i, Math.pow((d - 60) / 70, 2) * 6);
    c.set('#c9a35f').lerp(new THREE.Color('#8fae57'), 0.45 + 0.3 * Math.sin(x * 0.02) * Math.cos(z * 0.017)); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); ground.position.set(X0, 0, HWL / 2); ground.receiveShadow = true; hw.add(ground);
  // road ribbon
  const pos = [], idx = [], W = 7;
  for (let z = -100, k = 0; z <= HWL + 300; z += 6, k++) {
    const x = hwX(z), dx = (hwX(z + 1) - hwX(z - 1)) / 2, n = Math.hypot(1, dx), nx = 1 / n, nz = -dx / n;
    pos.push(x - nx * W, 0.04, z - nz * W, x + nx * W, 0.04, z + nz * W);
    if (k) { const a = (k - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx); rg.computeVertexNormals();
  const road = new THREE.Mesh(rg, mat('#3e4248', { roughness: 0.95 })); road.receiveShadow = true; hw.add(road);
  // red/white kerbs and centre dashes
  const kg = new THREE.BoxGeometry(1.2, 0.3, 3), dg = new THREE.PlaneGeometry(0.35, 3); dg.rotateX(-Math.PI / 2);
  const kr = [], kw = [], ds = [];
  for (let z = -100, i = 0; z <= HWL + 300; z += 3, i++) {
    const x = hwX(z), a = Math.atan2(hwX(z + 1) - hwX(z - 1), 2);
    for (const s of [-1, 1]) (i % 2 ? kr : kw).push([x + s * (W + 0.6) * Math.cos(a), z - s * (W + 0.6) * Math.sin(a), a]);
    if (i % 3 === 0) ds.push([x, z, a]);
  }
  const inst = (geo, m, list, y) => { const im = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D(); list.forEach(([x, z, a], i) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.receiveShadow = true; hw.add(im); };
  inst(kg, mat('#d62828'), kr, 0.15); inst(kg, mat('#f4f4f4'), kw, 0.15); inst(dg, mat('#f1f1e8'), ds, 0.06);
  // olive trees and pines along the way, mountains far out
  const tl = [];
  for (let z = -100; z < HWL + 200; z += 9) for (const s of [-1, 1]) if (Math.random() < 0.55) tl.push([hwX(z) + s * rand(16, 70), z + rand(-4, 4), rand(0.8, 1.5)]);
  const tg = new THREE.IcosahedronGeometry(1.8, 1); tg.translate(0, 3.2, 0);
  const trg = new THREE.CylinderGeometry(0.25, 0.35, 2.2, 8); trg.translate(0, 1.1, 0);
  const mk = (geo, m, list) => { const im = new THREE.InstancedMesh(geo, m, list.length), o = new THREE.Object3D(); list.forEach(([x, z, s], i) => { o.position.set(x, 0, z); o.scale.setScalar(s); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.castShadow = true; hw.add(im); };
  mk(trg, mat('#6b4a2f'), tl); mk(tg, mat('#6f8f3a', { flatShading: true }), tl);
  for (let z = 0; z < HWL + 400; z += 120) for (const s of [-1, 1]) {
    const h = rand(60, 140), m = new THREE.Mesh(new THREE.ConeGeometry(rand(60, 100), h, 7), mat(s > 0 ? '#9a7b67' : '#8a8f9a', { flatShading: true }));
    m.position.set(hwX(z) + s * rand(260, 380), h / 2 - 4, z); hw.add(m);
  }
}
// arrival places at the end of the road
const DEST = HWL + 60;
const dests = [];
function destGroup() { const g = new THREE.Group(); g.position.set(hwX(DEST), 0, DEST); g.visible = false; hw.add(g); dests.push(g); return g; }
{ // Albarracin: walled town on a red-rock hill, sandstone boulders, Pip on top of one
  const g = destGroup();
  const hill = shadowed(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('#c98a4b', { flatShading: true })));
  hill.scale.set(1.2, 0.55, 0.8); hill.position.set(0, -2, 70); g.add(hill);
  for (let i = 0; i < 40; i++) {
    const a = rand(-1.2, 1.2), r = rand(10, 50), x = Math.sin(a) * r, z = 70 - Math.cos(a) * r * 0.65, y = Math.max(0, Math.sqrt(Math.max(0, 1 - (x / 72) ** 2 - ((z - 70) / 48) ** 2)) * 33 - 2);
    const hs = box(rand(4, 6), rand(4, 7), rand(4, 6), ['#f0d9b5', '#e8c69a', '#dcb38a'][i % 3], 0.2); hs.position.set(x, y + 2, z); g.add(hs);
    const rf = shadowed(new THREE.Mesh(new THREE.ConeGeometry(3.8, 2, 4), mat('#b5502e', { flatShading: true }))); rf.position.set(x, y + 5.5, z); rf.rotation.y = Math.PI / 4; g.add(rf);
  }
  // the wall zig-zagging up the ridge with towers
  const wall = [[-60, 40], [-35, 55], [-10, 45], [15, 62], [40, 48], [62, 58]];
  for (let i = 0; i < wall.length; i++) {
    const [x, z] = wall[i], y = 18 + i * 5;
    const t = box(5, 9, 5, '#e2c08f', 0.2); t.position.set(x, y, z + 40); g.add(t);
    if (i) { const [px, pz] = wall[i - 1], L = Math.hypot(x - px, z - pz); const w = box(1.6, 3, L, '#e2c08f', 0.1); w.position.set((x + px) / 2, y - 3, (z + pz) / 2 + 40); w.rotation.y = Math.atan2(x - px, z - pz); g.add(w); }
  }
  for (const [x, z, s] of [[-18, 6, 6], [14, 10, 8], [30, -2, 5], [-34, -4, 7]]) {
    const r = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(s, 1), mat('#b4553c', { flatShading: true }))); r.scale.y = 0.6; r.position.set(x, s * 0.4, z); g.add(r);
  }
  const p = person(PIP); p.position.set(14, 8 * 0.6 + 0.2, 10); g.add(p);
  g.userData = { title: 'WELCOME TO ALBARRACÍN', line: 'Pip’s already on top of a boulder. Time to climb.', cam: [0, 10, -30] };
}
{ // the sea: a beach, the yellow van on the sand, umbrella, a headland
  const g = destGroup();
  const sand = new THREE.Mesh(new THREE.PlaneGeometry(220, 60), mat('#e8cf98', { roughness: 1 })); sand.rotation.x = -Math.PI / 2; sand.position.set(0, 0.06, 25); sand.receiveShadow = true; g.add(sand);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 400, 60, 40), new THREE.MeshStandardMaterial({ color: '#1e6fb5', roughness: 0.15, metalness: 0.2 }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, 0.0, 255); g.add(sea); g.userData.sea = sea;
  const head = shadowed(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#c8a26d', { flatShading: true }))); head.scale.set(1.4, 0.6, 1); head.position.set(-110, -2, 90); g.add(head);
  const pole = cyl(0.12, 0.12, 4, '#6b4a2f'); pole.position.set(-8, 2, 30); g.add(pole);
  const umb = shadowed(new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.4, 12), mat('#e63946'))); umb.position.set(-8, 4.3, 30); g.add(umb);
  const towel = box(2, 0.05, 3.5, '#2a9d8f', 0.02); towel.position.set(-5, 0.1, 31); g.add(towel);
  const sunB = new THREE.Mesh(new THREE.SphereGeometry(18, 24, 12), new THREE.MeshBasicMaterial({ color: '#fff2a8', fog: false })); sunB.position.set(80, 70, 420); g.add(sunB);
  const p = person(PIP); p.position.set(-4, 0, 34); p.rotation.y = Math.PI; g.add(p);
  g.userData = { ...g.userData, title: 'THE SEA', line: 'Beach day. Mask and snorkel on, no wetsuit.', cam: [18, 6, 8] };
}
{ // Montserrat: mad rounded rock fingers and the monastery
  const g = destGroup();
  for (let i = 0; i < 28; i++) {
    const x = -80 + i * 6 + rand(-2, 2), h = rand(25, 70) * (1 - Math.abs(x) / 130), r = rand(3, 5.5);
    const f = shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(r, h, 6, 12), mat(['#d9a593', '#c99282', '#e2b3a0'][i % 3])));
    f.position.set(x, h / 2 + 4, 90 + rand(-8, 8)); g.add(f);
  }
  const base = shadowed(new THREE.Mesh(new THREE.SphereGeometry(70, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#4f7a3a', { flatShading: true }))); base.scale.set(1.5, 0.25, 0.6); base.position.set(0, -2, 80); g.add(base);
  const mon = box(34, 12, 8, '#f2f0ea', 0.3); mon.position.set(6, 12, 62); g.add(mon);
  for (let i = 0; i < 9; i++) { const a = box(2, 3.5, 0.3, '#3a3a3a', 0.1); a.position.set(-8 + i * 3.6, 10, 57.9); g.add(a); }
  const tw = box(5, 20, 5, '#f2f0ea', 0.3); tw.position.set(26, 16, 62); g.add(tw);
  g.userData = { title: 'MONTSERRAT', line: 'Mad rock fingers, and he loved it here. Go climb.', cam: [0, 12, -20] };
}

// ------------------------------------------------------------------ the mountain: a real snowy slope north of town, with a chairlift
const MX = 30, MZ0 = 198, MZ1 = 440, MTOP = 90;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function snowH(x, z) {
  const t = clamp((z - MZ0) / (MZ1 - MZ0), 0, 1);
  const side = 1 - smooth(50, 72, Math.abs(x - MX));
  return (MTOP * Math.pow(t, 1.25) + 1.4 * Math.sin(x * 0.17) * Math.cos(z * 0.11) * t) * side;
}
// ---- Slime Hill bike park terrain (functions used by groundY, so declared up front)
const DH = { X: -120, Z0: 200, Z1: 420, W: 52, H: 52, hw: 2.8, pts: [], feats: [], len: 1 };
function hillH(x, z) {
  const t = clamp((z - DH.Z0) / (DH.Z1 - DH.Z0), 0, 1), side = 1 - smooth(DH.W - 10, DH.W, Math.abs(x - DH.X));
  return (DH.H * Math.pow(t, 1.15) + 1.6 * Math.sin(x * 0.13 + 1) * Math.cos(z * 0.09) * t) * side;
}
function onBikeHill(x, z) { return z > DH.Z0 - 2 && Math.abs(x - DH.X) < DH.W; }
function dhNear(x, z) {
  // nearest point on the trail: coarse scan then refine
  if (!DH.pts.length) return null;
  let bi = 0, bd = 1e9; for (let i = 0; i < DH.pts.length; i += 6) { const p = DH.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  for (let i = Math.max(0, bi - 6); i <= Math.min(DH.pts.length - 1, bi + 6); i++) { const p = DH.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  return { i: bi, p: DH.pts[bi], d: Math.sqrt(bd) };
}
function dhAt(u) {
  const P = DH.pts; let i = 1; while (i < P.length - 1 && P[i].u < u) i++;
  const a = P[i - 1], b = P[i], f = clamp((u - a.u) / ((b.u - a.u) || 1), 0, 1), dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  return { x: a.x + dx * f, z: a.z + dz * f, dx: dx / l, dz: dz / l, nx: -dz / l, nz: dx / l };
}
function featH(u) {
  let y = 0;
  for (const f of DH.feats) {
    const r = u - f.u;
    if (f.t === 'table') { if (r > -5 && r < 0) y += 1.9 * (1 - (r / -5) ** 1.6); else if (r >= 0 && r < 3.5) y += 1.9; else if (r >= 3.5 && r < 9) y += 1.9 * (1 - smooth(3.5, 9, r)); }
    else if (f.t === 'drop') { if (r > -7 && r < 0) y += 1.4 * smooth(-7, -4, r); else if (r >= 0 && r < 0.6) y += 1.4 * (1 - r / 0.6); }
    else if (f.t === 'rocks') { if (r > -6 && r < 8) y += 0.18 * Math.abs(Math.sin(r * 2.2)); }
  }
  return y;
}
function bikeGround(x, z) {
  const h = hillH(x, z), n = dhNear(x, z);
  if (!n || n.d > DH.hw + 2) return h;
  const p = n.p, dx = x - p.x, dz = z - p.z, outside = -(dx * p.ax + dz * p.az);
  let y = p.y + featH(p.u);
  if (outside > 0) y += 2.2 * p.k * smooth(0.2, DH.hw + 0.5, outside);   // berms on the outside of bends
  return n.d <= DH.hw ? y : lerp(y, h, smooth(DH.hw, DH.hw + 2, n.d));
}
// ---- snake run height (declared early: groundY uses it)
const SN = { x0: -146, x1: 146, hw: 2.6, bank: 1.7 };
const snZ = x => -180 + 7 * Math.sin(x * 0.045) + 3 * Math.sin(x * 0.11 + 1);
const snU = []; { let u = 0, px = SN.x0; for (let x = SN.x0; x <= SN.x1 + 0.01; x += 0.5) { u += Math.hypot(x - px, snZ(x) - snZ(px)); px = x; snU.push(u); } }
const snUat = x => { const f = clamp((x - SN.x0) / 0.5, 0, snU.length - 1.001), i = Math.floor(f); return lerp(snU[i], snU[i + 1], f - i); };   // smooth, so the surface has no little steps
function snRoll(u) {
  // starts up on a drop-in and drops 5 m over the whole run, with long smooth swells on top, a big spine and a fade out at the end
  const L = snU[snU.length - 1] || 300, fade = smooth(0, 10, u) * smooth(L, L - 25, u);
  let y = 5 * (1 - u / L);
  y += fade * 0.85 * Math.sin(u / 16 * Math.PI * 2);
  if (u > 150 && u < 180) y += 1.6 * Math.sin((u - 150) / 30 * Math.PI);
  return Math.max(0, y);
}
function snakeIn(x, z) { return x > SN.x0 - 2 && x < SN.x1 + 2 && Math.abs(z - snZ(x)) < 7; }
function snakeH(x, z) {
  const xs = clamp(x, SN.x0, SN.x1), dz = (snZ(xs + 0.5) - snZ(xs - 0.5)), lat = Math.abs(z - snZ(xs)) / Math.hypot(1, dz);
  const ends = smooth(SN.x1 + 1, SN.x1 - 4, x), base = snRoll(snUat(xs));
  if (lat <= SN.hw) return base;
  if (lat <= SN.hw + 2) return base + (SN.bank + 0.2) * smooth(SN.hw, SN.hw + 2, lat) * ends;   // banked sides
  if (lat <= SN.hw + 2.5) return (base + SN.bank + 0.2) * ends;                                   // the lip
  return Math.max(0, (base + SN.bank + 0.2) * (1 - (lat - SN.hw - 2.5) / 0.6)) * ends;            // outside wall
}
function onMountain(x, z) { return z > MZ0 - 2 && Math.abs(x - MX) < 72; }
function groundY(x, z) { if (onMountain(x, z)) return Math.max(0, snowH(x, z)); if (onBikeHill(x, z)) return Math.max(0, bikeGround(x, z)); if (snakeIn(x, z)) return snakeH(x, z); const k = skateH(x, z); return k ?? 0; }
{
  const g = new THREE.PlaneGeometry(160, MZ1 - MZ0 + 30, 64, 110); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + MX, z = p.getZ(i) + (MZ0 + MZ1) / 2 + 15, y = snowH(x, z);
    p.setY(i, y + 0.05);
    c.set('#f6f9fc').lerp(new THREE.Color('#c9d8e8'), clamp(0.5 + 0.5 * Math.sin(x * 0.3 + z * 0.2), 0, 1) * 0.35); col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  m.position.set(MX, 0, (MZ0 + MZ1) / 2 + 15); m.receiveShadow = true; world.add(m);
  // car park at the bottom
  const cp = new THREE.Mesh(new THREE.PlaneGeometry(46, 16), mat('#55595f', { roughness: 0.95 })); cp.rotation.x = -Math.PI / 2; cp.position.set(MX + 4, 0.04, 186); cp.receiveShadow = true; world.add(cp);
  // snowy pines down both sides of the run
  for (let z = MZ0 + 10; z < MZ1; z += 9) for (const s of [-1, 1]) {
    const x = MX + s * rand(30, 48), y = snowH(x, z);
    const t = new THREE.Group();
    const tr = cyl(0.25, 0.35, 2, '#6b4a2f', 8); tr.position.y = 1; t.add(tr);
    const cone = shadowed(new THREE.Mesh(new THREE.ConeGeometry(1.7, 4.4, 8), mat('#2f5f3a', { flatShading: true }))); cone.position.y = 4; t.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.7, 8), mat('#ffffff', { flatShading: true })); cap.position.y = 5.6; t.add(cap);
    t.position.set(x, y, z); world.add(t);
    circles.push({ x, z, r: 0.9, kind: 'snowtree' });
  }
  // chairlift: base hut, pylons up the hill, top hut
  const hut = (x, z) => { const h = new THREE.Group(); h.add(at(box(7, 4, 6, '#8a5a3c', 0.2), 0, 2, 0)); const r = shadowed(new THREE.Mesh(roofGeo(7, 6, 2.5), mat('#3d4c5c'))); r.position.y = 4; h.add(r); h.position.set(x, groundY(x, z), z); world.add(h); return h; };
  hut(MX + 32, 199); hut(MX + 32, MZ1 - 2);
  const s = sign('CHAIRLIFT', '#1d4ed8', '#fff', 5); s.position.set(MX + 32, 5.2, 202.1); world.add(s);
  for (let z = MZ0 + 20; z < MZ1 - 10; z += 30) {
    const x = MX + 32, y = snowH(x, z) * 0.0 + groundY(x, z);
    const py = cyl(0.3, 0.4, 12, '#9aa3ab', 8); py.position.set(x, y + 6, z); world.add(py);
    const arm = box(4, 0.3, 0.3, '#9aa3ab', 0.05); arm.position.set(x, y + 12, z); world.add(arm);
    const chair = box(1.6, 0.2, 0.8, '#e63946', 0.05); chair.position.set(x - 1.6, y + 9.5, z + 8); world.add(chair);
  }
  // slalom gates on the real slope, from the top down
  places.gates = [];
  for (let i = 0; i < 8; i++) {
    const z = MZ1 - 30 - i * 22, x = MX + (i % 2 ? 9 : -9);
    places.gates.push([x, z]);
    for (const sd of [-1, 1]) {
      const px = x + sd * 4.5, py = snowH(px, z);
      const pole = cyl(0.12, 0.12, 2.6, i % 2 ? '#1d4ed8' : '#d62828'); pole.position.set(px, py + 1.3, z); world.add(pole);
      const fl = box(0.9, 0.6, 0.04, i % 2 ? '#1d4ed8' : '#d62828', 0.02); fl.position.set(px - sd * 0.45, py + 2.3, z); world.add(fl);
    }
  }
  // rails and boxes to grind for extra points, between the gates
  places.rails = [];
  for (const [i, rx, kind] of [[0, MX, 'rail'], [2, MX + 2, 'box'], [4, MX - 2, 'rail'], [6, MX, 'box']]) {
    const z0 = MZ1 - 30 - i * 22 - 4, z1 = z0 - 14, y0 = snowH(rx, z0), y1 = snowH(rx, z1), len = Math.hypot(z0 - z1, y0 - y1);
    const hgt = kind === 'rail' ? 0.7 : 0.5, pitch = Math.atan2(y0 - y1, z0 - z1);
    const g = new THREE.Group(); g.position.set(rx, (y0 + y1) / 2, (z0 + z1) / 2); g.rotation.x = pitch; world.add(g);
    if (kind === 'rail') { const r = cyl(0.07, 0.07, len, mat('#e9c46a', { metalness: 0.7, roughness: 0.25 }), 10); r.rotation.x = Math.PI / 2; r.position.y = hgt; g.add(r);
      for (const t of [-0.45, 0, 0.45]) { const l = cyl(0.05, 0.05, hgt, '#666', 8); l.position.set(0, hgt / 2, t * len); g.add(l); } }
    else { const b = box(1.4, hgt, len, mat('#ff5fa2'), 0.08); b.position.y = hgt / 2; g.add(b); const t = box(1.42, 0.04, len, mat('#dfe7ee', { metalness: 0.5 }), 0.02); t.position.y = hgt; g.add(t); }
    places.rails.push({ x: rx, z0, z1, h: hgt, w: kind === 'rail' ? 0.9 : 1.1, kind });
  }
  const fin = sign('FINISH', '#2b7a3d', '#fff', 10); fin.position.set(MX, snowH(MX, 236) + 6, 236); fin.rotation.y = Math.PI; world.add(fin);
  for (const sd of [-1, 1]) { const p = cyl(0.25, 0.25, 7, '#2b7a3d'); p.position.set(MX + sd * 5.2, 3.5 + snowH(MX, 236), 236); world.add(p); }
  places.liftBase = { x: MX + 32, z: 204.5, label: 'the chairlift' };
  places.top = { x: MX, z: MZ1 - 12 };
  // ---------------- SLIME HILL bike park: a proper downhill trail on its own hill, west of the ski mountain
  {
    // the trail: snakes down the hill, with berms on the bends and features along it
    const N = 420; DH.pts = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N, z = DH.Z1 - 14 - s * (DH.Z1 - DH.Z0 - 26), x = DH.X + 19 * Math.sin(s * Math.PI * 4) + 4 * Math.sin(s * Math.PI * 9 + 1);
      DH.pts.push({ x, z, s, u: 0, y: hillH(x, z), ax: 0, az: 0, k: 0 });
    }
    for (let i = 1; i <= N; i++) DH.pts[i].u = DH.pts[i - 1].u + Math.hypot(DH.pts[i].x - DH.pts[i - 1].x, DH.pts[i].z - DH.pts[i - 1].z);
    DH.len = DH.pts[N].u;
    // smooth the trail's base height so it flows, and work out which way each bend turns
    for (let pass = 0; pass < 6; pass++) for (let i = 1; i < N; i++) DH.pts[i].y = (DH.pts[i - 1].y + DH.pts[i].y * 2 + DH.pts[i + 1].y) / 4;
    for (let i = 2; i < N - 1; i++) { const a = DH.pts[i - 2], b = DH.pts[i], c = DH.pts[i + 2]; const ax = a.x - 2 * b.x + c.x, az = a.z - 2 * b.z + c.z, l = Math.hypot(ax, az) || 1; b.ax = ax / l; b.az = az / l; b.k = l; }
    const kMax = Math.max(...DH.pts.map(p => p.k));
    DH.pts.forEach(p => p.k /= kMax);
    // features along the trail (u in metres): tabletop jumps, drops, a rock garden
    const L = DH.len;
    DH.feats = [
      ...[0.1, 0.27, 0.44, 0.62, 0.79, 0.92].map(f => ({ t: 'table', u: L * f })),
      ...[0.19, 0.53, 0.71].map(f => ({ t: 'drop', u: L * f })),
      { t: 'rocks', u: L * 0.35, n: 18 }
    ];
    DH.cps = [0.06, 0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.9, 0.995].map(f => { const p = dhAt(L * f); return [p.x, p.z]; });
    places.dhCps = DH.cps;
    places.bikePark = { x: DH.X + 6, z: 188, r: 6, label: 'the Slime Hill car park' };
    places.uplift = { x: DH.X + 16, z: 190, label: 'the uplift truck' };

    // hill mesh: grass with dirt patches, darker up high
    const g = new THREE.PlaneGeometry(DH.W * 2 + 20, DH.Z1 - DH.Z0 + 30, 70, 110); g.rotateX(-Math.PI / 2);
    const pp = g.attributes.position, col = [], c = new THREE.Color(), cz = (DH.Z0 + DH.Z1) / 2 + 12;
    for (let i = 0; i < pp.count; i++) {
      const x = pp.getX(i) + DH.X, z = pp.getZ(i) + cz, y = bikeGround(x, z), onT = dhNear(x, z);
      pp.setY(i, y + 0.03);
      if (onT && onT.d < DH.hw + 0.4) c.set('#8a5a34').lerp(new THREE.Color('#6e4526'), (Math.sin(x * 2.1) * Math.cos(z * 1.7) + 1) / 2 * 0.6);
      else c.set('#5c9b3e').lerp(new THREE.Color('#3f6f2e'), clamp(y / DH.H, 0, 1) * 0.7 + Math.max(0, Math.sin(x * 0.4 + z * 0.3)) * 0.15);
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const hm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); hm.position.set(DH.X, 0, cz); hm.receiveShadow = true; world.add(hm);
    // a finer dirt ribbon on top of the trail so berms and lips look crisp
    const segs = N, across = 6, pos = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const p = DH.pts[i], q = DH.pts[Math.min(N, i + 1)], r0 = DH.pts[Math.max(0, i - 1)], dx = q.x - r0.x, dz = q.z - r0.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
      for (let j = 0; j <= across; j++) { const o = (j / across * 2 - 1) * (DH.hw + 0.6), x = p.x + nx * o, z = p.z + nz * o; pos.push(x, bikeGround(x, z) + 0.06, z); }
    }
    for (let i = 0; i < segs; i++) for (let j = 0; j < across; j++) { const a = i * (across + 1) + j, b = a + across + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setIndex(idx); rg.computeVertexNormals();
    const rib = new THREE.Mesh(rg, mat('#7b4f2c', { roughness: 1, side: THREE.DoubleSide })); rib.receiveShadow = true; world.add(rib);
    // rocks in the rock garden, tape-style marker posts, trees all over the hill
    const rk = DH.feats.find(f => f.t === 'rocks');
    for (let i = 0; i < rk.n; i++) { const p = dhAt(rk.u - 6 + i * 0.75), s = rand(-1, 1) * DH.hw * 0.8; const r = rock(p.x + s * p.nx, p.z + s * p.nz, rand(0.25, 0.45), '#8d8a84'); circles.pop(); r.position.y = bikeGround(r.position.x, r.position.z) - 0.1; }   // ride-over rocks: no collider
    for (let u = 6; u < DH.len; u += 9) for (const sd of [-1, 1]) { const p = dhAt(u), x = p.x + p.nx * sd * (DH.hw + 1.2), z = p.z + p.nz * sd * (DH.hw + 1.2); const m = cyl(0.06, 0.06, 1, sd > 0 ? '#ff5fa2' : '#ffd23f', 6); m.position.set(x, bikeGround(x, z) + 0.5, z); world.add(m); }
    const tl = [];
    for (let i = 0; i < 520 && tl.length < 260; i++) { const x = DH.X + rand(-DH.W + 4, DH.W - 4), z = rand(DH.Z0 + 6, DH.Z1 - 4); const n = dhNear(x, z); if (n && n.d < DH.hw + 3.5) continue; tl.push([x, z, rand(0.9, 1.5)]); circles.push({ x, z, r: 0.8, kind: 'tree' }); }
    const trunkG = new THREE.CylinderGeometry(0.25, 0.35, 2.2, 8); trunkG.translate(0, 1.1, 0);
    const pineG = new THREE.ConeGeometry(1.6, 4.4, 8); pineG.translate(0, 4.1, 0);
    for (const [geo, m] of [[trunkG, mat('#6b4a2f')], [pineG, mat('#2b5e34', { flatShading: true })]]) {
      const im = new THREE.InstancedMesh(geo, m, tl.length), o = new THREE.Object3D();
      tl.forEach(([x, z, s], i) => { o.position.set(x, bikeGround(x, z), z); o.scale.setScalar(s); o.rotation.y = rand(0, 6); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
      im.castShadow = true; world.add(im);
    }
    // start hut + gate at the top, finish arch at the bottom, car park, uplift truck
    const st = DH.pts[0], sy = bikeGround(st.x, st.z);
    const sh = new THREE.Group(); sh.add(at(box(6, 3, 4, '#6b4a2f', 0.2), 0, 1.5, 0)); const sr = shadowed(new THREE.Mesh(roofGeo(6, 4, 1.8), mat('#2f3e4c'))); sr.position.y = 3; sh.add(sr); sh.position.set(st.x + 7, sy, st.z + 4); world.add(sh);
    const gsg = sign('SLIME HILL DH', '#2b7a3d', '#fff', 6); gsg.position.set(st.x, sy + 4, st.z + 1); world.add(gsg);
    for (const sd of [-1, 1]) { const p = cyl(0.15, 0.15, 4, '#444'); p.position.set(st.x + sd * 3.2, sy + 2, st.z + 1); world.add(p); }
    const fin = dhAt(DH.len), fy = bikeGround(fin.x, fin.z);
    const fs = sign('FINISH', '#e63946', '#fff', 7); fs.position.set(fin.x, fy + 5, fin.z); fs.rotation.y = Math.atan2(fin.dx, fin.dz) + Math.PI; world.add(fs);
    for (const sd of [-1, 1]) { const p = cyl(0.2, 0.2, 5, '#e63946'); p.position.set(fin.x + fin.nx * sd * 3.6, fy + 2.5, fin.z + fin.nz * sd * 3.6); world.add(p); }
    const cpk = new THREE.Mesh(new THREE.PlaneGeometry(34, 14), mat('#55595f', { roughness: 0.95 })); cpk.rotation.x = -Math.PI / 2; cpk.position.set(DH.X + 4, 0.04, 187); cpk.receiveShadow = true; world.add(cpk);
    const truck = makeCar('#2b7a3d'); truck.position.set(places.uplift.x + 2.5, 0, places.uplift.z); truck.rotation.y = Math.PI; scene.add(truck);
    const us = sign('UPLIFT', '#2b7a3d', '#fff', 4); us.position.set(places.uplift.x - 1, 3.2, places.uplift.z - 2.5); world.add(us);
    const ps = sign('SLIME HILL BIKE PARK', '#6b4a2f', '#fff', 8); ps.position.set(DH.X + 4, 4, 180.5); ps.rotation.y = Math.PI; world.add(ps);
    for (const sd of [-1, 1]) { const p = cyl(0.15, 0.15, 4, '#444'); p.position.set(DH.X + 4 + sd * 4, 2, 180.6); world.add(p); }
  }
}

// ------------------------------------------------------------------ people who give you jobs
const exTex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d');
  c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.fill(); c.lineWidth = 8; c.strokeStyle = '#7a2e0e'; c.stroke();
  c.fillStyle = '#7a2e0e'; c.font = 'bold 92px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('!', 64, 70);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const NPCS = {};
function npc(id, name, look, x, z, face) {
  const p = id === 'pip' ? pip : person(look);
  p.position.set(x, groundY(x, z), z); p.rotation.y = face ?? 0; if (id !== 'pip') scene.add(p);
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: exTex, depthTest: true }));
  mark.scale.set(1.3, 1.3, 1); mark.position.set(x, groundY(x, z) + 3.2, z); scene.add(mark);
  NPCS[id] = { id, name, mesh: p, x, z, mark, home: [x, z] };
  circles.push({ x, z, r: 0.5, kind: 'npc' });
  return NPCS[id];
}

// ------------------------------------------------------------------ Phil on foot, his bike, blades and board
const philFoot = person(PHIL); philFoot.visible = false; scene.add(philFoot);
const footBike = new THREE.Group();
{
  for (const z of [-0.6, 0.6]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.06, 8, 20), mat('#151515')); w.position.set(0, 0.36, z); w.rotation.y = Math.PI / 2; footBike.add(w); }
  const fr = box(0.08, 0.08, 1.1, '#e63946', 0.03); fr.position.y = 0.7; footBike.add(fr);
  const bars = box(0.7, 0.06, 0.06, '#222', 0.02); bars.position.set(0, 1.1, 0.55); footBike.add(bars);
  footBike.visible = false; scene.add(footBike);
}
const board = box(0.5, 0.08, 1.7, '#e76f51', 0.04); board.visible = false; scene.add(board);
const blades = [];
for (const s of [-1, 1]) {
  const b = new THREE.Group();
  b.add(at(box(0.32, 0.36, 0.56, '#1d4ed8', 0.1), 0, 0.3, 0));
  b.add(at(box(0.08, 0.06, 0.62, '#222', 0.02), 0, 0.1, 0));
  for (const wz of [-0.22, -0.07, 0.08, 0.23]) { const w = cyl(0.07, 0.07, 0.07, '#ffd23f', 10); w.rotation.z = Math.PI / 2; w.position.set(0, 0.05, wz); b.add(w); }
  b.visible = false; scene.add(b); blades.push(b);
}

// ------------------------------------------------------------------ missions (talk to someone with a ! to start one)
const MISSIONS = {
  pip: { name: 'CRAG DAY', giver: 'pip', lines: ['Pip: Oi, Sea Slime! Crag day.', 'Pip: Get in the van and drive me there — and try not to hit everything.'],
    steps: [
      { t: 'van', text: 'Get back in the van', start() { NPCS.pip.mesh.visible = false; } , enter() { pipSeat.visible = true; } },
      { t: 'drive', to: 'crag', text: 'Drive Pip to the crag — bumps and she says OI', time: 70, cargo: 'PIP SAYS OI', done() { pipSeat.visible = false; placePip('crag'); } },
      { t: 'climb', text: 'Get out and climb the big rock (E at the rock)', time: 90 }],
    end: ['SENT IT', 'Pip flashed it first.'] },
  chips: { name: 'FISH AND CHIPS RUN', giver: 'mo', lines: ['Mo: The campers want fish and chips.', 'Mo: Get them there hot — every bump spills some!'],
    steps: [
      { t: 'van', text: 'Get in the van with the chips' },
      { t: 'drive', to: 'camp', text: 'Chips to the campsite before they go cold', time: 50, cargo: 'CHIPS SPILLED' },
      { t: 'walk', to: 'campfire', text: 'Walk the chips over to the campers', time: 25 }],
    end: ['CHIPS DELIVERED', 'Pip nicked them anyway.'] },
  garage: { name: 'VAN REPAIRS AGAIN', giver: 'gaz', lines: ['Gaz: Your van’s making that noise again.', 'Gaz: Drive it into the bay. Don’t touch the sides.'],
    steps: [
      { t: 'van', text: 'Get in the van' },
      { t: 'drive', to: 'garage', text: 'Park in the garage bay without touching the sides', time: 50, garage: true }],
    end: ['VAN FIXED', 'Until the next lamppost.'] },
  bike: { name: 'RIDE THE BIKE TRAIL', giver: 'sue', lines: ['Sue: Slime Hill’s running!', 'Sue: Drive up to the bike park, take the uplift and send the downhill. Jumps, drops, berms — the lot.'],
    steps: [
      { t: 'drive', to: 'bikePark', text: 'Drive to the Slime Hill bike park (north-west, past the ski mountain)', time: 70 },
      { t: 'walk', to: 'uplift', text: 'Get out and hop in the uplift truck (E)', use: true, time: 40 },
      { t: 'cps', list: 'dhCps', ride: 'bike', text: 'Send it down Slime Hill — through every marker flag. Hit the jumps!', time: 85 }],
    end: ['SENT THE DOWNHILL', 'Fell off at the bottom.'] },
  skate: { name: 'BLADES AT THE SKATE PARK', giver: 'kai', lines: ['Kai: Blades on, old man!', 'Kai: Three laps of the bowl. Go!'],
    steps: [{ t: 'cps', list: 'skateCps', ride: 'blades', text: 'Drop in down the ramp and carve 3 laps round inside the bowl — follow the flags. Space / J to jump', time: 75, start() { say('BLADES ON', 2); } }],
    end: ['BLADES ON', 'Still can’t stop.'] },
  snow: { name: 'SNOWBOARD THE SLOPE', giver: 'hanna', lines: ['Hanna: Fresh powder up top!', 'Hanna: Take the chairlift and board down through every gate.'],
    steps: [
      { t: 'walk', to: 'liftBase', text: 'Walk to the chairlift and press E', use: true, time: 40 },
      { t: 'board', text: 'Board through at least 5 of the 8 gates. Ride the rails and pink boxes for trick points', time: 90 }],
    end: ['SHREDDED THE SLOPE', 'Face first into the powder.'] }
};
// ------------------------------------------------------------------ game state
function placePip(where) { const p = places[where]; pip.visible = true; pip.position.set(p.x + 3.5, 0, p.z); pip.rotation.y = -Math.PI / 2; }
places.campfire = { x: -108, z: 136, label: 'the campers' };
places.rock = { x: places.crag.x + 2, z: places.crag.z - 15 };
npc('pip', 'Pip', PIP, places.busstop.x + 3.5, places.busstop.z, -Math.PI / 2);
npc('mo', 'Mo', { hair: '#222', beard: '#222', top: '#f4f4f4', legs: '#2b2b2b', skin: '#c68e65' }, places.chippy.x - 3, places.chippy.z + 0.5, Math.PI);
npc('gaz', 'Gaz', { hair: '#5a3a22', top: '#1d4ed8', sleeves: true, legs: '#1d4ed8', skin: '#efc3a4' }, places.garage.x + 9, places.garage.z + 7, Math.PI);
npc('sue', 'Sue', { hair: '#b5652e', longHair: true, top: '#2b7a3d', sleeves: true, legs: '#4a3b2a' }, places.trail.x + 4, places.trail.z, -Math.PI / 2);
npc('kai', 'Kai', { hair: '#111', top: '#ff9f1c', legs: '#2a3f6b', helmet: '#222', skin: '#b07a55' }, places.skate.x + 6, places.skate.z, -Math.PI / 2);
npc('hanna', 'Hanna', { hair: '#c9822e', longHair: true, top: '#e63946', sleeves: true, legs: '#222', helmet: '#f4f4f4' }, MX + 24, 192, Math.PI);
const GIVER = { pip: 'pip', mo: 'chips', gaz: 'garage', sue: 'bike', kai: 'skate', hanna: 'snow' };
for (const [x, z, c] of [[-111, 138, '#f4a261'], [-105, 139, '#264653']]) { const p = person({ hair: '#6b4a2f', top: c, legs: '#333' }); p.position.set(x, 0, z); p.rotation.y = Math.PI; scene.add(p); }

const G = { mode: 'town', cash: 0, best: 0, heat: 0, heatT: 0, vans: 3, mission: null, step: 0, cp: 0, time: 0, msgT: 0, paused: true, bumpCd: 0, done: 0, level: 0, leg: 0, talk: null };
const P = { mode: 'van', x: 0, z: 0, y: 0, h: 0, v: 0, vy: 0, phase: 0 };
const timers = [];
function later(t, fn) { timers.push({ t, fn }); }
function say(t, s = 1.6) { const m = $('msg'); m.textContent = t; m.style.opacity = 1; G.msgT = s; }
const WHERE = { pip: 'the bus stop', mo: 'the chippy', gaz: 'the garage', sue: 'the woods', kai: 'the skate park', hanna: 'the mountain car park' };
const doneM = new Set();
function available(n) { return !G.mission && !doneM.has(GIVER[n.id]); }
function showGivers() {
  if (!G.mission && Object.values(GIVER).every(k => doneM.has(k))) { doneM.clear(); say('NEW ROUND OF JOBS', 2); }
  for (const n of Object.values(NPCS)) n.mark.visible = available(n);
  if (!G.mission) { pip.visible = true; NPCS.pip.mesh.position.set(NPCS.pip.x, 0, NPCS.pip.z); }
}
function nextGiver() { let best = null, bd = 1e9; const px = P.mode === 'van' ? car.x : P.x, pz = P.mode === 'van' ? car.z : P.z; for (const n of Object.values(NPCS)) { if (!available(n)) continue; const d = Math.hypot(n.x - px, n.z - pz); if (d < bd) { bd = d; best = n; } } return best; }
function newJob() { G.mission = null; showGivers(); }
// after a job on foot, Pip brings the van over so you're never stuck walking across the map
function bringVan() {
  if (P.mode === 'van' || G.mode === 'road' || Math.hypot(car.x - P.x, car.z - P.z) < 25) return;
  let x = P.x + Math.cos(P.h) * 4, z = P.z - Math.sin(P.h) * 4;
  if (z > 190) { x = MX + 20; z = 190; } else if (skateH(x, z) !== null) { x = SK.x + 10; z = SK.z + SK.half + SK.rampLen + 4; }
  Object.assign(car, { x, z, vx: 0, vz: 0, h: P.h }); collide(car, 1.6); say('PIP BROUGHT THE VAN', 2);
}
function hud() {
  $('cash').textContent = '£' + G.cash;
  $('heat').textContent = G.mode === 'road' ? '' : '★'.repeat(G.heat) + '☆'.repeat(5 - G.heat);
  $('vans').textContent = '🚐'.repeat(Math.max(0, G.vans));
  if (G.mode === 'road') { $('obj').textContent = 'DRIVE TO ' + ['ALBARRACÍN', 'THE SEA', 'MONTSERRAT'][G.leg]; $('sub').textContent = `${Math.max(0, Math.ceil((HWL - car.z) / HWL * 90))} km to go  ·  ${Math.ceil(G.time)}s`; return; }
  if (G.mission) { const st = G.mission.steps[G.step]; $('obj').textContent = G.mission.name; $('sub').textContent = st.text + (st.time ? '  ·  ' + Math.ceil(G.time) + 's' : ''); }
  else { const n = nextGiver(); $('obj').textContent = 'NEXT JOB'; $('sub').textContent = n ? `Talk to ${n.name} at ${WHERE[n.id]} (follow the arrow)` : 'Find someone with a !'; }
}
function prompt(t) { const e = $('hint'); if (e.textContent !== t) e.textContent = t; e.style.opacity = t ? 1 : 0; }
function showScene(title, line, cb, btn = 'Carry on') {
  G.paused = true; $('sceneT').textContent = title; $('sceneL').textContent = line; $('sceneB').textContent = btn; $('scene').style.display = 'grid'; $('sceneB2').style.display = 'none';
  $('sceneB').onclick = () => { $('scene').style.display = 'none'; G.paused = false; cb?.(); };
  setTimeout(() => $('sceneB').focus(), 50);
}
function showChoice(title, line, opts) {
  G.paused = true; $('sceneT').textContent = title; $('sceneL').textContent = line; $('scene').style.display = 'grid';
  const [a, b] = opts; $('sceneB').textContent = a[0]; $('sceneB2').textContent = b[0]; $('sceneB2').style.display = 'inline-block';
  const done = cb => () => { $('scene').style.display = 'none'; $('sceneB2').style.display = 'none'; G.paused = false; cb(); };
  $('sceneB').onclick = done(a[1]); $('sceneB2').onclick = done(b[1]);
}
function startMission(key) {
  G.mission = MISSIONS[key]; G.step = 0; showGivers(); startStep(); sfx('ok');
}
function startStep() {
  const st = G.mission.steps[G.step];
  G.time = st.time ? Math.max(25, st.time - G.level * 3) : 0; G.cp = 0;
  st.start?.(); if (st.ride) setRide(st.ride);
  if (st.t === 'board') { G.cp = 0; G.gHit = 0; G.trick = 0; G.grind = 0; }
  G.stuntN = 0;
}
function stepDone(msg) {
  const st = G.mission.steps[G.step]; st.done?.(); if (msg) say(msg); sfx('ok');
  G.step++;
  if (G.step < G.mission.steps.length) { startStep(); return; }
  const bonus = 150 + Math.ceil(G.time) * 10 + (G.bonusX || 0); G.cash += bonus; G.done++; G.bonusX = 0;
  const endLine = G.endLine; G.endLine = null; bringVan();
  const m = G.mission; markDone(Object.keys(MISSIONS).find(k => MISSIONS[k] === m)); G.mission = null; jingle('job'); if (P.mode !== 'van' && P.mode !== 'foot') setRide('foot');
  let next = newJob;
  if (G.done % 3 === 0) { G.level = Math.min(5, G.level + 1); next = () => { say('LEVEL UP', 2); startRoad(); }; }
  saveGame(); showScene(m.end[0], (endLine || m.end[1]) + `  +£${bonus}`, next);
}
function failMission(title, line) {
  G.mission = null; bringVan(); sfx('bust'); pipSeat.visible = false; if (P.mode !== 'van' && P.mode !== 'foot') setRide('foot');
  saveGame(); showScene(title, line, newJob);
}
function loseVan(why) {
  G.vans--; say(why, 2.2); sfx('bust'); G.heat = 0; cop.on = false; cop.obj.visible = false;
  if (G.vans < 0) {
    G.best = Math.max(G.best, G.cash); jingle('over'); G.mission = null;
    showScene('GAME OVER', `Still unevolved. £${G.cash} (best £${G.best}). Cards and stunts stay found.`, () => { G.cash = 0; G.vans = 3; G.level = 0; G.done = 0; doneM.clear(); resetVan(); newJob(); saveGame(); }, 'Again');
    return;
  }
  if (why === 'TOO LATE') { failMission('TOO LATE', 'Lost a van to the clock.'); }
}

// ------------------------------------------------------------------ controls
const keys = {};
const KM = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'boost', ShiftRight: 'boost', Space: 'hand', KeyJ: 'hand', KeyE: 'use', KeyR: 'radio', KeyM: 'music', KeyF: 'use', Enter: 'use' };
addEventListener('keydown', e => {
  const k = KM[e.code]; if (!k) return; e.preventDefault();
  if (!keys[k]) { if (k === 'radio') radioNext(); if (k === 'music') musicToggle(); if (k === 'use') onUse(); if (P.mode === 'climb' && (k === 'hand' || k === 'gas')) climbPress(); }
  keys[k] = true;
});
addEventListener('keyup', e => { const k = KM[e.code]; if (k) { keys[k] = false; e.preventDefault(); } });
for (const b of document.querySelectorAll('.pad button')) {
  const k = b.dataset.k;
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); keys[k] = true; b.classList.add('on'); if (k === 'use') onUse(); if (P.mode === 'climb' && (k === 'gas' || k === 'use')) climbPress(); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => { keys[k] = false; b.classList.remove('on'); });
}
$('talk')?.addEventListener('pointerdown', e => { e.preventDefault(); onUse(); });
const near = (x, z, d) => Math.hypot(P.x - x, P.z - z) < d;
function nearGiver() {
  if (G.mission) return null;
  for (const n of Object.values(NPCS)) if (available(n) && near(n.x, n.z, 3.4)) return n;
  return null;
}
function onUse() {
  if (G.paused && !G.talk) return;
  if (G.talk) { talkNext(); return; }
  if (P.mode === 'climb') return;
  const st = G.mission?.steps[G.step];
  if (nearShop()) { openShop(); return; }
  if (P.mode === 'van') { if (Math.hypot(car.vx, car.vz) < 4 && G.mode === 'town') getOut(); return; }
  if (P.mode !== 'foot') return;
  const g = nearGiver(); if (g) { talk(g); return; }
  if (st?.t === 'climb' && near(places.rock.x, places.rock.z, 7)) { climbStart(); return; }
  if (st?.t === 'walk' && st.use && near(places[st.to].x, places[st.to].z, 4)) { if (st.to === 'liftBase') toTop(); else if (st.to === 'uplift') toDhTop(); else if (st.to === 'snakeStart') startSnake(); return; }
  if (near(car.x, car.z, 5)) { if (st?.t === 'getbike') { takeBike(); stepDone('BIKE OFF THE RACK'); } else getIn(); return; }
}
function talk(n) {
  G.talk = { n, lines: MISSIONS[GIVER[n.id]].lines, i: 0 }; G.paused = true;
  $('talkN').textContent = n.name; $('talkT').textContent = G.talk.lines[0]; $('talk').style.display = 'block';
  n.mesh.rotation.y = Math.atan2(P.x - n.x, P.z - n.z); tone(500, 0.08); tone(700, 0.08, 'square', 0.06, null, ac ? ac.currentTime + 0.08 : undefined);
}
function talkNext() {
  const T = G.talk; T.i++;
  if (T.i < T.lines.length) { $('talkT').textContent = T.lines[T.i]; tone(600, 0.06); return; }
  $('talk').style.display = 'none'; G.talk = null; G.paused = false; startMission(GIVER[T.n.id]);
}
function getOut() {
  P.mode = 'foot'; P.h = car.h; P.v = 0; P.vy = 0;
  P.x = car.x + Math.cos(car.h) * 2.6; P.z = car.z - Math.sin(car.h) * 2.6;
  philDriver.visible = false; philFoot.visible = true; car.vx = car.vz = 0;
  tone(300, 0.08, 'square', 0.06);
}
function getIn() {
  P.mode = 'van'; philFoot.visible = false; philDriver.visible = true; tone(260, 0.08, 'square', 0.06);
  const st = G.mission?.steps[G.step]; if (st?.t === 'van') { st.enter?.(); stepDone(); }
}
function takeBike() { van.userData.rackBike.visible = false; setRide('bike'); }
function setRide(kind) {
  if (P.mode === 'van') getOut();
  P.mode = kind; footBike.visible = kind === 'bike'; board.visible = kind === 'board'; blades.forEach(b => b.visible = kind === 'blades');
  if (kind === 'foot') van.userData.rackBike.visible = true;
}
function toDhTop() {
  $('fade').style.opacity = 1; G.paused = true;
  setTimeout(() => {
    takeBike(); const a = DH.pts[0], b = DH.pts[6]; P.x = a.x; P.z = a.z; P.y = groundY(a.x, a.z); P.vy = 0; P.h = Math.atan2(b.x - a.x, b.z - a.z); P.v = 2; G.cp = 0; G.airs = 0;
    stepDone('DROP IN'); G.paused = false; camSnap = true;
    setTimeout(() => $('fade').style.opacity = 0, 150);
  }, 600);
}
function toTop() {
  $('fade').style.opacity = 1; G.paused = true;
  setTimeout(() => {
    setRide('board'); P.x = places.top.x; P.z = places.top.z; P.h = Math.PI; P.v = 3; G.cp = 0;
    stepDone('BOARD ON'); G.paused = false; camSnap = true;
    setTimeout(() => $('fade').style.opacity = 0, 150);
  }, 600);
}

// ------------------------------------------------------------------ the crag: press when the star is in the box
const CL = { holds: 0, slips: 0, x: 0, dir: 1, zone: 0.4 };
const philClimb = person({ ...PHIL, helmet: '#2563eb' }); philClimb.visible = false; scene.add(philClimb);
function climbStart() {
  P.mode = 'climb'; Object.assign(CL, { holds: 0, slips: 0, x: 0, dir: 1, zone: rand(0.15, 0.75), over: false });
  philFoot.visible = false; philClimb.visible = true; philClimb.position.set(places.rock.x, 0, places.rock.z); philClimb.rotation.y = Math.PI;
  $('climb').style.display = 'block'; climbDraw();
}
function climbDraw() { $('cBox').style.width = (hasGear('chalk') ? 24 : 16) + '%'; $('cBox').style.left = CL.zone * 100 + '%'; $('cMark').style.left = CL.x * 100 + '%'; $('cTxt').textContent = `Holds ${CL.holds} of 5 · Slips ${CL.slips} of 3`; }
function climbPress() {
  if (P.mode !== 'climb' || CL.over) return;
  if (CL.x >= CL.zone && CL.x <= CL.zone + (hasGear('chalk') ? 0.24 : 0.16)) { CL.holds++; tone(660 + CL.holds * 80, 0.12); CL.zone = rand(0.05, 0.79); }
  else { CL.slips++; sfx('bump'); }
  climbDraw();
  if (CL.holds >= 5 || CL.slips >= 3) {
    CL.over = true; const ok = CL.holds >= 5;
    later(0.8, () => {
      $('climb').style.display = 'none'; philClimb.visible = false; philFoot.visible = true; P.mode = 'foot';
      P.x = places.rock.x + 1; P.z = places.rock.z + 4;
      if (ok) stepDone('TOPPED OUT'); else failMission('FELL OFF', 'Pip topped it instead.');
    });
  }
}
$('climb')?.addEventListener('pointerdown', e => { e.preventDefault(); climbPress(); });

// ------------------------------------------------------------------ the van
const car = { x: 30, z: -20, h: 0, vx: 0, vz: 0, steer: 0, spin: 0 };
function resetVan() { Object.assign(car, { x: 30, z: -20, h: 0, vx: 0, vz: 0, steer: 0, spin: 0, y: 0, vy: 0, air: false }); pipSeat.visible = false; if (P.mode !== 'van') { setRide('foot'); getIn(); } }
function collide(o, rad, onHit, skipLamps) {
  for (const c of colliders) {
    const dx = o.x - c.x, dz = o.z - c.z, px = c.hx + rad - Math.abs(dx), pz = c.hz + rad - Math.abs(dz);
    if (px > 0 && pz > 0) {
      if (px < pz) { o.x += Math.sign(dx) * px; onHit?.(Math.sign(dx), 0); } else { o.z += Math.sign(dz) * pz; onHit?.(0, Math.sign(dz)); }
    }
  }
  for (const c of circles) {
    if (c.kind === 'lamp' && c.lamp.down) continue;
    const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), m = c.r + rad;
    if (d < m && d > 0.001) {
      if (c.kind === 'lamp' && onHit && !skipLamps) { if (knockLamp(c.lamp, dx / d, dz / d)) continue; }
      o.x += dx / d * (m - d); o.z += dz / d * (m - d); onHit?.(dx / d, dz / d);
    }
  }
}
function knockLamp(L, nx, nz) {
  const sp = Math.hypot(car.vx, car.vz); if (sp < 6) return false;
  L.down = true; L.ax = -nz; L.az = nx; G.cash += 10; G.heat = Math.min(5, G.heat + 1); G.heatT = 0;
  say('LAMPPOST DOWN'); sfx('smash'); car.vx *= 0.8; car.vz *= 0.8; return true;
}
// ---- crash damage on traffic, and smoke puffs
const puffs = [], puffGeo = new THREE.SphereGeometry(0.5, 8, 6);
function puff(x, y, z, n = 3, col = '#6b6b6b') {
  for (let i = 0; i < n; i++) {
    let p = puffs.find(p => !p.on); if (!p) { p = { m: new THREE.Mesh(puffGeo, new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.6, depthWrite: false })) }; scene.add(p.m); puffs.push(p); }
    Object.assign(p, { on: true, t: 0, vx: rand(-1, 1), vy: rand(1.5, 3), vz: rand(-1, 1) }); p.m.material.color.set(col); p.m.position.set(x + rand(-0.4, 0.4), y, z + rand(-0.4, 0.4)); p.m.visible = true;
  }
}
function puffUpdate(dt) { for (const p of puffs) { if (!p.on) continue; p.t += dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt; p.m.scale.setScalar(1 + p.t * 2.2); p.m.material.opacity = Math.max(0, 0.6 * (1 - p.t / 1.4)); if (p.t > 1.4) { p.on = false; p.m.visible = false; } } }
function damageCar(t, nx, nz, hitV) {
  if (!t.mats) {
    // give this car its own paint so dents and scorch only show on it
    t.mats = []; const seen = new Map();
    t.obj.traverse(o => { if (o.isMesh && o.material && o.material !== glass && o.material.color) { if (!seen.has(o.material)) { const m = o.material.clone(); seen.set(o.material, m); t.mats.push(m); } o.material = seen.get(o.material); } });
    t.base = t.obj.children.map(c => [c.position.clone(), c.rotation.clone()]); t.origCols = t.mats.map(m => m.color.clone());
  }
  t.dmg = Math.min(3, (t.dmg || 0) + (hitV > 18 ? 2 : 1));
  t.stopT = t.dmg >= 3 ? 12 : 3; t.offX = (t.offX || 0) + nx * hitV * 0.12; t.offZ = (t.offZ || 0) + nz * hitV * 0.12; t.yaw = (t.yaw || 0) + rand(-0.6, 0.6);
  // crumple: knock the panels about a bit, darker and scuffed with each hit
  t.obj.children.forEach((c, i) => { if (i > 1) return; c.rotation.z += rand(-0.08, 0.08) * t.dmg; c.rotation.x += rand(-0.05, 0.05) * t.dmg; c.position.y -= 0.04 * t.dmg; });
  t.obj.children[1].scale.y = Math.max(0.7, 1 - 0.1 * t.dmg);
  for (const m of t.mats) m.color.lerp(new THREE.Color('#3a3a3a'), 0.22);
  puff(t.obj.position.x, 1.2, t.obj.position.z, 4 + t.dmg * 2, t.dmg >= 3 ? '#2b2b2b' : '#8a8a8a');
  G.cash += 10 * t.dmg; X.smashN++; if (X.smashN % 4 === 0) { G.heat = Math.min(5, G.heat + 1); G.heatT = 0; }
}
// a wrecked car gets towed: it comes back fixed somewhere else down the road
function fixCar(t) {
  t.obj.children.forEach((c, i) => { const b = t.base[i]; if (b) { c.position.copy(b[0]); c.rotation.copy(b[1]); } c.scale.set(1, 1, 1); });
  t.mats.forEach((m, i) => m.color.copy(t.origCols[i])); t.dmg = 0; t.offX = t.offZ = t.yaw = 0; t.t = -t.t;
}
function cargoBump() {
  const st = G.mission?.steps[G.step];
  if (st?.cargo) { G.time = Math.max(1, G.time - 2); say(st.cargo); return true; }
  return false;
}
function bumped(nx, nz) {
  const sp = Math.hypot(car.vx, car.vz), vn = car.vx * nx + car.vz * nz;
  if (vn < 0) { car.vx -= vn * nx * 1.4; car.vz -= vn * nz * 1.4; }
  const st = G.mission?.steps[G.step];
  if (st?.garage && Math.hypot(car.x - places.garage.x, car.z - places.garage.z) < 9) {
    say('UNCALIBRATED — TRY AGAIN'); sfx('bump'); car.x = places.garage.x; car.z = places.garage.z + 14; car.h = Math.PI; car.vx = car.vz = 0; return;
  }
  if (sp > 9 && G.bumpCd <= 0) { G.bumpCd = 1.2; sfx('bump'); if (!cargoBump()) say('UNCALIBRATED'); }
}
function laneOffset() { return car.x - hwX(car.z); }
function drive(dt) {
  let fwd = car.vx * Math.sin(car.h) + car.vz * Math.cos(car.h);
  let side = car.vx * Math.cos(car.h) - car.vz * Math.sin(car.h);
  const input = P.mode === 'van' && G.mode !== 'arrive';
  const VS = vstat(), boost = input && keys.boost ? VS.nitro : 1;
  const onGrass = G.mode === 'road' ? Math.abs(laneOffset()) > 8 : !ROADS.some(r => Math.abs(car.x - r) < RW / 2 + 1 || Math.abs(car.z - r) < RW / 2 + 1);
  const maxV = (onGrass && G.mode !== 'road' ? 20 + VS.off * (17 + VS.top) : onGrass ? 20 + VS.off * 20 : (G.mode === 'road' ? 62 + VS.top : 37 + VS.top)) * boost;
  if (input && keys.gas) fwd += (fwd < maxV ? (fwd < 15 ? 26 : 19) * boost * VS.acc : -10) * dt;
  else if (input && keys.brake) fwd += (fwd > 0.5 ? -38 : (fwd > -9 ? -12 : 0)) * dt;
  else fwd -= Math.sign(fwd) * Math.min(Math.abs(fwd), (input ? 6 : 20) * dt);
  if (fwd > maxV) fwd = lerp(fwd, maxV, dt * 2);
  let target = input ? (keys.left ? 1 : 0) - (keys.right ? 1 : 0) : 0;
  if (car.spin > 0) { car.spin -= dt; target = Math.sin(car.spin * 14); }
  car.steer = lerp(car.steer, target, dt * 8);
  const turn = car.steer * clamp(Math.abs(fwd) / 6, 0, 1) * (1.9 - clamp(Math.abs(fwd) / 55, 0, 0.9)) * Math.sign(fwd || 1) * VS.grip;
  car.h += turn * dt;
  side *= Math.pow(input && keys.hand || car.spin > 0 ? 0.55 : 0.02, dt * 3);
  if (input && keys.hand) fwd *= Math.pow(0.6, dt);
  car.vx = Math.sin(car.h) * fwd + Math.cos(car.h) * side; car.vz = Math.cos(car.h) * fwd - Math.sin(car.h) * side;
  const cx0 = car.x, cz0 = car.z; car.x += car.vx * dt; car.z += car.vz * dt;
  if (G.mode !== 'road' && (skateH(car.x, car.z) !== null || (snakeIn(car.x, car.z) && snakeH(car.x, car.z) > 0.4))) { car.x = cx0; car.z = cz0; car.vx *= -0.3; car.vz *= -0.3; bumped(); }
  if (G.mode === 'road') { const o = laneOffset(); if (Math.abs(o) > 45) { car.x = hwX(car.z) + Math.sign(o) * 45; car.vx *= 0.5; } car.z = Math.max(-60, car.z); }
  else { collide(car, 1.6, bumped); car.x = clamp(car.x, -195, 195); car.z = clamp(car.z, -195, 196); }
  return { fwd };
}

// ------------------------------------------------------------------ Phil on foot / bike / blades / board
function walkBump() { if (G.bumpCd <= 0 && Math.abs(P.v) > 7) { G.bumpCd = 1; P.v *= 0.2; say('UNCALIBRATED'); sfx('bump'); } else P.v *= 0.6; }
let sxG = 0, szG = 0;
function moveFoot(dt) {
  const k = P.mode, top = { foot: keys.boost ? 13 : 8, blades: (keys.boost ? 15 : 11) + (hasGear('blades') ? 4 : 0), bike: (keys.boost ? 20 : 15) + (hasGear('bike') ? 4 : 0) }[k];
  const turnRate = { foot: 3.2, blades: 2.6, bike: 2.1 }[k];
  const gy0 = groundY(P.x, P.z), onGround = P.y <= gy0 + 0.08;
  const steer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
  P.h += steer * turnRate * dt * (k === 'foot' ? 1 : clamp(Math.abs(P.v) / 4, 0.4, 1));
  const want = keys.gas ? top : keys.brake ? (k === 'foot' ? -3 : 0) : 0;
  const rolling = k === 'blades' || (k === 'bike' && onBikeHill(P.x, P.z));
  if (rolling) {
    // rolling: gravity pulls you down the bowl walls and ramps, pushing only works on the ground
    const e = 0.4, sx = (groundY(P.x + e, P.z) - groundY(P.x - e, P.z)) / (2 * e), sz = (groundY(P.x, P.z + e) - groundY(P.x, P.z - e)) / (2 * e);
    const slope = sx * Math.sin(P.h) + sz * Math.cos(P.h); sxG = sx; szG = sz;
    if (onGround) {
      const offT = k === 'bike' && (dhNear(P.x, P.z)?.d ?? 99) > DH.hw + 0.8;
      P.v += -18 * slope * dt;
      const onSnake = k === 'blades' && snakeIn(P.x, P.z);
      if (keys.gas && P.v < top + (onSnake ? 5 : 0)) P.v += (onSnake ? 10 : 7) * dt;
      if (keys.brake) P.v -= Math.sign(P.v) * Math.min(Math.abs(P.v), 12 * dt);
      P.v -= P.v * (k === 'bike' ? (offT ? 1.6 : hasGear('bike') ? 0.22 : 0.3) : onSnake ? 0.05 : 0.12) * dt;
      if (offT && G.msgT <= 0 && P.v > 3) say('OFF THE TRAIL', 0.6);
      // rolled back down the wall: turn round so you keep going forwards
      if (P.v < -0.5) { P.h += Math.PI; P.v = -P.v; }
    }
    P.v = clamp(P.v, -2, k === 'bike' ? 22 : 18); P.pushing = onGround && keys.gas;
  } else {
    const rate = k === 'foot' ? 14 : want === 0 ? 4 : 6;
    P.v = lerp(P.v, want, 1 - Math.exp(-rate * dt));
  }
  const ox = P.x, oz = P.z;
  P.x += Math.sin(P.h) * P.v * dt; P.z += Math.cos(P.h) * P.v * dt;
  collide(P, 0.5, k === 'foot' ? null : walkBump, true);
  if (onMountain(P.x, P.z)) { P.x = clamp(P.x, MX - 60, MX + 60); P.z = Math.min(P.z, MZ1 - 4); } else if (onBikeHill(P.x, P.z)) { P.x = clamp(P.x, DH.X - DH.W + 3, DH.X + DH.W - 3); P.z = Math.min(P.z, DH.Z1 - 4); } else { P.x = clamp(P.x, -195, 195); P.z = clamp(P.z, -195, 230); }
  let gy = groundY(P.x, P.z);
  if (gy - Math.max(P.y, gy0) > 0.7) { P.x = ox; P.z = oz; P.v *= -0.2; gy = gy0; if (k !== 'foot') walkBump(); }   // the side of the deck is a wall
  if (rolling) {
    if (onGround) {
      // follow the ground; going up fast and the ground flattens or drops away (bowl lip, kicker) = you fly
      const rise = (gy - gy0) / dt;
      const liftoff = k === 'blades' && snakeIn(P.x, P.z) ? 99 : 1.5;   // the snake run keeps you glued to it: jump with J
      if ((P.lastRise || 0) > liftoff && rise < P.lastRise * 0.5) P.vy = Math.min(P.lastRise * 1.15, 10);
      else if (rise < -9 && (P.lastRise || 0) > -4) P.vy = Math.max(0, P.lastRise || 0);   // ground drops away under you (a drop): fly off it
      else P.vy = rise + 20 * dt;
      P.lastRise = rise;
      if (k === 'blades') { P.x -= sxG * 4 * dt; P.z -= szG * 4 * dt; }   // slide down the wall a bit when carving round it
    } else P.lastRise = 0;
  }
  if ((k === 'foot' || k === 'blades') && keys.hand && onGround) { P.vy = k === 'blades' ? 7 : 6.5; }
  P.vy -= 20 * dt; P.y = Math.max(gy, P.y + P.vy * dt);
  if (k === 'blades' && snakeIn(P.x, P.z) && P.y - gy < 0.35 && P.vy < 2.5) { P.y = gy; P.vy = 0; }   // glide over the swells, don't float off them
  if (P.y > gy + 0.6) P.air = true;
  if (P.y === gy) { if (P.air && (k === 'blades' || k === 'bike') && (G.mission?.giver === 'kai' || G.mission?.giver === 'sue')) { G.airs = (G.airs || 0) + 1; say((k === 'bike' ? ['SENT IT', 'BIG AIR', 'WHIP IT', 'STOMPED', 'NOT BAD FOR A SEA SLIME'] : ['NICE AIR', 'SENT IT', 'NOT BAD FOR A SEA SLIME', 'STOMPED'])[G.airs % (k === 'bike' ? 5 : 4)], 1); sfx('ok'); } P.air = false; P.vy = 0; }
}
function moveBoard(dt) {
  const e = 0.6, dx = (snowH(P.x + e, P.z) - snowH(P.x - e, P.z)) / (2 * e), dz = (snowH(P.x, P.z + e) - snowH(P.x, P.z - e)) / (2 * e);
  const fx = Math.sin(P.h), fz = Math.cos(P.h);
  const steer = (keys.left ? 1 : 0) - (keys.right ? 1 : 0);
  P.h += steer * (hasGear('board') ? 2.4 : 1.9) * dt;
  P.v += -16 * (dx * fx + dz * fz) * dt;
  P.v -= P.v * (0.1 + Math.abs(steer) * 0.25) * dt + (keys.brake ? 10 * dt : 0);
  if (keys.gas && P.v < 6) P.v += 4 * dt;      // push off with a foot on the flat
  P.v = clamp(P.v, 0, 30);
  P.x += fx * P.v * dt; P.z += fz * P.v * dt;
  P.x = clamp(P.x, MX - 50, MX + 50); P.z = clamp(P.z, MZ0 - 10, MZ1 - 4);
  for (const c of circles) if (c.kind === 'snowtree' && Math.hypot(P.x - c.x, P.z - c.z) < c.r + 0.6) {
    const d = Math.hypot(P.x - c.x, P.z - c.z) || 1; P.x = c.x + (P.x - c.x) / d * (c.r + 0.6); P.z = c.z + (P.z - c.z) / d * (c.r + 0.6);
    if (G.bumpCd <= 0) { G.bumpCd = 1; P.v *= 0.2; say('UNCALIBRATED'); sfx('bump'); }
  }
  P.y = groundY(P.x, P.z);
  P.onRail = places.rails.find(r => Math.abs(P.x - r.x) < r.w && P.z < r.z0 && P.z > r.z1) || null;
  if (P.onRail) { P.y += P.onRail.h; P.v = Math.max(P.v, 9); }
}
function poseFoot(dt) {
  const L = philFoot.userData.legs, A = philFoot.userData.arms;
  philFoot.position.set(P.x, P.y, P.z); philFoot.rotation.set(0, P.h, 0);
  if (P.mode === 'bike') {
    philFoot.position.y += 0.55; const t = performance.now() / 1000 * Math.max(1, P.v) * 0.9;
    L[0].rotation.x = -1.1 + Math.sin(t) * 0.5; L[1].rotation.x = -1.1 - Math.sin(t) * 0.5;
    A[0].rotation.x = A[1].rotation.x = -1.2;
    footBike.position.set(P.x, P.y, P.z); footBike.rotation.y = P.h;
  } else if (P.mode === 'board') {
    philFoot.rotation.y = P.h + Math.PI / 2; philFoot.rotation.z = ((keys.left ? 1 : 0) - (keys.right ? 1 : 0)) * 0.25;
    L[0].rotation.x = L[1].rotation.x = 0; A[0].rotation.z = 1.2; A[1].rotation.z = -1.2;
    board.position.set(P.x, P.y + 0.08, P.z); board.rotation.set(0, P.h, 0); philFoot.position.y += 0.12;
  } else {
    if (P.mode === 'blades') {
      // skating: knees bent, lean forward, push legs out to the side, arms swing wide; glide still when not pushing
      const air = P.y > groundY(P.x, P.z) + 0.1;
      if (P.pushing) P.phase += dt * 6;
      const pu = P.pushing ? Math.sin(P.phase) : 0;
      philFoot.position.set(P.x, P.y + 0.14, P.z); philFoot.rotation.set(0.18, P.h, 0);
      L[0].rotation.set(air ? -0.9 : -0.25 + Math.max(0, pu) * 0.3, 0, air ? 0 : -0.1 - Math.max(0, pu) * 0.45);
      L[1].rotation.set(air ? -0.5 : -0.25 + Math.max(0, -pu) * 0.3, 0, air ? 0 : 0.1 + Math.max(0, -pu) * 0.45);
      A[0].rotation.set(air ? -2.4 : pu * 0.9, 0, air ? 0.4 : 0.35); A[1].rotation.set(air ? -2.4 : -pu * 0.9, 0, air ? -0.4 : -0.35);
      philFoot.updateMatrixWorld(true);
      blades.forEach((b, i) => { const leg = L[i], wp = new THREE.Vector3(0, -0.95, 0.06); leg.localToWorld(wp); b.position.copy(wp); b.position.y -= 0.12; b.rotation.set(0, P.h, 0); });
      return;
    }
    P.phase += Math.abs(P.v) * dt * 2.2;
    const sw = Math.sin(P.phase) * Math.min(1, Math.abs(P.v) / 5) * 0.8;
    L[0].rotation.x = sw; L[1].rotation.x = -sw; A[0].rotation.set(-sw, 0, 0.1); A[1].rotation.set(sw, 0, -0.1);
    if (P.y > groundY(P.x, P.z) + 0.05) { L[0].rotation.x = -0.6; L[1].rotation.x = 0.3; }
  }
}

// ------------------------------------------------------------------ what the current step needs
function target() {
  const st = G.mission?.steps[G.step];
  if (!st) { const n = nextGiver(); return n ? [n.x, n.z, 'giver'] : null; }
  if (st.t === 'van' || st.t === 'getbike') return [car.x, car.z, 'van'];
  if (st.t === 'drive' || st.t === 'walk') return [places[st.to].x, places[st.to].z, st.t];
  if (st.t === 'cps') { const l = places[st.list]; return [...l[Math.min(G.cp, l.length - 1)], 'flag']; }
  if (st.t === 'board') { const g = places.gates[Math.min(G.cp, places.gates.length - 1)]; return G.cp < places.gates.length ? [g[0], g[1], 'gate'] : [MX, 236, 'finish']; }
  if (st.t === 'climb') return [places.rock.x, places.rock.z, 'rock'];
  if (st.t === 'vcps') { const l = places[st.list]; return [...l[Math.min(G.cp, l.length - 1)], 'flag']; }
  if (st.t === 'drivethru') return [places.drivethru.x, places.drivethru.z, 'drive'];
  if (st.t === 'snake') return [places.snakeEnd.x, places.snakeEnd.z, 'finish'];
  if (st.t === 'catch') return [DOG.x, DOG.z, 'dog'];
  if (st.t === 'stunts') { const r = RAMPS.reduce((b, r) => Math.hypot(r.x - car.x, r.z - car.z) < Math.hypot(b.x - car.x, b.z - car.z) ? r : b); return [r.x - r.dx * 20, r.z - r.dz * 20, 'ramp']; }
  return null;
}
function missionUpdate(dt) {
  const st = G.mission?.steps[G.step];
  // prompts
  let p = '';
  if (P.mode === 'van' && Math.hypot(car.vx, car.vz) < 4 && G.mode === 'town') p = nearShop() ? 'E: Gaz’s shop' : 'E: get out';
  if (P.mode === 'foot') {
    if (nearGiver()) p = 'E: talk to ' + nearGiver().name;
    else if (nearShop()) p = 'E: Gaz’s shop';
    else if (st?.t === 'climb' && near(places.rock.x, places.rock.z, 7)) p = 'E: climb';
    else if (st?.t === 'walk' && st.use && near(places[st.to].x, places[st.to].z, 4)) p = st.to === 'uplift' ? 'E: uplift to the top' : st.to === 'snakeStart' ? 'E: blades on' : 'E: ride the chairlift';
    else if (near(car.x, car.z, 5)) p = st?.t === 'getbike' ? 'E: take the bike' : 'E: get in the van';
  }
  prompt(p);
  if (!st) return;
  if (st.time) { G.time -= dt; if (G.time <= 0) { loseVan('TOO LATE'); return; } }
  if (st.t === 'drive' && P.mode === 'van') {
    const pl = places[st.to];
    if (Math.hypot(car.x - pl.x, car.z - pl.z) < (st.r ?? pl.r ?? 5)) { if (Math.hypot(car.vx, car.vz) < 1.5) { stepDone(st.garage ? 'VAN FIXED' : 'ARRIVED'); return; } else if (G.msgT <= 0) say('STOP ON IT', 0.8); }
  }
  if (st.t === 'walk' && !st.use && P.mode === 'foot' && near(places[st.to].x, places[st.to].z, 3.5)) { stepDone('THERE YOU GO'); return; }
  if (st.t === 'snake') { snakeUpdate(dt); return; }
  if (st.t === 'catch') { dogUpdate(dt); return; }
  if (st.t === 'drivethru' && inDriveThru()) { if (Math.hypot(car.vx, car.vz) < 12) { stepDone('ORDER UP'); sfx('ok'); return; } else if (G.msgT <= 0) say('SLOW DOWN!', 0.7); }
  if (st.t === 'vcps' && P.mode === 'van') { const l = places[st.list], [fx, fz] = l[G.cp]; if (Math.hypot(car.x - fx, car.z - fz) < 6) { G.cp++; tone(880, 0.12, 'square', 0.07); if (G.cp >= l.length) { stepDone('DONE'); return; } say(st.list === 'burgerDrops' ? `DELIVERED ${G.cp}/3` : 'NEXT FLAG', 0.8); } }
  if (st.t === 'stunts' && (G.stuntN || 0) >= st.n) { stepDone('GOT THE SHOT'); return; }
  if (st.t === 'cps') {
    const l = places[st.list], [fx, fz] = l[G.cp];
    if (near(fx, fz, 3.4)) { G.cp++; tone(880, 0.12, 'square', 0.07); if (G.cp >= l.length) { setRide('foot'); stepDone('DONE'); return; } say('NEXT FLAG', 0.7); }
  }
  if (st.t === 'board') {
    if (G.cp < places.gates.length) {
      const [gx, gz] = places.gates[G.cp];
      if (P.z < gz) { if (Math.abs(P.x - gx) < 4.5) { G.gHit++; G.trick += 100; say(`GATE ${G.gHit}/8`, 0.6); tone(880, 0.1); } else { say('MISSED GATE'); sfx('bump'); } G.cp++; }
    }
    // grinding a rail or box
    const rl = P.onRail;
    if (rl) { G.grind += dt; G.trick += Math.round(220 * dt); if (!P.grinding) { tone(1200, 0.08, 'sawtooth', 0.05); } if (G.msgT <= 0.2) say(rl.kind === 'rail' ? `50-50  +${G.trick}` : `BOARDSLIDE  +${G.trick}`, 0.4); }
    else if (P.grinding) { tone(700, 0.1); }
    P.grinding = !!rl;
    if (G.cp >= places.gates.length && P.z < 238) {
      setRide('foot'); P.z = 205; P.y = 0;
      if (G.gHit < 5) { failMission('MISSED TOO MANY GATES', `Only ${G.gHit} of 8 gates. Talk to Hanna for another go.`); return; }
      G.endLine = `${G.gHit}/8 gates${G.grind > 0.2 ? ', grinds' : ''} — trick score ${G.trick}`; G.bonusX = G.trick; stepDone('SHREDDED'); return;
    }
  }
}
// ------------------------------------------------------------------ drive to Spain
const R = { obj: [], spawnZ: 0 };
const roadKinds = {
  sheep: () => makeSheep(), car: () => makeCar('#f4f4f2'),
  cone: () => { const g = new THREE.Group(); for (const dx of [-1.2, 0, 1.2]) { const c = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 12), mat('#f77f00'))); c.position.set(dx, 0.55, 0); g.add(c); } scene.add(g); return g; },
  oil: () => { const m = new THREE.Mesh(new THREE.CircleGeometry(2.4, 20), mat('#111', { roughness: 0.05, metalness: 0.6 })); m.rotation.x = -Math.PI / 2; m.position.y = 0.06; const g = new THREE.Group(); g.add(m); scene.add(g); return g; },
  coffee: () => { const g = new THREE.Group(); const c = cyl(0.55, 0.42, 1.2, '#ffffff'); c.position.y = 1.2; g.add(c); const l = cyl(0.6, 0.6, 0.15, '#6b3f22'); l.position.y = 1.85; g.add(l); scene.add(g); return g; },
  bag: () => { const m = shadowed(new THREE.Mesh(bagGeo, mat('#d9b44a', { metalness: 0.4, roughness: 0.35 }))); m.position.y = 1.1; const g = new THREE.Group(); g.add(m); scene.add(g); return g; }
};
const PICK = ['sheep', 'car', 'car', 'cone', 'oil', 'coffee', 'bag', 'sheep', 'cone'];
function startRoad() {
  const where = ['ALBARRACÍN', 'THE SEA', 'MONTSERRAT'][G.leg % 3];
  showChoice('ROAD TRIP TO ' + where, 'Big Bobby’s heading the same way in his Sprinter. Race him there for £400, or just cruise?', [['Race Bobby', () => beginRoad(true)], ['Cruise', () => beginRoad(false)]]);
}
function beginRoad(race) {
  if (P.mode !== 'van') { setRide('foot'); getIn(); }
  G.mission = null; showGivers(); prompt(''); camSnap = true;
  G.mode = 'road'; G.leg %= 3; jingle(null); song('road');
  for (const o of R.obj) scene.remove(o.g); R.obj = []; R.spawnZ = 80;
  Object.assign(car, { x: hwX(0), z: 0, h: Math.atan2(hwX(1) - hwX(0), 1), vx: 0, vz: 0, steer: 0, spin: 0 });
  dests.forEach((d, i) => d.visible = i === G.leg);
  G.time = 76 - G.level * 2; G.heat = 0; cop.on = false; cop.obj.visible = false; pip.visible = false;
  Object.assign(RACE, { on: race, z: 6, v: 0, won: null, cd: 0 }); rival.visible = race; if (race) { G.time += 15; say('3… 2… 1… GO!', 1.5); }
  scene.fog.far = 420;
}
function roadUpdate(dt) {
  while (R.spawnZ < car.z + 260 && R.spawnZ < HWL - 80) {
    const kind = PICK[Math.floor(Math.random() * PICK.length)], lane = [-4, 0, 4][Math.floor(Math.random() * 3)];
    const g = roadKinds[kind](); const o = { g, kind, z: R.spawnZ, lane, hit: false, v: kind === 'car' ? rand(10, 16) : 0, side: 1 };
    if (kind === 'sheep') { o.lane = -12; o.v = 2.5; }
    R.obj.push(o); R.spawnZ += rand(35, 70) - G.level * 4;
  }
  for (const o of R.obj) {
    if (o.kind === 'car') o.z += o.v * dt;
    if (o.kind === 'sheep') { o.lane += o.v * dt * o.side; if (Math.abs(o.lane) > 12) o.side *= -1; }
    const x = hwX(o.z) + o.lane, a = Math.atan2(hwX(o.z + 1) - hwX(o.z - 1), 2);
    o.g.position.set(x, 0, o.z); o.g.rotation.y = o.kind === 'sheep' ? (o.side > 0 ? Math.PI / 2 : -Math.PI / 2) : a;
    if (o.kind === 'bag' || o.kind === 'coffee') o.g.rotation.y += performance.now() / 400;
    if (!o.hit && Math.hypot(car.x - x, car.z - o.z) < (o.kind === 'oil' ? 2.6 : 2.8)) {
      o.hit = true;
      if (o.kind === 'coffee') { G.time += 3; say('COFFEE +3s'); sfx('ok'); scene.remove(o.g); }
      else if (o.kind === 'bag') { G.cash += 50; say('CASH BAG +£50'); sfx('ok'); scene.remove(o.g); }
      else if (o.kind === 'oil') { car.spin = 1.2; say('OIL SLICK'); sfx('bump'); }
      else { car.vx *= 0.25; car.vz *= 0.25; say({ sheep: 'BAA', car: 'WATCH IT', cone: 'CONES' }[o.kind]); sfx(o.kind === 'sheep' ? 'baa' : 'bump'); }
    }
  }
  R.obj = R.obj.filter(o => { if (o.z < car.z - 40) { scene.remove(o.g); return false; } return true; });
  raceUpdate(dt); tunnelLight(dt);
  G.time -= dt;
  if (car.z >= HWL) { if (RACE.on && RACE.won === null) { RACE.won = true; } arriveDest(); }
  else if (G.time <= 0) {
    jingle('over'); G.mode = 'scene';
    showScene('TOO SLOW', 'The van broke down. Still in France.', backToTown);
  }
}
function arriveDest() {
  G.mode = 'arrive'; jingle('arrive'); G.cash += 500; G.arriveT = 0; hemi.intensity = 1.1; sun.intensity = 2.6;
  const raceLine = RACE.on ? (RACE.won ? '  You beat Big Bobby! +£400' : '  Big Bobby beat you there.') : ''; if (RACE.on && RACE.won) G.cash += 400; RACE.on = false; rival.visible = false;
  keys.gas = false;
  const d = dests[G.leg].userData;
  const dg = DEST_GAMES[G.leg % 3];
  later(3.4, () => showScene(d.title, d.line + '  +£500' + raceLine, () => showScene(dg[0], dg[1], () => mgStart(dg[2]()), 'Let’s go'), 'Carry on'));
}
function backToTown() {
  RACE.on = false; rival.visible = false; hemi.intensity = 1.1; sun.intensity = 2.6;
  for (const o of R.obj) scene.remove(o.g); R.obj = [];
  dests.forEach(d => d.visible = false); scene.fog.far = 520;
  G.mode = 'town'; resetVan(); newJob(); song('town'); camSnap = true;
}

// ------------------------------------------------------------------ audio: engine hum, effects, chiptunes
let ac, engine, engGain, master;
function audioStart() {
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
    engine = ac.createOscillator(); engine.type = 'sawtooth';
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    engGain = ac.createGain(); engGain.gain.value = 0.04;
    engine.connect(lp).connect(engGain).connect(master); engine.start();
    song('town'); musicTick();
  } catch (e) { ac = null; }
}
function tone(f, d, type = 'square', v = 0.08, slide, t) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); t ??= ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(master); o.start(t); o.stop(t + d + 0.02);
}
function sfx(k) {
  if (k === 'ok') { tone(523, 0.12); setTimeout(() => tone(659, 0.12), 110); setTimeout(() => tone(784, 0.25), 220); }
  if (k === 'bump') tone(140, 0.25, 'square', 0.12, 60);
  if (k === 'crash' && ac) {
    const n = ac.sampleRate * 0.5, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5);
    const src = ac.createBufferSource(), g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    src.buffer = b; g.gain.value = 0.5; src.connect(lp).connect(g).connect(master); src.start();
    tone(110, 0.35, 'sawtooth', 0.12, 40); tone(620, 0.12, 'square', 0.05, 180); setTimeout(() => tone(1400, 0.08, 'triangle', 0.05, 900), 90);
  }
  if (k === 'smash') { tone(900, 0.3, 'sawtooth', 0.08, 120); tone(200, 0.3, 'square', 0.08, 50); }
  if (k === 'bust') tone(300, 0.6, 'square', 0.1, 80);
  if (k === 'baa') tone(420, 0.4, 'triangle', 0.12, 380);
}
// the same tunes as the NES version
const NOTE = { C: -9, 'C#': -8, D: -7, 'D#': -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, 'A#': 1, B: 2 };
const hz = n => 440 * Math.pow(2, (NOTE[n.slice(0, -1)] + (parseInt(n.slice(-1)) - 4) * 12) / 12);
function track(s) { return s.trim().split(/\s+/).map(t => { const [n, l] = t.split(':'); return [n, +l]; }); }
const rep = (s, k) => Array(k).fill(s).join(' ');
const SONGS = {
  town: [7, track('E5:2 G5:2 C6:2 G5:2 A5:4 G5:4 E5:2 D5:2 C5:2 D5:2 E5:8 F5:2 A5:2 C6:2 A5:2 B5:4 A5:4 G5:2 F5:2 E5:2 F5:2 G5:8 E5:2 G5:2 C6:2 E6:2 D6:4 C6:4 A5:2 C6:2 A5:2 F5:2 G5:8 F5:2 E5:2 D5:2 C5:2 D5:4 G4:4 C5:4 E5:2 G5:2 C6:8'),
    track('C3:4 G3:4 C3:4 G3:4 C3:4 G3:4 E3:4 G3:4 F3:4 C4:4 F3:4 C4:4 G3:4 D4:4 G3:4 B3:4 C3:4 G3:4 C3:4 G3:4 F3:4 C4:4 F3:4 A3:4 G3:4 D4:4 G3:4 B3:4 C3:4 G3:4 C4:4 G3:4')],
  chase: [5, track('A4:2 A4:2 C5:2 A4:2 E5:2 A4:2 D5:2 C5:2 A4:2 A4:2 C5:2 A4:2 G5:2 F5:2 E5:2 D5:2 F4:2 F4:2 A4:2 F4:2 C5:2 F4:2 B4:2 A4:2 G#4:2 B4:2 E5:2 B4:2 G#5:4 E5:4'),
    track(rep('A2:2 A3:2', 8) + ' ' + rep('F2:2 F3:2', 4) + ' ' + rep('E2:2 E3:2', 4))],
  snow: [9, track('G5:4 E5:4 C5:8 A5:4 G5:4 E5:8 F5:4 E5:4 D5:4 C5:4 D5:16 G5:4 E5:4 C6:8 B5:4 A5:4 G5:8 A5:4 F5:4 D5:4 B4:4 C5:16'),
    track('C3:8 G3:8 F3:8 C3:8 D3:8 G3:8 G3:16 C3:8 E3:8 G3:8 E3:8 F3:8 G3:8 C3:16')],
  road: [6, track('D5:2 F#5:2 A5:2 F#5:2 B5:4 A5:4 G5:2 F#5:2 E5:2 F#5:2 D5:8 D5:2 F#5:2 A5:2 D6:2 C#6:4 A5:4 B5:2 A5:2 G5:2 E5:2 A5:8'),
    track(rep('D3:2 D4:2', 4) + ' ' + rep('G2:2 G3:2', 4) + ' ' + rep('D3:2 D4:2', 4) + ' ' + rep('A2:2 A3:2', 4))],
  fm: [7, track('C5:2 E5:2 G5:2 A5:2 G5:4 E5:4 F5:2 A5:2 C6:2 A5:2 G5:8 E5:2 G5:2 A5:2 C6:2 D6:4 C6:4 A5:2 G5:2 E5:2 D5:2 C5:8'),
    track(rep('C3:2 C4:2', 4) + ' ' + rep('F2:2 F3:2', 4) + ' ' + rep('A2:2 A3:2', 4) + ' ' + rep('G2:2 G3:2', 4))],
  rock: [5, track('E5:2 E5:2 G5:2 E5:2 A5:2 G5:2 E5:2 D5:2 E5:2 E5:2 G5:2 E5:2 B5:4 A5:4 E5:2 E5:2 G5:2 E5:2 A5:2 G5:2 E5:2 D5:2 C5:4 D5:4 E5:8'),
    track(rep('E2:2 E3:2', 8) + ' ' + rep('C3:2 C4:2', 2) + ' ' + rep('D3:2 D4:2', 2) + ' ' + rep('E2:2 E3:2', 4))],
  job: [6, track('C5:2 E5:2 G5:2 C6:6'), track('C3:12')],
  over: [8, track('E5:4 D#5:4 D5:4 C#5:12'), track('A2:24')],
  arrive: [6, track('G5:2 C6:2 E6:2 G6:4 E6:2 G6:8'), track('C3:4 E3:4 G3:12')]
};
const M = { song: null, jingle: null, ch: [{ i: 0, t: 0 }, { i: 0, t: 0 }] };
function musicMuted() { try { return !!X.musicOff; } catch (e) { return false; } }
function radioOverride() { try { return X.radio > 0 && P.mode === 'van'; } catch (e) { return false; } }
function song(name) { if (radioOverride()) name = 'silence'; if (M.song === name) return; M.song = name; if (!M.jingle) resetCh(); }
function jingle(name) { M.jingle = name; resetCh(); }
function resetCh() { if (!ac) return; const t = ac.currentTime + 0.05; M.ch = [{ i: 0, t }, { i: 0, t }]; }
function musicTick() {
  if (!ac) return;
  const name = M.jingle ?? M.song, S = SONGS[name];
  if (S) {
    const unit = S[0] / 60;
    for (let c = 0; c < 2; c++) {
      const ch = M.ch[c], tr = S[1 + c];
      while (ch.t < ac.currentTime + 0.4) {
        if (ch.i >= tr.length) { if (M.jingle) { if (c === 0) { M.jingle = null; resetCh(); setTimeout(musicTick, 120); return; } break; } ch.i = 0; }
        const [n, l] = tr[ch.i++], d = l * unit;
        if (n !== 'R' && !musicMuted()) tone(hz(n), d * 0.95, c ? 'triangle' : 'square', c ? 0.09 : 0.028, null, ch.t);
        ch.t += d;
      }
    }
  }
  setTimeout(musicTick, 120);
}

// ------------------------------------------------------------------ main loop
const clock = new THREE.Clock();
const camPos = new THREE.Vector3(30, 8, -32), camLook = new THREE.Vector3();
let camSnap = true;
function townUpdate(dt) {
  const px = P.mode === 'van' ? car.x : P.x, pz = P.mode === 'van' ? car.z : P.z;
  song(radioSong(cop.on ? 'chase' : onMountain(px, pz) ? 'snow' : 'town'));
  for (const L of lamps) if (L.down && L.fall < Math.PI / 2 - 0.05) { L.fall = Math.min(Math.PI / 2 - 0.05, L.fall + dt * 3.5); L.g.quaternion.setFromAxisAngle(new THREE.Vector3(L.ax, 0, L.az).normalize(), L.fall); }
  for (const t of traffic) {
    if (t.stopT > 0) { t.stopT -= dt; if (t.dmg >= 3 && Math.random() < dt * 6) puff(t.obj.position.x, 1.4, t.obj.position.z, 1, '#2b2b2b'); if (t.stopT <= 0 && t.dmg >= 3) fixCar(t); }
    else t.t += t.dir * t.speed * (t.dmg ? 0.75 : 1) * dt; if (t.t > HALF) t.t = -HALF; if (t.t < -HALF) t.t = HALF;
    const off = t.dir * 3, x = t.vertical ? t.road + off : t.t, z = t.vertical ? t.t : t.road - off;
    t.obj.position.set(x + (t.offX || 0), 0, z + (t.offZ || 0)); t.obj.rotation.y = (t.vertical ? (t.dir > 0 ? 0 : Math.PI) : (t.dir > 0 ? Math.PI / 2 : -Math.PI / 2)) + (t.yaw || 0);
    if (t.stopT <= 0 && (t.offX || t.offZ || t.yaw)) { t.offX *= 1 - dt; t.offZ *= 1 - dt; t.yaw *= 1 - dt; }
    t.cd -= dt;
    if (t.cd <= 0 && P.mode === 'van' && Math.hypot(x - car.x, z - car.z) < 3.4) {
      t.cd = 2; const nx = car.x - x, nz = car.z - z, d = Math.hypot(nx, nz) || 1, hitV = Math.hypot(car.vx, car.vz);
      if (hitV > 7) {
        // proper crash: smash sound, dent their car, shove it and stop it for a bit
        sfx('crash'); damageCar(t, -nx / d, -nz / d, hitV); const tg = vstat().tough, keepV = clamp(0.35 * tg, 0.35, 0.8); car.vx = nx / d * Math.min(10, hitV * 0.4) / tg + car.vx * keepV; car.vz = nz / d * Math.min(10, hitV * 0.4) / tg + car.vz * keepV;
        if (!cargoBump()) say(t.dmg >= 3 ? 'WRECKED IT' : ['CRUNCH', 'UNCALIBRATED', 'INSURANCE JOB', 'WHOOPS'][t.dmg % 4]);
      } else { car.vx = nx / d * 8; car.vz = nz / d * 8; sfx('bump'); if (!cargoBump()) say('WATCH IT'); }
    }
    if (t.cd <= 0 && P.mode !== 'van' && Math.hypot(x - P.x, z - P.z) < 2.2) {
      t.cd = 2; const nx = P.x - x, nz = P.z - z, d = Math.hypot(nx, nz) || 1; P.x += nx / d * 2; P.z += nz / d * 2; P.v = 0; P.vy = 5; say('WATCH IT'); sfx('bump');
    }
  }
  for (const s of sheep) {
    s.t -= dt; if (s.t < 0) { s.t = rand(1.5, 4); s.h += rand(-1.5, 1.5); s.walk = Math.random() < 0.6; }
    if (Math.hypot(s.x - s.home[0], s.z - s.home[1]) > 20) s.h = Math.atan2(s.home[0] - s.x, s.home[1] - s.z);
    if (s.walk) { s.x += Math.sin(s.h) * dt * 1.4; s.z += Math.cos(s.h) * dt * 1.4; }
    s.cd -= dt;
    const dx = s.x - px, dz = s.z - pz, d = Math.hypot(dx, dz), R = P.mode === 'van' ? 2.6 : 1.4;
    if (d < R) {
      s.x = px + dx / d * R; s.z = pz + dz / d * R;
      const sp = P.mode === 'van' ? Math.hypot(car.vx, car.vz) : Math.abs(P.v);
      if (s.cd <= 0 && sp > 4) { s.cd = 2; if (P.mode === 'van') { car.vx *= 0.2; car.vz *= 0.2; if (!cargoBump()) say('BAA'); } else { P.v *= 0.2; say('BAA'); } sfx('baa'); s.h = Math.atan2(dx, dz); s.walk = true; }
    }
    s.obj.position.set(s.x, Math.abs(Math.sin(performance.now() / 150 + s.home[0])) * (s.walk ? 0.12 : 0), s.z); s.obj.rotation.y = s.h;
  }
  for (const b of bags) {
    if (b.t > 0) { b.t -= dt; if (b.t <= 0) { [b.x, b.z] = roadSpot(); b.m.position.set(b.x, 1.1, b.z); b.m.visible = true; } continue; }
    b.m.rotation.y += dt * 2; b.m.position.y = 1.1 + Math.sin(performance.now() / 300 + b.x) * 0.2;
    if (Math.hypot(px - b.x, pz - b.z) < 2.8) { G.cash += 50; say('CASH BAG +£50'); sfx('ok'); b.m.visible = false; b.t = 12; }
  }
  // cops chase whatever you're on: getting out of the van doesn't lose them. They only give up when they can't see you.
  const tx = P.mode === 'van' ? car.x : P.x, tz = P.mode === 'van' ? car.z : P.z, cd = cop.on ? Math.hypot(tx - cop.x, tz - cop.z) : 999;
  cop.cool = Math.max(0, (cop.cool || 0) - dt);
  if (G.heat > 0 && (!cop.on || cd > 60)) { G.heatT += dt; if (G.heatT > 8) { G.heatT = 0; G.heat--; } }
  if (G.heat >= 2 && !cop.on && !cop.cool && !onMountain(tx, tz) && !onBikeHill(tx, tz)) {
    // spawn on a road about 90 m away, never clamped up against you at the edge of town
    let best = null; for (let k = 0; k < 24; k++) { const a = rand(0, 6.283), x = clamp(tx + Math.cos(a) * 90, -175, 175), z = clamp(tz + Math.sin(a) * 90, -175, 175); const rx = ROADS.reduce((b, r) => Math.abs(r - x) < Math.abs(b - x) ? r : b), rz = ROADS.reduce((b, r) => Math.abs(r - z) < Math.abs(b - z) ? r : b), px2 = Math.abs(rx - x) < Math.abs(rz - z) ? rx : x, pz2 = Math.abs(rx - x) < Math.abs(rz - z) ? z : rz; if (Math.hypot(px2 - tx, pz2 - tz) > 70) { best = [px2, pz2]; break; } }
    if (best) { cop.on = true; cop.obj.visible = true; cop.x = best[0]; cop.z = best[1]; cop.h = Math.atan2(tx - cop.x, tz - cop.z); cop.speed = 0; cop.grace = 3; cop.sirenT = 0; }
    if (cop.on) say('POLICE!', 1.5);
  }
  if (cop.on) {
    const want = Math.atan2(tx - cop.x, tz - cop.z); let dh = want - cop.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    cop.h += clamp(dh, -2.2 * dt, 2.2 * dt);
    cop.speed = lerp(cop.speed, P.mode === 'van' ? 29 + G.heat * 1.5 + G.level : Math.min(18, 6 + cd * 0.4), dt * 1.5);
    const cx0 = cop.x, cz0 = cop.z; cop.x += Math.sin(cop.h) * cop.speed * dt; cop.z += Math.cos(cop.h) * cop.speed * dt;
    collide(cop, 1.6, () => { cop.speed *= 0.6; cop.h += 0.6; }, true);
    if (skateH(cop.x, cop.z) !== null || (snakeIn(cop.x, cop.z) && snakeH(cop.x, cop.z) > 0.4)) { cop.x = cx0; cop.z = cz0; cop.speed *= 0.5; }   // cop cars can't drive onto the skate park or the snake run
    cop.grace = Math.max(0, (cop.grace || 0) - dt);
    // siren when they're close
    cop.sirenT = (cop.sirenT || 0) - dt; if (cd < 90 && cop.sirenT <= 0) { cop.sirenT = 0.55; cop.hi = !cop.hi; tone(cop.hi ? 960 : 720, 0.5, 'sine', 0.035 * (1 - cd / 90) + 0.01); }
    cop.obj.position.set(cop.x, 0, cop.z); cop.obj.rotation.y = cop.h;
    const fl = Math.floor(performance.now() / 180) % 2; cop.obj.userData.lights[0].material.emissiveIntensity = fl ? 3 : 0.2; cop.obj.userData.lights[1].material.emissiveIntensity = fl ? 0.2 : 3;
    const d = Math.hypot(tx - cop.x, tz - cop.z);
    const py = P.mode === 'van' ? car.y || 0 : P.y;
    if (d < (P.mode === 'van' ? 4.8 : 3.4) && py < 1.5 && !cop.grace && !G.paused) busted();   // they have to actually reach you at street level
    else if (G.heat < 1) { cop.on = false; cop.obj.visible = false; say('LOST THEM'); }
    else if (onMountain(tx, tz) || onBikeHill(tx, tz)) { if (d > 40) { cop.on = false; cop.obj.visible = false; G.heat = 0; say('LOST THEM UP THE HILL'); } }
  }
  extrasUpdate(dt);
  missionUpdate(dt);
  // where to go: ring, beam, flag and the arrow
  const T = target();
  const show = T && !G.paused;
  ring.visible = beam.visible = !!show && T[2] !== 'flag' && T[2] !== 'giver';
  flag.visible = !!show && T[2] === 'flag';
  arrowHolder.visible = !!show && Math.hypot(T[0] - px, T[1] - pz) > 10;
  if (show) {
    const gy = groundY(T[0], T[1]);
    ring.position.set(T[0], gy + 0.3, T[1]); beam.position.set(T[0], gy + 15, T[1]); ring.scale.setScalar((T[2] === 'gate' ? 0.9 : 1) * (1 + Math.sin(performance.now() / 250) * 0.06));
    flag.position.set(T[0], groundY(T[0], T[1]), T[1]); flag.children[1].rotation.y = Math.sin(performance.now() / 300) * 0.3;
    arrowHolder.position.set(px, (P.mode === 'van' ? 4.6 : P.y + 3.2), pz); arrowHolder.rotation.y = Math.atan2(T[0] - px, T[1] - pz);
  }
  for (const n of Object.values(NPCS)) if (n.mark.visible) n.mark.position.y = groundY(n.x, n.z) + 3.1 + Math.sin(performance.now() / 300) * 0.15;
}
function update(dt) {
  for (let i = timers.length - 1; i >= 0; i--) { if ((timers[i].t -= dt) <= 0) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
  if (G.paused) return;
  if (P.mode === 'climb') {
    CL.x += CL.dir * dt * (0.7 + G.level * 0.12); if (CL.x > 1) { CL.x = 1; CL.dir = -1; } if (CL.x < 0) { CL.x = 0; CL.dir = 1; }
    $('cMark').style.left = CL.x * 100 + '%';
    philClimb.position.y = CL.holds * 1.6; philClimb.position.z = places.rock.z - CL.holds * 0.5;
    const a = philClimb.userData.arms; a[0].rotation.z = Math.PI * 0.9 + Math.sin(performance.now() / 200) * 0.2; a[1].rotation.z = -Math.PI * 0.9 - Math.sin(performance.now() / 200) * 0.2;
    if (G.mission?.steps[G.step].time) { G.time -= dt; }
    hud(); return;
  }
  if (G.mode === 'arrive') { G.arriveT += dt; }
  const { fwd } = drive(dt);
  G.bumpCd -= dt;
  carVertical(dt, fwd); van.position.set(car.x, car.y, car.z); van.rotation.y = car.h;
  van.userData.body.rotation.z = lerp(van.userData.body.rotation.z, -car.steer * clamp(fwd / 25, -1, 1) * 0.08, dt * 6);
  van.userData.body.rotation.x = lerp(van.userData.body.rotation.x, car.air ? -0.12 : car.onRamp ? -Math.atan2(car.onRamp.h, car.onRamp.len) : (P.mode === 'van' && keys.brake ? 0.04 : P.mode === 'van' && keys.gas ? -0.025 : 0), dt * 8);
  for (const [i, w] of van.userData.wheels.entries()) { w.children[0].rotation.x += fwd * dt / 0.48; if (i < 2) w.rotation.y = car.steer * 0.45; }
  if (engine) { engine.frequency.value = 55 + Math.abs(fwd) * 5; engGain.gain.value = (P.mode === 'van' ? 0.03 : 0.012) + Math.min(0.04, Math.abs(fwd) / 600); }
  if (P.mode === 'foot' || P.mode === 'bike' || P.mode === 'blades') { moveFoot(dt); poseFoot(dt); }
  else if (P.mode === 'board') { moveBoard(dt); poseFoot(dt); }
  if (G.mode === 'town') townUpdate(dt);
  else if (G.mode === 'road') { radioSong('road'); roadUpdate(dt); flag.visible = ring.visible = beam.visible = arrowHolder.visible = false; prompt(''); }
  if (pip.visible) { const a = pip.userData.arms[1]; a.rotation.z = Math.PI * 0.85 + Math.sin(performance.now() / 160) * 0.3; }
  for (const d of dests) if (d.visible && d.userData.sea) d.userData.sea.position.y = Math.sin(performance.now() / 700) * 0.15;
  if (G.msgT > 0) { G.msgT -= dt; if (G.msgT <= 0) $('msg').style.opacity = 0; }
  hud();
}
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  update(car.air ? dt * 0.4 : dt);
  let back, look, rate = 0.002;
  if (P.mode === 'climb') {
    const p = places.rock; back = new THREE.Vector3(p.x + 8, 5 + CL.holds, p.z + 12); look = new THREE.Vector3(p.x, 2 + CL.holds * 1.6, p.z);
  } else if (G.mode === 'arrive') {
    const d = dests[G.leg], c = d.userData.cam, a = G.arriveT * 0.25; rate = 0.3;
    back = new THREE.Vector3(d.position.x + c[0] + Math.sin(a) * 25, c[1] + 6, d.position.z + c[2] - 20 + Math.cos(a) * 10); look = new THREE.Vector3(d.position.x, 12, d.position.z + 60);
  } else if (P.mode === 'van') {
    back = new THREE.Vector3(car.x - Math.sin(car.h) * 10, 5.2 + car.y * 0.7, car.z - Math.cos(car.h) * 10);
    look = new THREE.Vector3(car.x + Math.sin(car.h) * 4, 1.6 + car.y, car.z + Math.cos(car.h) * 4);
  } else {
    const dist = P.mode === 'board' ? 8 : P.mode === 'bike' ? 7 : 5.5, up = P.mode === 'board' ? 4 : 2.8;
    back = new THREE.Vector3(P.x - Math.sin(P.h) * dist, P.y + up, P.z - Math.cos(P.h) * dist);
    back.y = Math.max(back.y, groundY(back.x, back.z) + 1.5);
    look = new THREE.Vector3(P.x + Math.sin(P.h) * 3, P.y + 1.4, P.z + Math.cos(P.h) * 3);
  }
  if (camSnap || camPos.distanceTo(back) > 300) { camPos.copy(back); camLook.copy(look); camSnap = false; }
  camPos.lerp(back, 1 - Math.pow(rate, dt));
  camera.position.copy(camPos);
  camLook.lerp(look, 1 - Math.pow(0.0005, dt));
  camera.lookAt(camLook);
  const fx = G.mode === 'arrive' ? dests[G.leg].position.x : (P.mode === 'van' ? car.x : P.x), fz = G.mode === 'arrive' ? dests[G.leg].position.z + 40 : (P.mode === 'van' ? car.z : P.z);
  sun.position.set(fx + 60, 110 + (P.mode === 'van' ? 0 : P.y), fz + 40); sun.target.position.set(fx, P.mode === 'van' ? 0 : P.y, fz);
  renderer.render(scene, camera);
}
// ================================================================== EXTRAS: saving, smash + coins, Hit & Run, paint job, cards, stunt jumps, radio
const SAVE_KEY = 'seaslime3d-v1';
const X = { cards: new Set(), stunts: new Set(), radio: 0, paint: 0, smashN: 0, saveT: 0, paintCd: 0 };
function saveGame() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(saveData())); } catch (e) { }
}
function loadGame() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (!d) return false;
    Object.assign(G, { cash: d.cash | 0, done: d.done | 0, level: d.level | 0, leg: d.leg | 0, vans: Math.max(0, d.vans ?? 3), best: d.best | 0 });
    (d.doneM || []).forEach(k => doneM.add(k)); (d.cards || []).forEach(c => X.cards.add(c)); (d.stunts || []).forEach(c => X.stunts.add(c));
    X.radio = (d.radio | 0) % 9; X.musicOff = !!d.musicOff;
    X.jobVer = d.jobVer || {}; X.own = d.own || ['transit']; X.veh = d.veh || 'transit'; X.up = Object.assign({ eng: 0, tyres: 0, nitro: 0, bars: 0 }, d.up || {}); X.gear = d.gear || []; X.fines = d.fines | 0;
    for (const k of [...doneM]) if ((X.jobVer[k] || 1) < (JOB_VER[k] || 1)) doneM.delete(k);   // changed jobs come back as new X.paint = d.paint | 0; return true;
  } catch (e) { return false; }
}
function saveData() { return { cash: G.cash, done: G.done, level: G.level, leg: G.leg, vans: G.vans, best: G.best, doneM: [...doneM], cards: [...X.cards], stunts: [...X.stunts], radio: X.radio, paint: X.paint, musicOff: !!X.musicOff, jobVer: X.jobVer, own: X.own, veh: X.veh, up: X.up, gear: X.gear, fines: X.fines || 0 }; }
// save codes: copy progress to another device, or back it up
function sum(str) { let h = 7; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return (h % 1296).toString(36).toUpperCase().padStart(2, '0'); }
function makeCode() { const d = saveData(), a = [d.cash, d.done, d.level, d.leg, d.vans, d.best, d.doneM.join('.'), d.cards.join('.'), d.stunts.join('.'), d.radio, d.paint].join('~'); const b = btoa(a).replace(/=+$/, ''); return 'SLIME-' + b + '-' + sum(b); }
function readCode(code) {
  const m = code.trim().replace(/\s+/g, '').match(/^SLIME-([A-Za-z0-9+/]+)-([0-9A-Z]{2})$/i); if (!m || sum(m[1]) !== m[2].toUpperCase()) return null;
  try { const p = atob(m[1]).split('~'); if (p.length !== 11) return null; const L = t => t ? t.split('.').filter(Boolean) : [];
    return { cash: +p[0], done: +p[1], level: +p[2], leg: +p[3], vans: +p[4], best: +p[5], doneM: L(p[6]), cards: L(p[7]).map(Number), stunts: L(p[8]).map(Number), radio: +p[9], paint: +p[10] }; } catch (e) { return null; }
}
try { navigator.storage?.persist?.(); } catch (e) { }
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }

// ---- van paint (Gaz's paint job)
const PAINTS = ['#f2c230', '#e63946', '#2a9d8f', '#7b2cbf', '#f4a261', '#4895ef', '#f1f1f1'];
function applyPaint() { vanPaint.color.set(PAINTS[X.paint % PAINTS.length]); }

// ---- smashable bins, crates and cones along the kerbs; they burst into coins
const smash = [], coins = [];
const coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16), coinMat = mat('#ffd23f', { metalness: 0.8, roughness: 0.25, emissive: '#7a5a00', emissiveIntensity: 0.4 });
function addSmash(kind, x, z) {
  const o = new THREE.Group();
  if (kind === 'bin') { o.add(at(cyl(0.45, 0.38, 1.1, '#2d6a4f', 14), 0, 0.55, 0)); o.add(at(cyl(0.5, 0.5, 0.12, '#1b4332', 14), 0, 1.16, 0)); }
  else if (kind === 'crate') { o.add(at(box(1.1, 1.1, 1.1, '#b07d48', 0.06), 0, 0.55, 0)); o.add(at(box(1.14, 0.12, 1.14, '#7a5230', 0.03), 0, 0.55, 0)); }
  else if (kind === 'fence') { for (const dx of [-0.9, 0, 0.9]) o.add(at(box(0.12, 1, 0.12, '#f1f1f1', 0.03), dx, 0.5, 0)); o.add(at(box(2, 0.14, 0.06, '#d62828', 0.03), 0, 0.75, 0)); o.add(at(box(2, 0.14, 0.06, '#f1f1f1', 0.03), 0, 0.45, 0)); }
  else { const c = shadowed(new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 12), mat('#f77f00'))); c.position.y = 0.45; o.add(c); o.add(at(cyl(0.36, 0.3, 0.1, '#fff', 12), 0, 0.5, 0)); }
  o.position.set(x, 0, z); scene.add(o); smash.push({ kind, x, z, o, down: false, t: 0, vx: 0, vz: 0, vy: 0, y: 0, spin: 0 });
}
{
  const KINDS = ['bin', 'crate', 'cone', 'fence', 'bin', 'cone'];
  let n = 0;
  for (const r of ROADS) for (let t = -165; t < 165; t += 9) {
    if (ROADS.some(q => Math.abs(q - t) < 10) || Math.random() < 0.55) continue;
    const side = Math.random() < 0.5 ? -1 : 1, k = KINDS[n++ % KINDS.length], off = r + side * 5.4;
    if (Math.random() < 0.5) addSmash(k, off, t); else addSmash(k, t, off);
  }
}
function spawnCoins(x, z, n, vx, vz) {
  for (let i = 0; i < n; i++) {
    let c = coins.find(c => !c.on);
    if (!c) { const m = new THREE.Mesh(coinGeo, coinMat); m.rotation.x = Math.PI / 2; scene.add(m); c = { m }; coins.push(c); }
    const a = rand(0, Math.PI * 2), s = rand(2, 5);
    Object.assign(c, { on: true, x, z, y: 1, vx: vx * 0.3 + Math.cos(a) * s, vz: vz * 0.3 + Math.sin(a) * s, vy: rand(5, 8), t: 0 }); c.m.visible = true;
  }
}
function smashUpdate(dt, px, pz) {
  const inVan = P.mode === 'van', sp = inVan ? Math.hypot(car.vx, car.vz) : Math.abs(P.v);
  for (const s of smash) {
    if (!s.down) {
      if (sp > (inVan ? 6 : 5) && Math.hypot(s.x - px, s.z - pz) < (inVan ? 2.3 : 1.1) && (inVan || P.y < 0.5)) {
        const vx = inVan ? car.vx : Math.sin(P.h) * P.v, vz = inVan ? car.vz : Math.cos(P.h) * P.v;
        Object.assign(s, { down: true, t: 0, vx: vx * 0.8 + rand(-2, 2), vz: vz * 0.8 + rand(-2, 2), vy: rand(4, 7), y: 0, spin: rand(-8, 8) });
        spawnCoins(s.x, s.z, s.kind === 'crate' ? 6 : 3, vx, vz); sfx('smash');
        if (inVan) {
          if (!X.up.bars) { car.vx *= 0.92; car.vz *= 0.92; } X.smashN++;
          if (X.smashN % 4 === 0) { G.heat = Math.min(5, G.heat + 1); G.heatT = 0; say('HIT & RUN  ★' + G.heat, 1.2); }
          else if (G.msgT <= 0.3) say(['SMASH', 'CRUNCH', 'UNCALIBRATED', 'OOPS', 'WHOOPS'][X.smashN % 5], 0.6);
        }
      }
      continue;
    }
    s.t += dt;
    if (s.t < 3) { s.vy -= 20 * dt; s.x += s.vx * dt; s.z += s.vz * dt; s.y = Math.max(0, s.y + s.vy * dt); if (s.y === 0) { s.vx *= 0.9; s.vz *= 0.9; s.vy = Math.abs(s.vy) > 2 ? -s.vy * 0.3 : 0; } s.o.position.set(s.x, s.y, s.z); s.o.rotation.z += s.spin * dt * (s.y > 0 ? 1 : 0); s.o.rotation.x = Math.min(Math.PI / 2, s.o.rotation.x + dt * 3); }
    if (s.t > 45) {
      // put it back where it was once you're away from it
      const [hx, hz] = s.o.userData.home; if (Math.hypot(hx - px, hz - pz) > 40) { Object.assign(s, { x: hx, z: hz, down: false }); s.o.position.set(hx, 0, hz); s.o.rotation.set(0, 0, 0); }
    }
  }
  for (const c of coins) {
    if (!c.on) continue;
    c.t += dt; c.vy -= 20 * dt; c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
    if (c.y < 0.35) { c.y = 0.35; c.vy = Math.abs(c.vy) > 2 ? -c.vy * 0.4 : 0; c.vx *= 0.85; c.vz *= 0.85; }
    c.m.position.set(c.x, c.y, c.z); c.m.rotation.z += dt * 6;
    if (c.t > 0.35 && Math.hypot(c.x - px, c.z - pz) < (inVan ? 3 : 1.6)) { c.on = false; c.m.visible = false; G.cash += 5; tone(1320, 0.05, 'square', 0.04); }
    else if (c.t > 14) { c.on = false; c.m.visible = false; }
  }
}
for (const s of smash) s.o.userData.home = [s.x, s.z];

// ---- Hit & Run meter: shows how close the next star is
function hrMeter() { const f = G.mode === 'road' ? 0 : (X.smashN % 4) / 4; $('hrfill').style.width = (f * 100) + '%'; }

// ---- Sea Slime cards: 7 hidden round the map
const CARDS = [
  ['UNEVOLVED', 'Still a sea slime. Evolution pending.'],
  ['UNCALIBRATED', 'Can’t tell the van’s parked on a slope.'],
  ['LAMPPOST SLAYER', 'Spain. One sneeze. Never forget.'],
  ['TEXT BACK', 'Read 3 days ago. Reply loading…'],
  ['CRAG RAT', 'Chalk on everything except his hands.'],
  ['POWDER HOUND', 'Face first into the powder, every time.'],
  ['VAN MAN', 'Lives in a van. Smells like a van.']
];
const cardSpots = [];
function cardSpot(x, z) {
  for (let k = 0; k < 4; k++) for (const c of colliders) { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) < c.hx + 1.5 && Math.abs(dz) < c.hz + 1.5) { if (c.hx - Math.abs(dx) < c.hz - Math.abs(dz)) x = c.x + Math.sign(dx || 1) * (c.hx + 2.5); else z = c.z + Math.sign(dz || 1) * (c.hz + 2.5); } }
  return [x, z];
}
function makeCards() {
  const spots = [
    [SK.x - 13, SK.z - 13], [places.garage.x + 9, places.garage.z - 4], [places.camp.x + 9, places.camp.z + 7], [places.crag.x - 9, places.crag.z + 9],
    [MX - 38, 205], [places.top.x + 18, places.top.z - 4], [-172, -172]
  ];
  spots.forEach(([x, z], i) => {
    if (i !== 0 && i !== 5) [x, z] = cardSpot(x, z);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 360; const c2 = cv.getContext('2d');
    c2.fillStyle = '#1d3557'; c2.fillRect(0, 0, 256, 360); c2.fillStyle = '#ffd23f'; c2.fillRect(12, 12, 232, 336); c2.fillStyle = '#1d3557';
    c2.textAlign = 'center'; c2.font = 'bold 40px sans-serif'; c2.fillText('SEA SLIME', 128, 70); c2.font = 'bold 150px sans-serif'; c2.fillText('★', 128, 230); c2.font = 'bold 44px sans-serif'; c2.fillText((i + 1) + ' / 7', 128, 320);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.55), new THREE.MeshStandardMaterial({ map: tx, side: THREE.DoubleSide, emissive: '#ffd23f', emissiveIntensity: 0.25, emissiveMap: tx })); const y = groundY(x, z) + 1.4; m.position.set(x, y, z); scene.add(m);
    const glow = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.2, 24), mat('#ffd23f', { emissive: '#ffd23f', emissiveIntensity: 1, side: THREE.DoubleSide })); glow.rotation.x = -Math.PI / 2; glow.position.set(x, groundY(x, z) + 0.05, z); scene.add(glow);
    cardSpots.push({ i, x, z, y, m, glow }); if (X.cards.has(i)) m.visible = glow.visible = false;
  });
}
function cardsUpdate(dt, px, pz, py) {
  for (const c of cardSpots) {
    if (X.cards.has(c.i)) continue;
    c.m.rotation.y += dt * 2; c.m.position.y = c.y + Math.sin(performance.now() / 400 + c.i) * 0.2;
    if (Math.hypot(c.x - px, c.z - pz) < (P.mode === 'van' ? 3.2 : 1.8) && Math.abs((P.mode === 'van' ? 0 : py) - (c.y - 1.4)) < 2.5) {
      X.cards.add(c.i); c.m.visible = c.glow.visible = false; sfx('ok'); saveGame();
      const all = X.cards.size === CARDS.length; if (all) G.cash += 1000;
      showScene(`CARD ${X.cards.size}/7 — ${CARDS[c.i][0]}`, CARDS[c.i][1] + (all ? '  All 7 found! +£1000' : ''), null, 'Nice');
    }
  }
}

// ---- stunt jumps: ramps on the streets, slow-mo in the air
const RAMPS = [
  { x: 30, z: -64, dx: 0, dz: 1 }, { x: -90, z: 66, dx: 0, dz: -1 }, { x: -64, z: 90, dx: 1, dz: 0 }, { x: 70, z: -90, dx: -1, dz: 0 }, { x: 150, z: 4, dx: 0, dz: 1 }
].map((r, i) => ({ ...r, i, len: 9, h: 2.2, w: 5 }));
function wedgeMesh(len, ht, wd, c) { const t = new THREE.Shape(); t.moveTo(0, 0); t.lineTo(len, 0); t.lineTo(len, ht); t.lineTo(0, 0); const g = new THREE.ExtrudeGeometry(t, { depth: wd, bevelEnabled: false }); g.translate(0, 0, -wd / 2); return shadowed(new THREE.Mesh(g, typeof c === 'string' ? mat(c, { roughness: 0.6 }) : c)); }
const rampTex = (() => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const x = cv.getContext('2d'); x.fillStyle = '#ffd23f'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#222'; for (let i = -64; i < 128; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, 0); x.lineTo(i + 16 - 64, 64); x.lineTo(i - 64, 64); x.fill(); } const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.25, 0.25); t.colorSpace = THREE.SRGBColorSpace; return t; })();
for (const r of RAMPS) {
  const m = wedgeMesh(r.len, r.h, r.w, new THREE.MeshStandardMaterial({ map: rampTex, roughness: 0.6 }));
  m.rotation.y = Math.atan2(-r.dz, r.dx); m.position.set(r.x, 0, r.z); world.add(m);
}
function rampH(x, z) {
  for (const r of RAMPS) { const u = (x - r.x) * r.dx + (z - r.z) * r.dz, v = (x - r.x) * -r.dz + (z - r.z) * r.dx; if (u >= 0 && u <= r.len && Math.abs(v) <= r.w / 2) return [r.h * u / r.len, r]; }
  return [0, null];
}
car.y = 0; car.vy = 0; car.air = false; car.airT = 0;
function carVertical(dt, fwd) {
  if (G.mode !== 'town') { car.y = 0; car.air = false; return; }
  const [gh, r] = rampH(car.x, car.z);
  if (!car.air) {
    if (car.onRamp && !r && car.y > 1 && fwd > 10) { car.air = true; car.airT = 0; car.vy = fwd * car.onRamp.h / car.onRamp.len * 1.15 + 3; car.jumpR = car.onRamp; say('STUNT JUMP!', 1); }
    else car.y = gh;
    car.onRamp = r;
  } else {
    car.airT += dt; car.vy -= 22 * dt; car.y += car.vy * dt;
    if (car.y <= gh) {
      car.y = gh; car.air = false; sfx('bump'); G.stuntN = (G.stuntN || 0) + 1;
      const pay = Math.round(car.airT * 40) * 5, uniq = !X.stunts.has(car.jumpR.i);
      if (uniq) X.stunts.add(car.jumpR.i);
      G.cash += pay + (uniq ? 250 : 0); say(uniq ? `UNIQUE STUNT! +£${pay + 250}  (${X.stunts.size}/${RAMPS.length})` : `STUNT +£${pay}`, 2); saveGame();
    }
  }
}

// ---- van radio
// game music, or real live UK stations. Each station has known stream addresses to try in order,
// then a lookup on radio-browser.info as a last resort. BBC streams are HLS (.m3u8): played natively where the
// browser can, otherwise through hls.js.
const BBC = id => [`https://as-hls-ww-live.akamaized.net/pool_01505109/live/ww/${id}/${id}.isml/${id}-audio%3d96000.norewind.m3u8`,
  `https://as-hls-uk-live.akamaized.net/pool_01505109/live/uk/${id}/${id}.isml/${id}-audio%3d96000.norewind.m3u8`, `https://lstn.lv/bbc.m3u8?station=${id}&bitrate=96000`];
const GLOBAL = (...ids) => ids.map(i => 'https://media-ssl.musicradio.com/' + i);
const STATIONS = [
  { name: 'GAME MUSIC' },
  { name: 'BBC RADIO 1', urls: BBC('bbc_radio_one'), q: 'BBC Radio 1' },
  { name: 'CAPITAL', urls: GLOBAL('CapitalMP3', 'Capital'), q: 'Capital London' },
  { name: 'CAPITAL XTRA', urls: GLOBAL('CapitalXTRANationalMP3', 'CapitalXTRANational'), q: 'Capital XTRA' },
  { name: 'KISS', urls: ['https://stream-kiss.planetradio.co.uk/kissnational.mp3', 'https://stream-mz.planetradio.co.uk/kissnational.mp3'], q: 'KISS UK' },
  { name: 'HEART', urls: GLOBAL('HeartUKMP3', 'HeartUK', 'HeartLondonMP3'), q: 'Heart UK' },
  { name: 'RADIO X', urls: GLOBAL('RadioXUKMP3', 'RadioXUK'), q: 'Radio X' },
  { name: 'BBC RADIO 2', urls: BBC('bbc_radio_two'), q: 'BBC Radio 2' },
  { name: 'RADIO OFF' }
];
const liveAudio = new Audio(); liveAudio.preload = 'none'; liveAudio.volume = 0.85;
const goodUrl = {};          // the address that last worked for each station
let hlsLib = null, hlsInst = null;
function loadHls() {
  if (hlsLib) return hlsLib;
  hlsLib = new Promise(res => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js'; sc.onload = () => res(window.Hls); sc.onerror = () => res(null); document.head.appendChild(sc); });
  return hlsLib;
}
async function lookupUrls(q) {
  for (const host of ['de1.api.radio-browser.info', 'nl1.api.radio-browser.info', 'at1.api.radio-browser.info']) {
    try {
      const r = await fetch(`https://${host}/json/stations/search?name=${encodeURIComponent(q)}&hidebroken=true&order=clickcount&reverse=true&limit=10`);
      return (await r.json()).map(x => x.url_resolved).filter(u => /^https:/.test(u || '') && !/\.pls|\.m3u(\?|$)/i.test(u));
    } catch (e) { }
  }
  return [];
}
// try one address; resolves true once sound is actually playing
function tryUrl(url, tok) {
  return new Promise(async res => {
    if (hlsInst) { hlsInst.destroy(); hlsInst = null; }
    let done = false; const fin = ok => { if (done) return; done = true; clearTimeout(to); liveAudio.removeEventListener('playing', onP); liveAudio.removeEventListener('error', onE); res(ok); };
    const onP = () => fin(true), onE = () => fin(false), to = setTimeout(() => fin(false), 9000);
    liveAudio.addEventListener('playing', onP); liveAudio.addEventListener('error', onE);
    const isHls = /\.m3u8/i.test(url);
    if (isHls && !liveAudio.canPlayType('application/vnd.apple.mpegurl')) {
      const Hls = await loadHls(); if (!Hls || !Hls.isSupported() || tok !== radioToken) return fin(false);
      hlsInst = new Hls(); hlsInst.on(Hls.Events.ERROR, (e, d) => { if (d.fatal) fin(false); }); hlsInst.loadSource(url); hlsInst.attachMedia(liveAudio);
    } else { liveAudio.src = url; }
    liveAudio.play().catch(err => { if (err?.name === 'NotAllowedError') { say('📻 TAP THE RADIO AGAIN', 1.2); fin(false); } });
  });
}
let radioToken = 0, liveNow = '';
const radioLog = []; function rlog(t) { radioLog.push(t); if (radioLog.length > 12) radioLog.shift(); }
async function radioApply() {
  const st = STATIONS[X.radio % STATIONS.length], tok = ++radioToken;
  $('radio').textContent = '📻 ' + st.name;
  const live = !!st.urls && P.mode === 'van' && G.mode !== 'arrive';
  if (!live) { liveAudio.pause(); return; }
  if (liveNow === st.name && !liveAudio.paused) return;
  liveAudio.pause(); liveNow = '';
  say('📻 TUNING IN…', 1);
  const list = [...new Set([goodUrl[st.name], ...st.urls].filter(Boolean))];
  for (let pass = 0; pass < 2; pass++) {
    for (const u of list) {
      if (tok !== radioToken) return;
      const ok = await tryUrl(u, tok); rlog(`${ok ? 'OK  ' : 'FAIL'} ${st.name}: ${u.replace(/^https:\/\//, '').slice(0, 60)}${ok ? '' : ' (' + (liveAudio.error ? 'error ' + liveAudio.error.code : 'no sound in 9s') + ')'}`);
      if (ok) { if (tok !== radioToken) { liveAudio.pause(); return; } goodUrl[st.name] = u; liveNow = st.name; say('📻 ' + st.name, 1.4); return; }
    }
    if (pass === 0) { const more = await lookupUrls(st.q); rlog(`lookup ${st.q}: ${more.length} found`); list.length = 0; list.push(...more.filter(u => !st.urls.includes(u)).slice(0, 4)); }
  }
  if (tok === radioToken) say('📻 CAN’T REACH ' + st.name, 1.8);
}
liveAudio.addEventListener('error', () => { if (liveNow) { const n = liveNow; liveNow = ''; delete goodUrl[n]; say('📻 SIGNAL LOST — RETUNING', 1.5); radioApply(); } });
function musicToggle() { X.musicOff = !X.musicOff; $('musicB').textContent = X.musicOff ? '🔇' : '🎵'; say(X.musicOff ? 'GAME MUSIC OFF (RADIO STILL WORKS)' : 'GAME MUSIC ON', 1.4); saveGame(); }
function radioNext() { X.radio = (X.radio + 1) % STATIONS.length; const st = STATIONS[X.radio]; say('📻 ' + st.name + (st.urls && P.mode !== 'van' ? ' (plays in the van)' : ''), 1.4); radioApply(); saveGame(); }
let lastRadioMode = '';
function radioSong(auto) {
  const st = STATIONS[X.radio % STATIONS.length], key = P.mode + G.mode;
  if (key !== lastRadioMode) { lastRadioMode = key; radioApply(); }   // radio on when you get in the van, off when you get out
  if (P.mode !== 'van' || !X.radio) return auto;
  return 'silence';
}

// ---- paint job at Gaz's garage: lose the cops
function paintUpdate(dt) {
  X.paintCd -= dt;
  const st = G.mission?.steps[G.step];
  if (P.mode !== 'van' || st?.garage || X.paintCd > 0) return;
  if (Math.hypot(car.x - places.garage.x, car.z - places.garage.z) < 4 && Math.hypot(car.vx, car.vz) < 4) {
    if (!G.heat && !cop.on) return;
    if (G.cash < 100) { say('PAINT JOB IS £100'); X.paintCd = 2; return; }
    G.cash -= 100; G.heat = 0; X.smashN = 0; cop.on = false; cop.obj.visible = false; X.paint++; applyPaint(); X.paintCd = 4;
    sfx('ok'); say('PAINT JOB -£100 — COPS LOST', 2.2); saveGame();
  }
}
// ---- police radar: where the cop is, and how close you are to losing them
const chaseC = document.createElement('canvas'); chaseC.id = 'chase'; chaseC.width = 200; chaseC.height = 236; document.body.appendChild(chaseC);
const cx2 = chaseC.getContext('2d');
function chaseHud() {
  const show = G.mode === 'town' && (G.heat > 0 || cop.on) && !MG.on;
  chaseC.style.display = show ? 'block' : 'none'; if (!show) return;
  const c = cx2, R = 80, CX = 100, CY = 100, inVan = P.mode === 'van', px = inVan ? car.x : P.x, pz = inVan ? car.z : P.z, h = inVan ? car.h : P.h;
  const d = cop.on ? Math.hypot(cop.x - px, cop.z - pz) : 999, seen = d < 60, frac = seen ? 0 : clamp(G.heatT / 8, 0, 1);
  c.clearRect(0, 0, 200, 236);
  c.fillStyle = seen ? 'rgba(120,10,20,0.55)' : 'rgba(10,30,20,0.55)'; c.beginPath(); c.arc(CX, CY, R, 0, 7); c.fill();
  c.strokeStyle = '#ffffff55'; c.lineWidth = 2; c.setLineDash([6, 6]); c.beginPath(); c.arc(CX, CY, R * 0.6, 0, 7); c.stroke(); c.setLineDash([]);   // 60 m: inside this they can see you
  // escape progress round the edge
  c.strokeStyle = '#ffffff33'; c.lineWidth = 10; c.beginPath(); c.arc(CX, CY, R + 8, 0, 7); c.stroke();
  if (frac > 0) { c.strokeStyle = '#7bd389'; c.beginPath(); c.arc(CX, CY, R + 8, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); c.stroke(); }
  // you, pointing up
  c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(CX, CY - 10); c.lineTo(CX - 7, CY + 7); c.lineTo(CX + 7, CY + 7); c.fill();
  if (cop.on) {
    const dx = cop.x - px, dz = cop.z - pz, f = dx * Math.sin(h) + dz * Math.cos(h), r = -dx * Math.cos(h) + dz * Math.sin(h), sc = (R * 0.6) / 60;
    let sx = r * sc, sy = -f * sc; const m = Math.hypot(sx, sy); if (m > R - 6) { sx *= (R - 6) / m; sy *= (R - 6) / m; }
    const blink = Math.sin(performance.now() / 90) > 0; c.fillStyle = blink ? '#ff3b3b' : '#3b7bff'; c.beginPath(); c.arc(CX + sx, CY + sy, 8, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
  }
  c.textAlign = 'center'; c.font = '800 20px system-ui,sans-serif'; c.fillStyle = seen ? '#ff6b6b' : '#7bd389';
  c.fillText(seen ? 'SPOTTED!' : cop.on ? 'LOSING THEM' : 'HIDING', CX, 212);
  c.font = '700 15px system-ui,sans-serif'; c.fillStyle = '#fff'; c.fillText(seen ? `${Math.round(d)} m behind` : `${G.heat}★ · ${Math.round(frac * 100)}% to next star off`, CX, 231);
}
function extrasUpdate(dt) {
  const px = P.mode === 'van' ? car.x : P.x, pz = P.mode === 'van' ? car.z : P.z;
  smashUpdate(dt, px, pz); puffUpdate(dt); cardsUpdate(dt, px, pz, P.y); chaseHud(); paintUpdate(dt); hrMeter();
  $('cards').textContent = `🃏 ${X.cards.size}/7   ⤴ ${X.stunts.size}/${RAMPS.length}`;
  X.saveT += dt; if (X.saveT > 15) { X.saveT = 0; saveGame(); }
}

// ================================================================== BATCH A: job versions, busted + fines, Gaz's shop + vehicles, road race
// ---- job versions: bump a number here when a job changes, and players who'd done it get it back as new
const JOB_VER = { skate: 2 };
X.jobVer = {};
function markDone(k) { doneM.add(k); X.jobVer[k] = JOB_VER[k] || 1; }

// ---- busted: the cops catch you (in the van or on foot) and fine you
function busted() {
  const fine = Math.min(G.cash, 100 + 75 * G.heat);
  G.cash -= fine; G.heat = 0; X.smashN = 0; cop.on = false; cop.obj.visible = false; cop.cool = 20; sfx('bust');
  X.fines = (X.fines || 0) + fine; saveGame();
  const lines = ['Uncalibrated driving in a built-up area.', 'Still unevolved. The officer was not impressed.', 'Failing to notice a police car behind you for two miles.', 'Sea Slime behaviour.'];
  showScene('BUSTED', `Fined £${fine}. “${lines[Math.floor(Math.random() * lines.length)]}”`, null, 'Pay up');
}

// ---- Gaz's shop: vehicles, upgrades, paint, gear
const VEH = {
  transit: { name: 'Phil’s yellow van', price: 0, top: 0, acc: 1, grip: 1, tough: 1, off: 0, desc: 'The classic. Bike on the back, smells of chalk.' },
  camper: { name: 'Pop-top camper', price: 1200, top: 3, acc: 1.1, grip: 1.05, tough: 1, off: 0, desc: 'Two-tone retro camper with a pop-top roof. A bit quicker.' },
  sprinter: { name: 'High-roof Sprinter', price: 1800, top: 4, acc: 1.05, grip: 0.95, tough: 1.6, off: 0, desc: 'Big, long and heavy. Shrugs off crashes.' },
  pickup: { name: '4x4 pickup', price: 2500, top: 5, acc: 1.15, grip: 1.05, tough: 1.4, off: 1, desc: 'Big wheels, light bar. Full speed on grass.' },
  rally: { name: 'Rally estate', price: 4000, top: 10, acc: 1.3, grip: 1.3, tough: 1, off: 0.5, desc: 'Low, fast, grippy. Number 7. Sends it.' }
};
const UPG = {
  eng: { name: 'Engine tune', max: 3, price: [400, 800, 1500], desc: '+3 top speed per level' },
  tyres: { name: 'Grippy tyres', max: 1, price: [500], desc: 'Turns sharper, less sliding' },
  nitro: { name: 'Nitro', max: 1, price: [700], desc: 'Boost (B) is much stronger' },
  bars: { name: 'Bull bars', max: 1, price: [600], desc: 'Smash through bins without slowing, softer crashes' }
};
const GEAR = {
  blades: { name: 'Pro skates', price: 400, desc: 'Faster on the blades' },
  bike: { name: 'Carbon DH bike', price: 600, desc: 'Faster downhill, better brakes' },
  board: { name: 'Pro snowboard', price: 500, desc: 'Sharper turns in the slalom' },
  chalk: { name: 'Magic chalk', price: 300, desc: 'Bigger target box when climbing' }
};
X.own = ['transit']; X.veh = 'transit'; X.up = { eng: 0, tyres: 0, nitro: 0, bars: 0 }; X.gear = [];
function vstat() { const v = VEH[X.veh] || VEH.transit; return { top: v.top + X.up.eng * 3, acc: v.acc, grip: v.grip * (X.up.tyres ? 1.15 : 1), tough: v.tough * (X.up.bars ? 1.5 : 1), off: v.off, nitro: X.up.nitro ? 1.65 : 1.4 }; }
function hasGear(k) { return X.gear.includes(k); }

// vehicle bodies: the original van's panels become one "shell"; the others are built here and swapped in
const shells = {};
{
  const body = van.userData.body, keep = new Set([philDriver, van.userData.rackBike, pipSeat]);
  const sT = new THREE.Group(); [...body.children].filter(c => !keep.has(c)).forEach(c => sT.add(c)); body.add(sT); shells.transit = sT;
  const P = vanPaint, W = '#f4f1e8', D = '#2a2d33';
  const lamp = (g, x, y, z, r = 0.17) => { const h = ball(r, '#fffbe6', { emissive: '#fff2b3', emissiveIntensity: 0.8 }); h.position.set(x, y, z); g.add(h); };
  const win = (g, w, h, d, x, y, z, rx = 0) => { const m = box(w, h, d, glass, 0.04); m.position.set(x, y, z); m.rotation.x = rx; g.add(m); };
  { // camper: paint below, cream above, V on the nose, pop-top
    const g = new THREE.Group();
    g.add(at(box(2.05, 1.05, 4.5, P, 0.35), 0, 1.05, 0)); g.add(at(box(2.05, 1.0, 4.5, W, 0.4), 0, 2.05, 0));
    const v1 = box(1.1, 0.12, 0.06, W, 0.03); v1.position.set(-0.42, 1.25, 2.27); v1.rotation.z = -0.6; g.add(v1); const v2 = v1.clone(); v2.position.x = 0.42; v2.rotation.z = 0.6; g.add(v2);
    win(g, 1.8, 0.75, 0.1, 0, 2.15, 2.24, -0.08);
    for (const s of [-1, 1]) for (const z of [1.2, 0, -1.2]) win(g, 0.08, 0.6, 0.95, s * 1.04, 2.1, z);
    const top = box(1.9, 0.5, 3.2, W, 0.15); top.position.set(0, 2.75, -0.4); top.rotation.x = 0.1; g.add(top);
    const can = box(1.86, 0.45, 3.1, '#e76f51', 0.05); can.position.set(0, 2.6, -0.4); can.rotation.x = 0.1; g.add(can);
    g.add(at(box(2.1, 0.3, 0.3, '#c0c4c8', 0.1), 0, 0.6, 2.3)); g.add(at(box(2.1, 0.3, 0.3, '#c0c4c8', 0.1), 0, 0.6, -2.3));
    const spare = cyl(0.42, 0.42, 0.2, '#1b1b1b', 18); spare.rotation.x = Math.PI / 2; spare.position.set(0, 1.35, 2.35); g.add(spare);
    for (const s of [-1, 1]) lamp(g, s * 0.72, 1.35, 2.27, 0.2);
    g.visible = false; body.add(g); shells.camper = g;
  }
  { // sprinter: tall and long, ladder on the back
    const g = new THREE.Group();
    g.add(at(box(2.15, 2.55, 5.0, P, 0.3), 0, 1.85, -0.6)); g.add(at(box(2.05, 1.0, 1.3, P, 0.35), 0, 1.0, 2.5));
    win(g, 1.9, 0.9, 0.12, 0, 2.05, 1.88, -0.5);
    for (const s of [-1, 1]) { win(g, 0.08, 0.7, 1.0, s * 1.09, 2.2, 1.3); const st = box(0.06, 0.2, 5.6, '#1d3557', 0.03); st.position.set(s * 1.09, 1.2, -0.3); g.add(st); }
    for (const y of [0.8, 1.3, 1.8, 2.3, 2.8]) { const r = box(0.9, 0.06, 0.06, '#9aa0a6', 0.02); r.position.set(0.3, y, -3.13); g.add(r); }
    for (const x of [-0.15, 0.75]) { const r = box(0.06, 2.6, 0.06, '#9aa0a6', 0.02); r.position.set(x, 1.8, -3.13); g.add(r); }
    g.add(at(box(2.2, 0.35, 0.35, D, 0.12), 0, 0.6, 3.15)); for (const s of [-1, 1]) lamp(g, s * 0.75, 1.15, 3.15);
    g.visible = false; body.add(g); shells.sprinter = g;
  }
  { // pickup: cab, open bed, light bar, bull bar
    const g = new THREE.Group();
    g.add(at(box(2.1, 0.9, 5.0, P, 0.3), 0, 1.25, 0)); g.add(at(box(2.0, 1.0, 2.0, P, 0.35), 0, 2.15, 0.6));
    win(g, 1.8, 0.75, 0.1, 0, 2.2, 1.62, -0.3); for (const s of [-1, 1]) win(g, 0.08, 0.6, 1.5, s * 1.01, 2.2, 0.6);
    g.add(at(box(2.0, 0.12, 2.3, '#333', 0.04), 0, 1.72, -1.35));
    for (const s of [-1, 1]) g.add(at(box(0.1, 0.45, 2.3, P, 0.05), s * 1.0, 1.95, -1.35)); g.add(at(box(2.0, 0.45, 0.1, P, 0.05), 0, 1.95, -2.48));
    const lb = box(1.8, 0.18, 0.25, '#222', 0.06); lb.position.set(0, 2.75, 1.2); g.add(lb); for (let i = -3; i <= 3; i++) lamp(g, i * 0.24, 2.75, 1.34, 0.08);
    const bb = box(2.0, 0.6, 0.12, '#555', 0.05); bb.position.set(0, 1.2, 2.65); g.add(bb); for (const s of [-1, 1]) lamp(g, s * 0.7, 1.45, 2.52);
    g.visible = false; body.add(g); shells.pickup = g;
  }
  { // rally estate: low, white stripes, number 7, spoiler
    const g = new THREE.Group();
    g.add(at(box(1.95, 0.75, 4.6, P, 0.32), 0, 0.95, 0)); g.add(at(box(1.8, 0.7, 2.8, P, 0.3), 0, 1.65, -0.35));
    win(g, 1.6, 0.6, 0.1, 0, 1.7, 1.07, -0.6); win(g, 1.6, 0.5, 0.1, 0, 1.7, -1.78, 0.5); for (const s of [-1, 1]) win(g, 0.08, 0.45, 2.2, s * 0.91, 1.7, -0.35);
    for (const x of [-0.3, 0.3]) g.add(at(box(0.22, 0.02, 4.62, W, 0.01), x, 1.34, 0)), g.add(at(box(0.22, 0.02, 2.82, W, 0.01), x, 2.01, -0.35));
    const sp = box(1.9, 0.08, 0.5, D, 0.03); sp.position.set(0, 2.1, -1.9); g.add(sp);
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const c2 = cv.getContext('2d'); c2.fillStyle = '#fff'; c2.beginPath(); c2.arc(32, 32, 30, 0, 7); c2.fill(); c2.fillStyle = '#111'; c2.font = 'bold 44px sans-serif'; c2.textAlign = 'center'; c2.fillText('7', 32, 48);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshStandardMaterial({ map: tx, transparent: true })); n.position.set(s * 0.985, 1.0, 0.2); n.rotation.y = s * Math.PI / 2; g.add(n); }
    for (const s of [-1, 1]) lamp(g, s * 0.6, 1.05, 2.31), lamp(g, s * 0.25, 1.05, 2.31, 0.13);
    g.visible = false; body.add(g); shells.rally = g;
  }
  // bull bars kit, shown on any vehicle when bought
  const bars = new THREE.Group(); bars.add(at(box(2.0, 0.08, 0.08, '#444', 0.03), 0, 1.35, 0)); for (const x of [-0.8, 0, 0.8]) bars.add(at(box(0.08, 0.8, 0.08, '#444', 0.03), x, 1.0, 0)); bars.visible = false; body.add(bars); shells.bars = bars;
}
const VEH_FIT = { // driver seat, bike rack, wheel size/track, nose position for the bull bars
  transit: { seat: [0.45, 0.55, 1.1], rack: [0, 1.4, -2.75], wr: 0.48, wx: 0.98, wz: [2.2, -1.7], nose: 3.25, lift: 0 },
  camper: { seat: [0.45, 0.6, 1.3], rack: [0, 1.5, -2.55], wr: 0.46, wx: 0.98, wz: [1.6, -1.6], nose: 2.5, lift: 0 },
  sprinter: { seat: [0.45, 0.6, 1.5], rack: [0, 2.6, -1.0], wr: 0.5, wx: 1.0, wz: [2.5, -2.3], nose: 3.35, lift: 0 },
  pickup: { seat: [0.45, 1.05, 0.55], rack: [0, 1.85, -1.4], wr: 0.62, wx: 1.08, wz: [1.8, -1.6], nose: 2.8, lift: 0.25 },
  rally: { seat: [0.4, 0.5, -0.1], rack: [0, 2.15, -0.5], wr: 0.42, wx: 0.95, wz: [1.55, -1.55], nose: 2.45, lift: -0.1 }
};
function equipVehicle() {
  const k = VEH[X.veh] ? X.veh : 'transit', f = VEH_FIT[k];
  for (const n of Object.keys(VEH)) shells[n].visible = n === k;
  shells.bars.visible = !!X.up.bars; shells.bars.position.set(0, f.lift, f.nose);
  philDriver.position.set(...f.seat); pipSeat.position.set(-f.seat[0], f.seat[1], f.seat[2]); van.userData.rackBike.position.set(...f.rack);
  van.userData.body.position.y = f.lift;
  van.userData.wheels.forEach((w, i) => { w.scale.setScalar(f.wr / 0.48); w.position.set((i % 2 ? 1 : -1) * f.wx, f.wr, i < 2 ? f.wz[0] : f.wz[1]); });
}

// shop screen
let shopTab = 'veh';
function openShop() {
  if ($('shop').style.display === 'grid') return; G.paused = true; keys.gas = keys.brake = keys.left = keys.right = false; $('shop').style.display = 'grid'; drawShop(); sfx('ok');
}
function closeShop() { $('shop').style.display = 'none'; G.paused = false; saveGame(); }
function buy(cost, fn) { if (G.cash < cost) { $('shopMsg').textContent = `Not enough cash — need £${cost - G.cash} more.`; sfx('bump'); return; } G.cash -= cost; fn(); sfx('ok'); saveGame(); drawShop(); }
function drawShop() {
  $('shopCash').textContent = `£${G.cash}`;
  document.querySelectorAll('#shop .tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === shopTab));
  const L = $('shopList'); L.innerHTML = ''; $('shopMsg').textContent = '';
  const card = (title, desc, right, onClick, state) => {
    const d = document.createElement('div'); d.className = 'sItem' + (state ? ' ' + state : '');
    d.innerHTML = `<div><b></b><small></small></div><button></button>`; d.querySelector('b').textContent = title; d.querySelector('small').textContent = desc;
    const b = d.querySelector('button'); b.textContent = right; if (onClick) b.onclick = onClick; else b.disabled = true; L.appendChild(d);
  };
  if (shopTab === 'veh') for (const [k, v] of Object.entries(VEH)) {
    const own = X.own.includes(k);
    card(v.name, v.desc, X.veh === k ? 'Driving' : own ? 'Drive it' : `£${v.price}`, X.veh === k ? null : own ? () => { X.veh = k; equipVehicle(); saveGame(); drawShop(); } : () => buy(v.price, () => { X.own.push(k); X.veh = k; equipVehicle(); }), X.veh === k ? 'cur' : '');
  }
  if (shopTab === 'up') for (const [k, u] of Object.entries(UPG)) {
    const lv = X.up[k], maxed = lv >= u.max;
    card(u.name + (u.max > 1 ? `  (${lv}/${u.max})` : ''), u.desc, maxed ? 'Fitted' : `£${u.price[lv]}`, maxed ? null : () => buy(u.price[lv], () => { X.up[k]++; equipVehicle(); }), maxed ? 'cur' : '');
  }
  if (shopTab === 'paint') {
    PAINTS.forEach((c, i) => card(['Sea Slime yellow', 'Chilli red', 'Teal', 'Purple', 'Orange', 'Sky blue', 'White'][i], 'Respray the whole vehicle', X.paint % PAINTS.length === i ? 'Current' : '£150', X.paint % PAINTS.length === i ? null : () => buy(150, () => { X.paint = i; applyPaint(); }), X.paint % PAINTS.length === i ? 'cur' : ''));
    [...L.children].forEach((d, i) => d.querySelector('b').insertAdjacentHTML('afterbegin', `<span class="sw" style="background:${PAINTS[i]}"></span>`));
    if (G.heat || cop.on) card('Emergency respray', 'New colour and the cops lose you', '£100', () => buy(100, () => { X.paint++; applyPaint(); G.heat = 0; X.smashN = 0; cop.on = false; cop.obj.visible = false; }));
  }
  if (shopTab === 'gear') for (const [k, g] of Object.entries(GEAR)) { const own = hasGear(k); card(g.name, g.desc, own ? 'Owned' : `£${g.price}`, own ? null : () => buy(g.price, () => X.gear.push(k)), own ? 'cur' : ''); }
}
document.querySelectorAll('#shop .tabs button').forEach(b => b.addEventListener('click', () => { shopTab = b.dataset.t; drawShop(); }));
$('shopX').addEventListener('click', closeShop);
places.shop = { x: places.garage.x - 9, z: places.garage.z + 4 };
{ // shop counter beside Gaz's garage
  const g = new THREE.Group(); g.position.set(places.shop.x, 0, places.shop.z);
  g.add(at(box(5, 3.2, 3.5, '#f4f1e8', 0.2), 0, 1.6, -1.2)); g.add(at(box(5.4, 0.3, 4.2, '#1d4ed8', 0.1), 0, 3.3, -1.0));
  g.add(at(box(4.2, 1.1, 0.6, '#8a5a34', 0.08), 0, 0.55, 0.9)); const aw = box(5.2, 0.12, 1.6, '#ffd23f', 0.04); aw.position.set(0, 2.9, 1.0); aw.rotation.x = 0.25; g.add(aw);
  const s = sign('GAZ’S SHOP', '#1d4ed8', '#fff', 4.6); s.position.set(0, 3.9, 0.9); g.add(s); world.add(g);
  colliders.push({ x: places.shop.x, z: places.shop.z - 1.2, hx: 2.6, hz: 1.8 });
}
function nearShop() {
  if (G.mode !== 'town' || G.mission?.steps[G.step]?.garage) return false;
  if (P.mode === 'foot') return near(places.shop.x, places.shop.z + 2, 3.2);
  if (P.mode === 'van') return Math.hypot(car.x - places.garage.x, car.z - places.garage.z) < 4.5 && Math.hypot(car.vx, car.vz) < 3;
  return false;
}

// ---- road race against Big Bobby
const rival = makeCar('#f4f1e8'); rival.scale.set(1.08, 1.25, 1.2); rival.visible = false; scene.add(rival);
{ const s = sign('BIG BOBBY', '#e63946', '#fff', 2.6); s.position.set(0, 2.55, 0); s.rotation.y = Math.PI; rival.add(s); }
const RACE = { on: false, z: 0, v: 0, lane: 4, won: null };
function raceUpdate(dt) {
  if (!RACE.on) return;
  const gap = RACE.z - car.z, base = 50 + G.level * 2 + Math.sin(performance.now() / 1700) * 4;
  RACE.v = lerp(RACE.v, base + (gap < -60 ? 10 : gap > 120 ? -8 : 0), dt * 0.8);
  RACE.z += RACE.v * dt; if (RACE.z > HWL + 5) RACE.z = HWL + 5;
  const x = hwX(RACE.z) + RACE.lane; rival.position.set(x, 0, RACE.z); rival.rotation.y = Math.atan2(hwX(RACE.z + 1) - hwX(RACE.z - 1), 2);
  if (RACE.z >= HWL && RACE.won === null) { RACE.won = false; say('BIG BOBBY GOT THERE FIRST', 2); }
  if (Math.hypot(car.x - x, car.z - RACE.z) < 3 && !RACE.cd) { RACE.cd = 1; car.vx *= 0.6; car.vz *= 0.6; sfx('crash'); say('RUBBING IS RACING', 1); }
  if (RACE.cd) { RACE.cd -= dt; if (RACE.cd < 0) RACE.cd = 0; }
  $('sub').textContent += gap > 0 ? `  ·  Bobby +${Math.round(gap)}m` : `  ·  you lead by ${Math.round(-gap)}m`;
}

// ---- Pyrenees tunnel on the road to Spain
const TUN = { z0: 1050, z1: 1420 };
{
  const segs = [], st = 6, arch = new THREE.CylinderGeometry(11, 11, st + 0.2, 20, 1, true, Math.PI / 2, Math.PI);
  arch.rotateX(Math.PI / 2);   // axis along the road, open half facing up
  const am = mat('#b7b2aa', { side: THREE.DoubleSide, roughness: 0.9, emissive: '#3a352c', emissiveIntensity: 0.6 });
  for (let z = TUN.z0; z < TUN.z1; z += st) { const m = new THREE.Mesh(arch, am); m.position.set(hwX(z + st / 2), 0, z + st / 2); m.rotation.y = Math.atan2(hwX(z + st) - hwX(z), st); m.castShadow = false; hw.add(m); segs.push(m); }
  for (let z = TUN.z0 + 4; z < TUN.z1; z += 8) { const l = box(1.2, 0.2, 0.4, mat('#fff3c4', { emissive: '#ffd27a', emissiveIntensity: 2 }), 0.05); l.position.set(hwX(z), 10.6, z); hw.add(l); }
  // the mountain the tunnel goes through, and the portals
  for (let z = TUN.z0 + 18; z < TUN.z1 - 18; z += 26) { const rr = rand(34, 46), r = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(rr, 1), mat(['#8a8f9a', '#7d828c', '#9a9ea6'][Math.floor(rand(0, 3))], { flatShading: true }))); r.scale.set(1, 0.6, 0.55); r.position.set(hwX(z) + rand(-8, 8), 10.5 + rr * 0.6, z); hw.add(r); }
  for (const [z, txt, rot] of [[TUN.z0, 'TÚNEL DE BIELSA', Math.PI], [TUN.z1, 'ESPAÑA', Math.PI]]) {
    const face = new THREE.Mesh(new THREE.RingGeometry(11, 30, 24, 1, 0, Math.PI), mat('#8a8f9a', { side: THREE.DoubleSide, flatShading: true })); face.position.set(hwX(z), 0, z); face.rotation.y = Math.atan2(hwX(z + 1) - hwX(z - 1), 2); hw.add(face);
    const s = sign(txt, txt === 'ESPAÑA' ? '#c8102e' : '#1d4ed8', '#fff', 9); s.position.set(hwX(z), 14, z + (txt === 'ESPAÑA' ? 0.5 : -0.5)); s.rotation.y = rot; hw.add(s);
  }
  // keep the roadside trees out of the mountain
}
const hemi = scene.children.find(o => o.isHemisphereLight);
function tunnelLight(dt) {
  const inT = G.mode === 'road' && car.z > TUN.z0 + 8 && car.z < TUN.z1 - 8;
  hemi.intensity = lerp(hemi.intensity, inT ? 0.85 : 1.1, dt * 3); sun.intensity = lerp(sun.intensity, inT ? 1.6 : 2.6, dt * 3);
  if (inT && !TUN.said) { TUN.said = true; say('PYRENEES TUNNEL', 1.5); }
  if (!inT) TUN.said = car.z > TUN.z1;
}

// ================================================================== BATCH B: games at the end of each road trip (2D canvas, drawn over the 3D arrival scene)
const MG = { on: false, g: null, t: 0, last: 0, ptr: null, keys: {}, q: [] };
function mgLater(sec, fn) { MG.q.push({ t: sec, fn }); }
function mgTick(dt) { for (const e of MG.q) e.t -= dt; const due = MG.q.filter(e => e.t <= 0); MG.q = MG.q.filter(e => e.t > 0); due.forEach(e => e.fn()); }
const mgc = document.createElement('canvas'); mgc.id = 'mg'; document.body.appendChild(mgc);
const mx = mgc.getContext('2d');
function mgSize() { const d = Math.min(2, window.devicePixelRatio || 1); mgc.width = innerWidth * d; mgc.height = innerHeight * d; mgc.style.width = innerWidth + 'px'; mgc.style.height = innerHeight + 'px'; mx.setTransform(d, 0, 0, d, 0, 0); }
addEventListener('resize', () => MG.on && mgSize());
const mgW = () => innerWidth, mgH = () => innerHeight;
function mgStart(game) {
  MG.g = game; MG.on = true; MG.t = 0; MG.q = []; mgSize(); mgc.style.display = 'block'; document.body.classList.add('mgOn'); G.paused = true;
  game.init(); MG.last = performance.now(); requestAnimationFrame(mgLoop);
}
function mgEnd(title, line, pay) {
  MG.on = false; mgc.style.display = 'none'; document.body.classList.remove('mgOn'); G.cash += pay; saveGame();
  showScene(title, line + (pay ? `  +£${pay}` : ''), () => { G.leg = (G.leg + 1) % 3; backToTown(); }, 'Back to town');
}
function mgLoop() {
  const now = performance.now();
  if (!MG.on) return;
  const dt = Math.min(0.05, (now - MG.last) / 1000); MG.last = now; MG.t += dt;
  const k = { left: keys.left || MG.keys.left, right: keys.right || MG.keys.right, up: keys.gas || MG.keys.up, down: keys.brake || MG.keys.down, act: keys.hand || keys.use };
  MG.g.update(dt, k); if (MG.on) { MG.g.draw(mx, mgW(), mgH()); requestAnimationFrame(mgLoop); }
}
const mgPos = e => { const r = mgc.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
mgc.addEventListener('pointerdown', e => { e.preventDefault(); mgc.setPointerCapture(e.pointerId); MG.ptr = mgPos(e); MG.g?.tap?.(MG.ptr.x, MG.ptr.y); });
mgc.addEventListener('pointermove', e => { if (MG.ptr) MG.ptr = mgPos(e); });
mgc.addEventListener('pointerup', () => { MG.ptr = null; }); mgc.addEventListener('pointercancel', () => { MG.ptr = null; });
function mgHud(c, W, txt, sub) {
  c.fillStyle = '#0009'; c.fillRect(0, 0, W, 54); c.fillStyle = '#fff'; c.font = '800 19px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText(txt, W / 2, 24);
  c.font = '600 14px system-ui,sans-serif'; c.fillStyle = '#ffd23f'; c.fillText(sub, W / 2, 44); c.textAlign = 'left';
}
function bar(c, x, y, w, h, f, col, label) { c.fillStyle = '#0008'; c.fillRect(x, y, w, h); c.fillStyle = col; c.fillRect(x, y, w * clamp(f, 0, 1), h); c.strokeStyle = '#fff8'; c.strokeRect(x, y, w, h); if (label) { c.fillStyle = '#fff'; c.font = '700 11px system-ui,sans-serif'; c.fillText(label, x + 4, y + h - 3); } }
function banner(c, W, H, t, a) { if (a <= 0) return; c.globalAlpha = Math.min(1, a); c.fillStyle = '#000a'; c.fillRect(0, H * 0.42, W, 56); c.fillStyle = '#ffd23f'; c.font = '900 28px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText(t, W / 2, H * 0.42 + 38); c.textAlign = 'left'; c.globalAlpha = 1; }
// a little cartoon Phil, used by all three games
function drawPhil(c, x, y, s, pose = {}) {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round'; c.lineJoin = 'round';
  const arm = (ax, ay) => { c.strokeStyle = '#efc3a4'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -20); c.lineTo(ax, ay); c.stroke(); };
  const leg = (lx, ly) => { c.strokeStyle = '#2f3b4c'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, 6); c.lineTo(lx, ly); c.stroke(); };
  leg(...(pose.l1 || [-8, 30])); leg(...(pose.l2 || [8, 30]));
  c.fillStyle = pose.top || '#8a8f96'; c.beginPath(); c.roundRect(-11, -26, 22, 34, 7); c.fill();
  arm(...(pose.a1 || [-16, -40])); arm(...(pose.a2 || [16, -40]));
  c.fillStyle = '#efc3a4'; c.beginPath(); c.arc(0, -36, 10, 0, 7); c.fill();
  c.fillStyle = '#7a6a58'; c.beginPath(); c.arc(0, -31, 8, 0.15, Math.PI - 0.15); c.fill();   // greying beard
  if (pose.helmet !== false) { c.fillStyle = '#2563eb'; c.beginPath(); c.arc(0, -39, 11, Math.PI, 0); c.fill(); }
  if (pose.mask) { c.fillStyle = '#7fd3ff'; c.strokeStyle = '#111'; c.lineWidth = 2; c.beginPath(); c.roundRect(-9, -41, 18, 8, 3); c.fill(); c.stroke(); c.strokeStyle = '#ffd23f'; c.lineWidth = 3; c.beginPath(); c.moveTo(8, -38); c.lineTo(12, -52); c.stroke(); }
  c.restore();
}

// ---------------------------------------------------------------- ALBARRACÍN: bouldering on the red sandstone
function gameBoulder() {
  // simple version: the next hold glows — tap it (or press the arrow towards it) before your grip runs out
  const PROBLEMS = [['Warm-up', 'V2', 9, 11], ['Techo de Sea Slime', 'V4', 13, 15], ['Uncalibrated Arête', 'V6', 17, 20]];   // name, grade, moves, grip drain per second
  const S = { p: 0, route: [], deco: [], i: 0, grip: 1, falls: 0, sends: 0, flashes: 0, time: 75, cam: 0, msg: '', msgT: 0, anim: 0, fall: 0, done: false };
  function build(p) {
    const moves = PROBLEMS[p][2]; S.route = [{ x: 5, y: 1.2 }]; let x = 5, y = 1.2;
    for (let k = 0; k < moves; k++) { const d = Math.random() < 0.34 ? 0 : Math.random() < 0.5 ? -1 : 1; x = clamp(x + d * rand(1.8, 2.6), 1.5, 8.5); y += rand(1.5, 2.1); S.route.push({ x, y, dir: 0 }); }
    S.route.forEach((h, k) => { if (k) { const dx = h.x - S.route[k - 1].x; h.dir = dx < -0.8 ? -1 : dx > 0.8 ? 1 : 0; } h.t = k === S.route.length - 1 ? 'top' : ['jug', 'crimp', 'sloper'][k % 3]; });
    S.deco = []; for (let k = 0; k < 18; k++) S.deco.push({ x: rand(0.8, 9.2), y: rand(1, y), t: ['crimp', 'sloper', 'jug'][k % 3] });
    S.i = 0; S.grip = 1; S.cam = 0; S.H = y + 2;
  }
  const say2 = (t, d = 1.2) => { S.msg = t; S.msgT = d; };
  function go(dir) {
    if (S.anim || S.fall || S.done) return; const nx = S.route[S.i + 1]; if (!nx) return;
    if (dir !== nx.dir) { S.grip -= 0.25; say2('WRONG HOLD', 0.6); sfx('bump'); return; }
    S.anim = 0.001; tone(520 + S.i * 30, 0.07, 'triangle', 0.06);
  }
  const G2 = {
    init() { build(0); say2(`${PROBLEMS[0][0]}  ${PROBLEMS[0][1]}`, 2); },
    tap(px, py) {
      const W = mgW(), H = mgH(), u = W / 10.5, nx = S.route[S.i + 1]; if (!nx) return;
      const hx = (nx.x + 0.25) * u, hy = H - (nx.y - S.cam) * u - 20;
      if (Math.hypot(hx - px, hy - py) < 55) return go(nx.dir);
      go(px < W / 3 ? -1 : px > W * 2 / 3 ? 1 : 0);   // or tap the left / middle / right of the screen
    },
    update(dt, k) {
      mgTick(dt); S.msgT -= dt; if (S.done) return; S.time -= dt;
      if (S.time <= 0) { S.done = true; return finish(); }
      if (k.left && !S.kd) go(-1); if (k.right && !S.kd) go(1); if (k.up && !S.kd) go(0); S.kd = k.left || k.right || k.up;
      if (S.anim) { S.anim += dt * 6; if (S.anim >= 1) { S.anim = 0; S.i++; S.grip = Math.min(1, S.grip + 0.22);
        if (S.i === S.route.length - 1) { S.sends++; if (!S.falls) S.flashes++; say2(S.falls ? `SENT!  ${PROBLEMS[S.p][1]}` : `FLASHED!  ${PROBLEMS[S.p][1]}`, 1.8); sfx('ok');
          if (S.p === PROBLEMS.length - 1) { S.done = true; mgLater(1.6, finish); } else mgLater(1.5, () => { S.p++; S.falls = 0; build(S.p); say2(`${PROBLEMS[S.p][0]}  ${PROBLEMS[S.p][1]}`, 1.8); }); } } }
      else if (!S.fall && S.i < S.route.length - 1 && S.i > 0) S.grip -= PROBLEMS[S.p][3] / 100 * dt;
      if (S.grip <= 0 && !S.fall) { S.fall = 0.001; S.falls++; say2(['OFF!', 'PUMPED', 'SEA SLIME FALL'][S.falls % 3]); sfx('bump'); }
      if (S.fall) { S.fall += dt; if (S.fall > 1.1) { S.fall = 0; S.i = 0; S.grip = 1; if (S.falls >= 3 && S.p < PROBLEMS.length - 1) { say2('SKIP THAT ONE', 1.2); S.p++; S.falls = 0; build(S.p); } } }
      S.cam = lerp(S.cam, Math.max(0, S.route[S.i].y - 4), dt * 4);
    },
    draw(c, W, H) {
      const u = W / 10.5, sy = y => H - (y - S.cam) * u - 20, X = x => (x + 0.25) * u;
      const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#b65a35'); g.addColorStop(1, '#8e3f24'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 60; i++) { const y = (i * 37) % (S.H + 6), x = (i * 53) % 10; c.fillStyle = i % 3 ? '#a44e2c66' : '#d2875a44'; c.beginPath(); c.ellipse(X(x), sy(y), u * (0.6 + (i % 4) * 0.3), u * 0.18, (i % 5) * 0.3, 0, 7); c.fill(); }
      c.fillStyle = '#5a7a3a'; c.fillRect(0, sy(0), W, H); c.fillStyle = '#2b5e8e'; c.fillRect(W * 0.1, sy(0) + 2, W * 0.8, 14);
      const hold = (h, glow) => { const x = X(h.x), y = sy(h.y), r = h.t === 'crimp' ? 8 : 12; c.fillStyle = h.t === 'top' ? '#ffd23f' : glow ? '#7bd389' : '#6b3a22'; c.beginPath(); if (h.t === 'crimp') c.roundRect(x - 12, y - 4, 24, 8, 3); else c.ellipse(x, y, r, r * 0.8, 0, 0, 7); c.fill(); };
      S.deco.forEach(h => hold(h, false));
      S.route.forEach((h, k) => { if (k <= S.i) { c.globalAlpha = 0.5; hold(h, false); c.globalAlpha = 1; } });
      const nx = S.route[S.i + 1];
      if (nx && !S.fall) { const x = X(nx.x), y = sy(nx.y), pul = 1 + Math.sin(MG.t * 8) * 0.15; c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, 22 * pul, 0, 7); c.stroke(); hold(nx, true);
        c.fillStyle = '#fff'; c.font = '900 26px sans-serif'; c.textAlign = 'center'; c.fillText(nx.dir < 0 ? '←' : nx.dir > 0 ? '→' : '↑', x, y - 30); c.textAlign = 'left'; }
      if (S.route[S.i + 2] && !S.fall) { c.globalAlpha = 0.45; hold(S.route[S.i + 2], true); c.globalAlpha = 1; }
      const a = S.route[S.i], b = S.anim ? S.route[S.i + 1] : a, t = S.anim ? Math.min(1, S.anim) : 0;
      drawPhil(c, X(lerp(a.x, b.x, t)), sy(lerp(a.y, b.y, t)) + 52 + (S.fall ? S.fall * S.fall * 320 : 0), 1.25, { a1: [-10, -52], a2: [10, -52], l1: [-14, 26], l2: [12, 22] });
      mgHud(c, W, `ALBARRACÍN · ${PROBLEMS[S.p][0]} ${PROBLEMS[S.p][1]}`, `Tap the glowing hold before your grip runs out  ·  ${Math.ceil(Math.max(0, S.time))}s`);
      bar(c, 10, 62, W * 0.5, 16, S.grip, S.grip < 0.3 ? '#e63946' : '#7bd389', 'GRIP'); c.fillStyle = '#fff'; c.font = '700 13px sans-serif'; c.fillText(`Sent ${S.sends}/3`, W - 80, 75);
      banner(c, W, H, S.msg, S.msgT);
    }
  };
  function finish() { if (!MG.on) return; const pay = S.sends * 150 + S.flashes * 100; mgEnd(S.sends === 3 ? 'ALBARRACÍN CRUSHED' : 'ALBARRACÍN', `Sent ${S.sends} of 3 boulders${S.flashes ? `, ${S.flashes} flashed` : ''}. Pip says the V6 was soft.`, pay); }
  return G2;
}

// ---------------------------------------------------------------- THE SEA: snorkelling, spot the fish, dodge the jellyfish
function gameSea() {
  const SPECIES = [
    { n: 'Sardines', c: '#c9d6df', s: 0.6, school: 9, v: 2.2, pts: 10 }, { n: 'Dorada', c: '#e8c66a', s: 1.2, school: 2, v: 1.4, pts: 25 },
    { n: 'Salema', c: '#f1d27a', s: 0.9, school: 6, v: 1.6, stripes: true, pts: 15 }, { n: 'Damselfish', c: '#1c2a4a', s: 0.6, school: 5, v: 1.8, pts: 15 },
    { n: 'Rainbow wrasse', c: '#ff7b54', s: 0.8, school: 1, v: 2.4, pts: 40 }, { n: 'Grouper', c: '#7a5a3c', s: 2.0, school: 1, v: 0.6, pts: 80 },
    { n: 'Octopus', c: '#c4574a', s: 1.2, school: 1, v: 0.3, octo: true, pts: 120 }, { n: 'Eagle ray', c: '#59646e', s: 2.4, school: 1, v: 1.2, ray: true, pts: 100 }
  ];
  const WW = 60, WH = 16;       // world size in metres: 60 wide, 16 deep
  const S = { x: 6, y: 1, vx: 0, vy: 0, air: 1, time: 75, fish: [], jelly: [], seen: {}, snaps: 0, score: 0, msg: '', msgT: 0, sting: 0, face: 1, bubbles: [] };
  function spawn() {
    SPECIES.forEach((sp, si) => { const groups = sp.octo || sp.ray || sp.s > 1.8 ? 1 : 3; for (let g = 0; g < groups; g++) { const cx = rand(8, WW - 4), cy = sp.octo ? WH - 1.4 : rand(3, WH - 2.5); for (let i = 0; i < sp.school; i++) S.fish.push({ sp: si, x: cx + rand(-2, 2), y: clamp(cy + rand(-1, 1), 2.5, WH - 1), dir: Math.random() < 0.5 ? -1 : 1, ph: rand(0, 6), snapped: false, cx, cy }); } });
    for (let i = 0; i < 9; i++) S.jelly.push({ x: rand(12, WW - 2), y: rand(3, WH - 3), ph: rand(0, 6) });
  }
  const say2 = (t, d = 1.2) => { S.msg = t; S.msgT = d; };
  return {
    init() { spawn(); say2('FIND ALL 8 KINDS OF FISH', 2); },
    update(dt, k) {
      mgTick(dt); S.msgT -= dt; S.time -= dt; S.sting = Math.max(0, S.sting - dt);
      if (S.time <= 0) return finish();
      // swim: towards your finger, or with the arrows
      let ax = (k.right ? 1 : 0) - (k.left ? 1 : 0), ay = (k.down ? 1 : 0) - (k.up ? 1 : 0);
      if (MG.ptr) { const u = mgH() / WH * 0.82, camX = clamp(S.x - mgW() / u / 2, 0, WW - mgW() / u); const tx = MG.ptr.x / u + camX, ty = (MG.ptr.y - 60) / u; const dx = tx - S.x, dy = ty - S.y, d = Math.hypot(dx, dy); if (d > 0.3) { ax = dx / d; ay = dy / d; } }
      S.vx += ax * 9 * dt; S.vy += ay * 9 * dt; S.vx *= 1 - 2.2 * dt; S.vy *= 1 - 2.2 * dt;
      if (S.y < 0.6) S.vy += 6 * dt;   // bobbing at the surface
      S.x = clamp(S.x + S.vx * dt, 0.5, WW - 0.5); S.y = clamp(S.y + S.vy * dt, 0.2, WH - 0.6); if (Math.abs(S.vx) > 0.2) S.face = Math.sign(S.vx);
      if (S.y < 0.7) { if (S.air < 0.99 && S.air < 0.5) say2('BIG BREATH', 0.6); S.air = Math.min(1, S.air + dt * 0.6); }
      else { S.air -= dt / 14; if (S.air <= 0) { S.air = 0; S.vy -= 14 * dt; if (S.msgT <= 0) say2('NEED AIR!', 0.6); } }
      if (Math.random() < dt * 3 && S.y > 0.7) S.bubbles.push({ x: S.x + S.face * 0.3, y: S.y - 0.4, t: 0 });
      S.bubbles.forEach(b => { b.t += dt; b.y -= dt * 1.5; }); S.bubbles = S.bubbles.filter(b => b.t < 2 && b.y > 0);
      for (const f of S.fish) {
        const sp = SPECIES[f.sp]; f.ph += dt * 3;
        const d = Math.hypot(f.x - S.x, f.y - S.y);
        if (d < 3 && !sp.octo) { f.dir = Math.sign(f.x - S.x) || 1; f.x += f.dir * sp.v * 1.8 * dt; f.y += Math.sign(f.y - S.y) * dt; }   // they dart away if you rush them
        else { f.x += f.dir * sp.v * dt; f.y += Math.sin(f.ph * 0.4) * 0.3 * dt + (f.cy - f.y) * 0.2 * dt; if (Math.abs(f.x - f.cx) > 7) f.dir = Math.sign(f.cx - f.x); }
        f.x = clamp(f.x, 0.5, WW - 0.5); f.y = clamp(f.y, 1, WH - 0.6);
        if (!f.snapped && d < 1.6 + sp.s * 0.6 && S.y > 0.7) {
          f.snapped = true; S.snaps++; const nw = !S.seen[sp.n]; S.seen[sp.n] = (S.seen[sp.n] || 0) + 1; S.score += sp.pts + (nw ? 60 : 0);
          say2(nw ? `NEW: ${sp.n.toUpperCase()}!` : sp.n, nw ? 1.4 : 0.6); tone(nw ? 1046 : 880, 0.08, 'triangle', 0.06);
          if (Object.keys(S.seen).length === SPECIES.length) { say2('ALL 8 SPOTTED!', 2); S.score += 300; mgLater(1.5, finish); S.time = 99; }
        }
      }
      for (const j of S.jelly) { j.ph += dt; j.y += Math.sin(j.ph) * 0.4 * dt; j.x += Math.cos(j.ph * 0.3) * 0.3 * dt; if (!S.sting && Math.hypot(j.x - S.x, j.y - S.y) < 0.9) { S.sting = 1.5; S.time -= 5; S.vx = -S.vx * 2; S.vy = -S.vy * 2; say2('MEDUSA! -5s'); sfx('bump'); } }
    },
    draw(c, W, H) {
      const u = H / WH * 0.82, top = 60, camX = clamp(S.x - W / u / 2, 0, WW - W / u), X = x => (x - camX) * u, Y = y => top + y * u;
      c.fillStyle = '#8fd3ff'; c.fillRect(0, 0, W, top);
      const g = c.createLinearGradient(0, top, 0, H); g.addColorStop(0, '#2aa3d8'); g.addColorStop(0.6, '#13638f'); g.addColorStop(1, '#0a3b57'); c.fillStyle = g; c.fillRect(0, top, W, H);
      c.globalAlpha = 0.12; c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { const x = ((i * 190 - camX * u * 0.3) % (W + 200)) - 100; c.beginPath(); c.moveTo(x, top); c.lineTo(x + 60, top); c.lineTo(x + 160, H); c.lineTo(x + 80, H); c.fill(); } c.globalAlpha = 1;
      c.strokeStyle = '#ffffffaa'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= W; x += 10) c.lineTo(x, top + Math.sin(x * 0.05 + MG.t * 3) * 3); c.stroke();
      // seabed: sand, rocks, posidonia seagrass
      c.fillStyle = '#d9c18b'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 20) c.lineTo(x, Y(WH - 0.6 + Math.sin((x / u + camX) * 0.5) * 0.3)); c.lineTo(W, H); c.fill();
      for (let i = 0; i < 24; i++) { const x = X(i * 2.6 + 1); if (x < -60 || x > W + 60) continue; c.fillStyle = i % 2 ? '#5f6a5a' : '#6d6258'; c.beginPath(); c.ellipse(x, Y(WH - 0.7), u * (0.8 + (i % 3) * 0.4), u * (0.5 + (i % 2) * 0.3), 0, Math.PI, 0); c.fill(); }
      c.strokeStyle = '#3f7a3a'; c.lineWidth = 3; for (let i = 0; i < 60; i++) { const x = X(i * 1 + 0.5); if (x < -10 || x > W + 10 || i % 3 === 0) continue; c.beginPath(); c.moveTo(x, Y(WH - 0.6)); c.quadraticCurveTo(x + Math.sin(MG.t * 2 + i) * 8, Y(WH - 1.4), x + Math.sin(MG.t * 2 + i) * 12, Y(WH - 2.2 - (i % 4) * 0.3)); c.stroke(); }
      for (const j of S.jelly) { const x = X(j.x), y = Y(j.y); c.fillStyle = '#f5b3e0cc'; c.beginPath(); c.arc(x, y, u * 0.45, Math.PI, 0); c.fill(); c.strokeStyle = '#f5b3e099'; c.lineWidth = 2; for (let t = -2; t <= 2; t++) { c.beginPath(); c.moveTo(x + t * u * 0.15, y); c.quadraticCurveTo(x + t * u * 0.15 + Math.sin(MG.t * 3 + t) * 5, y + u * 0.4, x + t * u * 0.12, y + u * 0.9); c.stroke(); } }
      for (const f of S.fish) {
        const sp = SPECIES[f.sp], x = X(f.x), y = Y(f.y), L = sp.s * u * 0.55; if (x < -L * 2 || x > W + L * 2) continue;
        c.save(); c.translate(x, y); c.scale(f.dir, 1); c.globalAlpha = f.snapped ? 0.75 : 1;
        if (sp.octo) { c.fillStyle = sp.c; c.beginPath(); c.ellipse(0, -L * 0.4, L * 0.5, L * 0.6, 0, 0, 7); c.fill(); c.strokeStyle = sp.c; c.lineWidth = 3; for (let t = -3; t <= 3; t++) { c.beginPath(); c.moveTo(t * L * 0.12, 0); c.quadraticCurveTo(t * L * 0.3, L * 0.3, t * L * 0.35 + Math.sin(f.ph + t) * 4, L * 0.55); c.stroke(); } }
        else if (sp.ray) { c.fillStyle = sp.c; c.beginPath(); c.moveTo(L, 0); c.quadraticCurveTo(0, -L * (0.7 + Math.sin(f.ph) * 0.2), -L * 0.6, 0); c.quadraticCurveTo(0, L * 0.3, L, 0); c.fill(); c.strokeStyle = sp.c; c.lineWidth = 2; c.beginPath(); c.moveTo(-L * 0.6, 0); c.lineTo(-L * 1.6, Math.sin(f.ph) * 4); c.stroke(); }
        else { c.fillStyle = sp.c; c.beginPath(); c.ellipse(0, 0, L, L * 0.42, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(-L * 0.8, 0); c.lineTo(-L * 1.35, -L * 0.4 - Math.sin(f.ph) * 2); c.lineTo(-L * 1.35, L * 0.4 + Math.sin(f.ph) * 2); c.fill();
          if (sp.stripes) { c.strokeStyle = '#e0a52a'; c.lineWidth = 1.5; for (const sy of [-0.15, 0, 0.15]) { c.beginPath(); c.moveTo(-L * 0.7, sy * L); c.lineTo(L * 0.8, sy * L); c.stroke(); } }
          c.fillStyle = '#fff'; c.beginPath(); c.arc(L * 0.55, -L * 0.1, Math.max(1.5, L * 0.12), 0, 7); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.arc(L * 0.58, -L * 0.1, Math.max(1, L * 0.06), 0, 7); c.fill(); }
        if (f.snapped) { c.scale(f.dir, 1); c.fillStyle = '#ffd23f'; c.font = '700 10px sans-serif'; c.fillText('✓', -3, -L * 0.6); }
        c.restore();
      }
      S.bubbles.forEach(b => { c.strokeStyle = '#ffffffaa'; c.lineWidth = 1.5; c.beginPath(); c.arc(X(b.x), Y(b.y), 3, 0, 7); c.stroke(); });
      // Phil snorkelling, lying flat, fins kicking
      c.save(); c.translate(X(S.x), Y(S.y)); c.scale(S.face, 1); c.rotate(Math.PI / 2); if (S.sting) c.globalAlpha = 0.5 + Math.sin(MG.t * 30) * 0.5;
      drawPhil(c, 0, 0, u / 34, { helmet: false, mask: true, top: '#1d3557', a1: [-14, -56], a2: [14, -56], l1: [-6 + Math.sin(MG.t * 10) * 4, 34], l2: [6 - Math.sin(MG.t * 10) * 4, 34] });
      c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(-6 + Math.sin(MG.t * 10) * 4, 40, 4, 9, 0, 0, 7); c.ellipse(6 - Math.sin(MG.t * 10) * 4, 40, 4, 9, 0, 0, 7); c.fill(); c.restore();
      mgHud(c, W, `THE SEA · spotted ${Object.keys(S.seen).length}/8 kinds`, `Swim close to fish to spot them · surface for air · avoid jellyfish  ·  ${Math.ceil(Math.max(0, S.time))}s`);
      bar(c, 10, 62, W * 0.35, 14, S.air, S.air < 0.25 ? '#e63946' : '#7fd3ff', 'AIR');
      c.fillStyle = '#fff'; c.font = '700 12px sans-serif'; const names = SPECIES.map(s => (S.seen[s.n] ? '✓ ' : '· ') + s.n); names.forEach((n, i) => { c.globalAlpha = S.seen[SPECIES[i].n] ? 1 : 0.55; c.fillText(n, W - 118, 92 + i * 15); }); c.globalAlpha = 1;
      banner(c, W, H, S.msg, S.msgT);
    }
  };
  function finish() { if (!MG.on) return; const kinds = Object.keys(S.seen).length, pay = Math.round(S.score * 0.6 / 5) * 5; mgEnd(kinds === 8 ? 'MARINE BIOLOGIST' : 'THE SEA', `Spotted ${S.snaps} fish, ${kinds} of 8 kinds${S.seen.Octopus ? ' — even the octopus' : ''}. Still no wetsuit.`, pay); }
}

// ---------------------------------------------------------------- MONTSERRAT: climb a conglomerate rock finger, dodge falling pebbles
function gameMontserrat() {
  const TOPM = 110;
  const S = { h: 0, x: 0, vx: 0, time: 70, rocks: [], birds: [], slip: 0, msg: '', msgT: 0, reach: 0, best: 0, combo: 0, done: false };
  const line = h => Math.sin(h * 0.09) * 0.55 + Math.sin(h * 0.031 + 1) * 0.3;   // the line of good pebbles wanders left and right
  const say2 = (t, d = 1.2) => { S.msg = t; S.msgT = d; };
  return {
    init() { say2('FOLLOW THE GOOD PEBBLES TO THE TOP', 2); },
    tap(px) { S.tapX = px; S.tapT = 0.25; },
    update(dt, k) {
      mgTick(dt); if (S.done) return; S.msgT -= dt; S.time -= dt; S.slip = Math.max(0, S.slip - dt);
      if (S.time <= 0) return finish();
      let steer = (k.right ? 1 : 0) - (k.left ? 1 : 0); if (MG.ptr) steer = clamp((MG.ptr.x - mgW() / 2) / (mgW() * 0.18), -1, 1) * (Math.abs(MG.ptr.x - mgW() / 2) > mgW() * 0.5 * (0.5 + S.x * 0.5) ? 1 : 1);
      if (MG.ptr) { const targetX = (MG.ptr.x / mgW()) * 2 - 1; steer = clamp((targetX - S.x) * 4, -1, 1); }
      S.vx = lerp(S.vx, steer * 1.2, dt * 6); S.x = clamp(S.x + S.vx * dt, -1, 1);
      const climbing = k.up || !!MG.ptr || k.act;
      const off = Math.abs(S.x - line(S.h));
      if (climbing && !S.slip) {
        if (off < 0.22) { S.h += dt * (3.2 + Math.min(S.combo, 6) * 0.25); S.combo += dt; }
        else { S.h += dt * 0.8; S.combo = 0; if (off > 0.45 && Math.random() < dt * 1.4) { S.slip = 0.8; S.h = Math.max(0, S.h - 3); say2('LOOSE PEBBLE!', 0.8); sfx('bump'); } }
      }
      if (S.h >= TOPM) { S.h = TOPM; S.done = true; say2('SUMMIT! THE MONASTERY BELLS RING', 2.5); sfx('ok'); mgLater(2.2, finish); }
      S.best = Math.max(S.best, S.h);
      if (Math.random() < dt * (0.9 + S.h / 60)) S.rocks.push({ x: rand(-1, 1), y: -0.1, v: rand(0.5, 0.9), warn: 1 });
      for (const r of S.rocks) { if (r.warn > 0) { r.warn -= dt; continue; } r.y += r.v * dt; if (!S.slip && Math.abs(r.y - 0.72) < 0.05 && Math.abs(r.x - S.x) < 0.16) { S.slip = 1; S.h = Math.max(0, S.h - 5); say2('BONK! -5m', 0.9); sfx('crash'); r.y = 2; } }
      S.rocks = S.rocks.filter(r => r.y < 1.2);
      if (Math.random() < dt * 0.25) S.birds.push({ x: -0.2, y: rand(0.15, 0.6), dir: 1 });
      S.birds.forEach(b => b.x += dt * 0.35); S.birds = S.birds.filter(b => b.x < 1.3);
    },
    draw(c, W, H) {
      const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#6bb6e8'); sky.addColorStop(1, '#cfe9f7'); c.fillStyle = sky; c.fillRect(0, 0, W, H);
      // distant fingers, parallax
      c.fillStyle = '#d9a59388'; for (let i = 0; i < 7; i++) { const x = (i / 6) * W, h2 = H * (0.5 + (i % 3) * 0.12), off = (S.h * 1.2) % H; c.beginPath(); c.roundRect(x - 40, H - h2 + off * 0.2, 80, h2 + 200, 40); c.fill(); }
      // the rock finger we're on: conglomerate = blobs of pebbles
      const rx = W * 0.12, rw = W * 0.76, pxPerM = H / 16, X = v => W / 2 + v * rw / 2;
      c.fillStyle = '#c99282'; c.beginPath(); c.roundRect(rx, -20, rw, H + 40, S.h > TOPM - 10 ? [rw / 2, rw / 2, 0, 0] : 0); c.fill();
      for (let i = -2; i < 20; i++) { const mH = Math.floor(S.h) + i - 4; if (mH < 0) continue; const y = H * 0.72 - (mH - S.h) * pxPerM; for (let j = 0; j < 7; j++) { const seed = Math.sin(mH * 12.9898 + j * 78.233) * 43758.5453, fr = seed - Math.floor(seed); c.fillStyle = ['#e2b3a0', '#b07d6e', '#d9a593', '#a86d5f'][j % 4]; c.beginPath(); c.ellipse(rx + fr * rw, y + (j % 3) * 6, 5 + (j % 3) * 3, 4 + (j % 2) * 2, 0, 0, 7); c.fill(); } }
      // the good line of pebbles (bigger, chalky)
      for (let i = -3; i < 14; i++) { const mH = Math.floor(S.h) + i; if (mH < 0 || mH > TOPM) continue; const y = H * 0.72 - (mH - S.h) * pxPerM; c.fillStyle = '#fff6ee'; c.beginPath(); c.ellipse(X(line(mH)) - 10, y, 9, 6, 0, 0, 7); c.ellipse(X(line(mH)) + 10, y - pxPerM / 2, 9, 6, 0, 0, 7); c.fill(); }
      if (S.h > TOPM - 12) { const y = H * 0.72 - (TOPM - S.h) * pxPerM; c.fillStyle = '#f2f0ea'; c.fillRect(W * 0.3, y - 80, W * 0.4, 50); c.fillStyle = '#3a3a3a'; for (let i = 0; i < 5; i++) c.fillRect(W * 0.33 + i * W * 0.07, y - 70, 10, 18); c.fillStyle = '#c8102e'; c.fillRect(W / 2 - 2, y - 120, 4, 40); c.fillRect(W / 2, y - 120, 26, 14); }
      for (const r of S.rocks) { const x = X(r.x); if (r.warn > 0) { c.fillStyle = `rgba(230,57,70,${0.3 + Math.sin(MG.t * 20) * 0.3})`; c.beginPath(); c.moveTo(x, 64); c.lineTo(x - 10, 80); c.lineTo(x + 10, 80); c.fill(); } else { c.fillStyle = '#7a5a4c'; c.beginPath(); c.arc(x, r.y * H, 11, 0, 7); c.fill(); } }
      for (const b of S.birds) { c.strokeStyle = '#111'; c.lineWidth = 2.5; const x = b.x * W, y = b.y * H, f = Math.sin(MG.t * 12) * 6; c.beginPath(); c.moveTo(x - 10, y + f); c.lineTo(x, y); c.lineTo(x + 10, y + f); c.stroke(); }
      const cl = Math.sin(S.h * 4) * 8; drawPhil(c, X(S.x), H * 0.72 + 40 + (S.slip ? Math.sin(MG.t * 40) * 4 : 0), 1.3, { a1: [-14, -50 + cl], a2: [14, -50 - cl], l1: [-12, 26 - cl], l2: [12, 26 + cl] });
      mgHud(c, W, `MONTSERRAT · ${Math.floor(S.h)}m / ${TOPM}m`, `Hold ▲ or your finger to climb · keep on the white pebbles · dodge falling rocks  ·  ${Math.ceil(Math.max(0, S.time))}s`);
      bar(c, 10, 62, W * 0.5, 14, S.h / TOPM, '#7bd389', 'HEIGHT'); if (S.combo > 2) { c.fillStyle = '#ffd23f'; c.font = '800 14px sans-serif'; c.fillText(`FLOWING x${Math.min(6, Math.floor(S.combo))}`, W * 0.55 + 14, 74); }
      banner(c, W, H, S.msg, S.msgT);
    }
  };
  function finish() { if (!MG.on) return; const top = S.h >= TOPM, pay = Math.round(S.best) * 3 + (top ? 300 : 0); mgEnd(top ? 'MONTSERRAT TOPPED' : 'MONTSERRAT', top ? 'Summit! Phil rang the monastery bell. Nobody asked him to.' : `Got ${Math.floor(S.best)}m up. The rock fingers win this time.`, pay); }
}
const DEST_GAMES = [
  ['BOULDERING AT ALBARRACÍN', 'Three red sandstone boulders, getting harder. The next hold glows green with an arrow: tap it (or the left, middle or right of the screen) before your grip runs out. Wrong way costs grip.', gameBoulder],
  ['SNORKELLING IN THE MED', 'Swim close to fish to spot them. 8 kinds to find, including an octopus hiding on the bottom. Come up for air, and watch out for jellyfish.', gameSea],
  ['CLIMB MONTSERRAT', 'Climb a 110 m rock finger to the monastery. Stay on the white pebbles to go fast, and dodge the rocks falling from above.', gameMontserrat]
];

// ================================================================== BATCH C: snake run, Slime Tunnel, drive-thru, new jobs
// ---- the snake run: a long concrete run with rollers, banks and a kicker along the south edge of town
places.snakeStart = { x: SN.x0 - 4, z: snZ(SN.x0), label: 'the snake run' };
places.snakeEnd = { x: SN.x1, z: snZ(SN.x1) };
{
  const pos = [], idx = [], across = 14, col = [], cc = new THREE.Color();
  let n = 0;
  for (let x = SN.x0 - 1; x <= SN.x1 + 1; x += 0.7, n++) {
    const dz = snZ(x + 0.5) - snZ(x - 0.5), l = Math.hypot(1, dz), nx = -dz / l, nz = 1 / l;
    for (let j = 0; j <= across; j++) { const o = (j / across * 2 - 1) * (SN.hw + 3.1), px = x + nx * o, pz = snZ(x) + nz * o; pos.push(px, snakeH(px, pz) + 0.04, pz); cc.set(Math.abs(o) < SN.hw ? '#cfcfca' : '#bdbdb8'); col.push(cc.r, cc.g, cc.b); }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < across; j++) { const a = i * (across + 1) + j, b = a + across + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })); m.receiveShadow = true; m.castShadow = true; world.add(m);
  // metal coping along both lips, pink start/finish arches
  for (const sd of [-1, 1]) {
    const pts = []; for (let x = SN.x0 + 4; x <= SN.x1 - 4; x += 1.5) { const dz = snZ(x + 0.5) - snZ(x - 0.5), l = Math.hypot(1, dz), px = x - dz / l * sd * (SN.hw + 2.2), pz = snZ(x) + sd / l * (SN.hw + 2.2); pts.push(new THREE.Vector3(px, snakeH(px, pz) + 0.08, pz)); }
    world.add(shadowed(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.09, 6), mat('#8a9096', { metalness: 0.7, roughness: 0.3 }))));
  }
  for (const [x, t] of [[SN.x0 + 1, 'SNAKE RUN'], [SN.x1 - 1, 'FINISH']]) {
    const s = sign(t, '#ff5fa2', '#fff', 6); s.position.set(x, 5, snZ(x)); s.rotation.y = -Math.PI / 2; world.add(s);
    for (const sd of [-1, 1]) { const p = cyl(0.15, 0.15, 5, '#ff5fa2'); p.position.set(x, 2.5, snZ(x) + sd * 5.2); world.add(p); }
  }
}
{ const t = box(3, 5, 12.4, mat('#bdbdb8', { roughness: 0.9 }), 0.1); t.position.set(SN.x0 - 1.5, 2.5, snZ(SN.x0)); world.add(t);
  for (let i = 0; i < 8; i++) { const st = box(1.2, 0.3, 2.2, '#9a9a95', 0.04); st.position.set(SN.x0 - 3.6 - i * 0.5, 4.7 - i * 0.62, snZ(SN.x0) + 7.4); world.add(st); } }
// stars to grab along the run
const starShape = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.22 : 0.5, a = i / 10 * Math.PI * 2; i ? s.lineTo(Math.sin(a) * r, Math.cos(a) * r) : s.moveTo(0, r); } return s; })();
const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.12, bevelEnabled: false }); starGeo.center();
const starMat = mat('#ffd23f', { metalness: 0.6, roughness: 0.3, emissive: '#a07800', emissiveIntensity: 0.5 });
const snakeStars = [];
{
  let k = 0;
  for (let u = 8; u < snU[snU.length - 1] - 6; u += 9.2, k++) {
    let x = SN.x0; while (snUat(x) < u && x < SN.x1) x += 0.5;
    const dz = snZ(x + 0.5) - snZ(x - 0.5), l = Math.hypot(1, dz), lat = k % 4 === 1 ? 3.6 : k % 4 === 3 ? -3.6 : 0;
    const px = x - dz / l * lat, pz = snZ(x) + lat / l, high = lat === 0 && k % 4 === 2;
    const m = new THREE.Mesh(starGeo, starMat); m.position.set(px, snakeH(px, pz) + (high ? 2.9 : 1.0), pz); m.visible = false; scene.add(m);
    snakeStars.push({ m, got: false });
  }
}
function startSnake() {
  $('fade').style.opacity = 1; G.paused = true;
  setTimeout(() => {
    setRide('blades'); P.x = SN.x0 + 1; P.z = snZ(SN.x0 + 1); P.y = groundY(P.x, P.z); P.h = Math.PI / 2; P.v = 3; P.vy = 0; G.airs = 0; G.stars = 0;
    snakeStars.forEach(s => { s.got = false; s.m.visible = true; });
    stepDone('BLADES ON'); G.paused = false; camSnap = true; setTimeout(() => $('fade').style.opacity = 0, 150);
  }, 500);
}
function snakeUpdate(dt) {
  // keep you on the run: the lip turns you back in instead of throwing you over the wall
  if (P.x > SN.x0 && P.x < SN.x1) { const zc = snZ(P.x), lat = P.z - zc, lim = SN.hw + 2.0; if (Math.abs(lat) > lim) { P.z = zc + Math.sign(lat) * lim; const fwd = Math.sin(P.h) >= 0 ? Math.PI / 2 : -Math.PI / 2; P.h = lerp(P.h, fwd, 0.5); P.y = Math.min(P.y, groundY(P.x, P.z) + 1.5); } }
  for (const s of snakeStars) {
    if (!s.m.visible) continue; s.m.rotation.y += dt * 3;
    if (!s.got && Math.hypot(s.m.position.x - P.x, s.m.position.z - P.z) < 1.5 && Math.abs(s.m.position.y - (P.y + 0.9)) < 1.2) { s.got = true; s.m.visible = false; G.stars++; tone(1100 + G.stars * 20, 0.07, 'triangle', 0.06); say(`★ ${G.stars}/${snakeStars.length}`, 0.6); }
  }
  if (P.x >= SN.x1 - 1) {
    snakeStars.forEach(s => s.m.visible = false); const n = G.stars, need = Math.ceil(snakeStars.length * 0.4);
    setRide('foot');
    if (n < need) { failMission('NOT ENOUGH STARS', `Got ${n} of ${snakeStars.length}. Kai wants at least ${need}. Swing up the banks for the side stars and jump (J) for the high ones.`); return; }
    G.endLine = `${n}/${snakeStars.length} stars${n === snakeStars.length ? ' — ALL OF THEM' : ''}, ${G.airs || 0} airs`; G.bonusX = n * 25 + (n === snakeStars.length ? 300 : 0); stepDone('SNAKE RUN DONE');
  }
}

// ---- Slime Tunnel: a lit tunnel under a grassy hill on the road between the bus stop and the chippy
const TT = { z: -90, x0: -82, x1: -38 };
{
  const arch = new THREE.CylinderGeometry(7.6, 7.6, TT.x1 - TT.x0, 24, 1, true, Math.PI / 2, Math.PI); arch.rotateX(Math.PI / 2); arch.rotateY(Math.PI / 2);
  const a = new THREE.Mesh(arch, mat('#9a948c', { side: THREE.DoubleSide, roughness: 0.9 })); a.position.set((TT.x0 + TT.x1) / 2, 0, TT.z); a.castShadow = true; a.receiveShadow = true; world.add(a);
  const hill = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.6, TT.x1 - TT.x0 - 2, 24, 1, false, Math.PI / 2, Math.PI), mat('#5f9b45', { flatShading: true })));
  hill.geometry.rotateX(Math.PI / 2); hill.geometry.rotateY(Math.PI / 2); hill.position.set((TT.x0 + TT.x1) / 2, 0, TT.z); world.add(hill);
  for (const x of [TT.x0, TT.x1]) {
    const face = new THREE.Mesh(new THREE.RingGeometry(7.6, 10.2, 24, 1, 0, Math.PI), mat('#7d766e', { side: THREE.DoubleSide })); face.position.set(x, 0, TT.z); face.rotation.y = Math.PI / 2; world.add(face);
    const s = sign('SLIME TUNNEL', '#2b7a3d', '#fff', 7); s.position.set(x + (x < 0 && x === TT.x0 ? -0.3 : 0.3), 9.2, TT.z); s.rotation.y = x === TT.x0 ? -Math.PI / 2 : Math.PI / 2; world.add(s);
  }
  for (let x = TT.x0 + 4; x < TT.x1; x += 6) { const l = box(0.4, 0.15, 1.2, mat('#fff3c4', { emissive: '#ffd27a', emissiveIntensity: 2.5 }), 0.04); l.position.set(x, 7.45, TT.z); world.add(l); }
  for (const sd of [-1, 1]) colliders.push({ x: (TT.x0 + TT.x1) / 2, z: TT.z + sd * 7.9, hx: (TT.x1 - TT.x0) / 2, hz: 0.5 });
  places.tunnelA = { x: TT.x0 - 6, z: TT.z }; places.tunnelB = { x: TT.x1 + 6, z: TT.z };
}
function inTownTunnel() { const x = P.mode === 'van' ? car.x : P.x, z = P.mode === 'van' ? car.z : P.z; return G.mode === 'town' && x > TT.x0 && x < TT.x1 && Math.abs(z - TT.z) < 7.5; }

// ---- Slime Burger drive-thru: drive through the middle of the building
const DT = { x: 120, z: -132, len: 18 };
{
  const g = new THREE.Group(); g.position.set(DT.x, 0, DT.z);
  for (const sd of [-1, 1]) { g.add(at(box(DT.len, 4, 3, sd < 0 ? '#e63946' : '#f4f1e8', 0.2), 0, 2, sd * 5)); colliders.push({ x: DT.x, z: DT.z + sd * 5, hx: DT.len / 2, hz: 1.5 }); }
  g.add(at(box(DT.len + 1, 0.5, 14, '#ffd23f', 0.15), 0, 4.25, 0));
  const win = box(2.4, 1.3, 0.1, glass, 0.03); win.position.set(0, 1.9, 3.45); g.add(win);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(DT.len + 10, 6), mat('#4a4e55')); lane.rotation.x = -Math.PI / 2; lane.position.set(0, 0.04, 0); g.add(lane);
  for (let i = -3; i <= 3; i++) { const a = box(0.6, 0.03, 0.2, '#fff', 0.01); a.position.set(i * 3, 0.06, 0); g.add(a); }
  const s = sign('SLIME BURGER DRIVE-THRU', '#e63946', '#ffd23f', 11); s.position.set(0, 5.8, 7); g.add(s);
  const s2 = s.clone(); s2.position.z = -7; s2.rotation.y = Math.PI; g.add(s2);
  world.add(g);
  places.drivethru = { x: DT.x - DT.len / 2 - 6, z: DT.z, label: 'the Slime Burger drive-thru' };
  // clear old field clutter out of the building
  for (let i = circles.length - 1; i >= 0; i--) { const c = circles[i]; if (Math.abs(c.x - DT.x) < DT.len / 2 + 6 && Math.abs(c.z - DT.z) < 9) circles.splice(i, 1); }
}
function inDriveThru() { return P.mode === 'van' && Math.abs(car.x - DT.x) < 2.5 && Math.abs(car.z - DT.z) < 2.6; }

// ---- a runaway dog for Mrs Pritchard's job
const dog = new THREE.Group();
{ const f = mat('#c98a4b'), d = mat('#3a2a1e'); dog.add(at(shadowed(new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.7, 4, 10), f)), 0, 0.55, 0)); dog.children[0].rotation.x = Math.PI / 2;
  dog.add(at(ball(0.24, f), 0, 0.85, 0.5)); dog.add(at(ball(0.1, d), 0, 0.8, 0.74)); for (const s of [-1, 1]) { dog.add(at(box(0.08, 0.2, 0.14, d, 0.03), s * 0.16, 1.05, 0.45)); }
  for (const [x, z] of [[-0.15, 0.3], [0.15, 0.3], [-0.15, -0.3], [0.15, -0.3]]) dog.add(at(cyl(0.06, 0.06, 0.45, f, 6), x, 0.22, z));
  const tail = at(cyl(0.04, 0.02, 0.4, f, 6), 0, 0.75, -0.55); tail.rotation.x = -0.8; dog.add(tail); dog.userData.tail = tail; }
dog.visible = false; scene.add(dog);
const DOG = { x: 0, z: 0, h: 0, v: 0, t: 0 };
function dogUpdate(dt) {
  const dx = DOG.x - P.x, dz = DOG.z - P.z, d = Math.hypot(dx, dz); DOG.t += dt;
  if (d < 10) { const away = Math.atan2(dx, dz) + Math.sin(DOG.t * 1.7) * 0.9; DOG.h = away; DOG.v = lerp(DOG.v, 10.5, dt * 3); }
  else { DOG.h += Math.sin(DOG.t * 0.9) * dt; DOG.v = lerp(DOG.v, d > 30 ? 0 : 3, dt * 2); }
  DOG.x += Math.sin(DOG.h) * DOG.v * dt; DOG.z += Math.cos(DOG.h) * DOG.v * dt;
  collide(DOG, 0.5, () => { DOG.h += Math.PI * 0.6; }, true); DOG.x = clamp(DOG.x, -165, 165); DOG.z = clamp(DOG.z, -165, 165);
  dog.position.set(DOG.x, 0, DOG.z); dog.rotation.y = DOG.h; dog.userData.tail.rotation.z = Math.sin(DOG.t * 20) * 0.5;
  if (d < 1.7 && P.mode === 'foot') { dog.visible = false; stepDone('GOT BISCUIT'); }
}

// ---- new people and jobs
function freeSpot(x, z) { [x, z] = cardSpot(x, z); for (let k = 0; k < 6; k++) for (const c of circles) { const d = Math.hypot(x - c.x, z - c.z); if (d < c.r + 1.2) { const a = Math.atan2(x - c.x, z - c.z); x = c.x + Math.sin(a) * (c.r + 1.5); z = c.z + Math.cos(a) * (c.r + 1.5); } } return [x, z]; }
npc('rosa', 'Rosa', { hair: '#2b1b12', longHair: true, top: '#e63946', legs: '#222', skin: '#d8a27a' }, ...freeSpot(DT.x - DT.len / 2 - 3, DT.z + 7.5), Math.PI / 2);
npc('jonno', 'Jonno', { hair: '#e9c46a', top: '#111', legs: '#3a5a8c', helmet: '#e63946' }, ...freeSpot(RAMPS[0].x + 7.6, RAMPS[0].z - 8), -Math.PI / 2);
npc('pritchard', 'Mrs Pritchard', { hair: '#d9d9d9', top: '#7b2cbf', sleeves: true, legs: '#444' }, ...freeSpot(-8, 20), Math.PI);
npc('dee', 'Dee', { hair: '#111', top: '#2a9d8f', legs: '#222', skin: '#8d5a3b' }, ...freeSpot(TT.x1 + 10, TT.z + 8.5), -Math.PI / 2);
Object.assign(GIVER, { rosa: 'burger', jonno: 'stunt', pritchard: 'dog', dee: 'tunnelrun' });
Object.assign(WHERE, { rosa: 'the Slime Burger drive-thru', jonno: 'the stunt ramp', pritchard: 'the town square', dee: 'the Slime Tunnel' });
places.burgerDrops = [[-130, 40], [40, 130], [-40, -130]].map(([x, z]) => cardSpot(x, z));
places.tunnelRun = [[TT.x1 + 6, TT.z], [TT.x0 - 6, TT.z], [-90, -140], [30, -140], [30, -90], [TT.x1 + 6, TT.z], [TT.x0 - 6, TT.z]];
Object.assign(MISSIONS, {
  skate: { name: 'THE SNAKE RUN', giver: 'kai', lines: ['Kai: They’ve built a snake run on the south edge of town!', 'Kai: Rollers, banks, a spine. Grab the stars — some are up the banks, the high ones need a jump.'],
    steps: [
      { t: 'drive', to: 'snakeStart', text: 'Drive to the new snake run (south edge of town)', time: 80, r: 8 },
      { t: 'walk', to: 'snakeStart', text: 'Get out and put your blades on at the start (E)', use: true, time: 30 },
      { t: 'snake', text: 'Skate to the end grabbing stars. Hold ▲ to push, J to jump', time: 80 }],
    end: ['SNAKE RUN SHREDDED', 'Kai is mildly impressed.'] },
  burger: { name: 'BURGER DASH', giver: 'rosa', lines: ['Rosa: Three orders, three addresses, all going cold.', 'Rosa: Drive through the middle of the shop to pick them up. Slowly!'],
    steps: [
      { t: 'van', text: 'Get in the van' },
      { t: 'drivethru', text: 'Drive slowly through the middle of the drive-thru', time: 45 },
      { t: 'vcps', list: 'burgerDrops', text: 'Deliver to all three houses. Bumps squash the burgers!', time: 110, cargo: 'BURGER SQUASHED' }],
    end: ['BURGERS DELIVERED', 'One of them was for Phil. He ate it at the lights.'] },
  stunt: { name: 'STUNT SHOW', giver: 'jonno', lines: ['Jonno: I need footage for the channel.', 'Jonno: Three stunt jumps off the yellow ramps. Any ramps. Go!'],
    steps: [{ t: 'van', text: 'Get in the van' }, { t: 'stunts', n: 3, text: 'Hit 3 stunt jumps off the yellow ramps', time: 75 }],
    end: ['THAT’S A WRAP', '12 views. Jonno’s mum liked it.'] },
  dog: { name: 'CATCH BISCUIT', giver: 'pritchard', lines: ['Mrs Pritchard: Biscuit’s slipped his lead again!', 'Mrs Pritchard: Catch him on foot, love. He runs if you get close, so sprint (B).'],
    steps: [
      { t: 'catch', text: 'Catch Biscuit on foot. Sprint with B when you get close', time: 75, start() { const a = rand(0, 6); DOG.x = NPCS.pritchard.x + Math.cos(a) * 25; DOG.z = NPCS.pritchard.z + Math.sin(a) * 25; DOG.v = 0; dog.visible = true; if (P.mode === 'van') getOut(); } },
      { t: 'walk', to: 'pritchardHome', text: 'Take Biscuit back to Mrs Pritchard', time: 60 }],
    end: ['BISCUIT RETURNED', 'Covered in mud. So is Phil.'] },
  tunnelrun: { name: 'TUNNEL TIME TRIAL', giver: 'dee', lines: ['Dee: Bet you can’t do my tunnel loop in time.', 'Dee: Through the tunnel, round the bottom of town and back through. Twice through the tunnel.'],
    steps: [{ t: 'van', text: 'Get in the van' }, { t: 'vcps', list: 'tunnelRun', text: 'Follow the flags through the Slime Tunnel and back', time: 60 }],
    end: ['RECORD TIME', 'Dee says her nan’s faster.'] }
});
places.pritchardHome = { x: NPCS.pritchard.x, z: NPCS.pritchard.z + 2 };

const hadSave = loadGame(); applyPaint(); makeCards(); equipVehicle();
resetVan(); showGivers();
window.__dbg = { G, P, car, places, cop, keys, startRoad, CL, NPCS, MISSIONS, onUse, startMission, X, smash, coins, RAMPS, cardSpots, saveGame, loadGame };
if (hadSave) { $('go').textContent = `Carry on  (£${G.cash}, ${G.done} jobs)`; $('fresh').style.display = 'inline-block'; }
$('fresh').addEventListener('click', () => { clearSave(); location.reload(); });
// save menu (⚙): show a save code, or load one
let menuPaused = false;
function openMenu() { if ($('menu').style.display === 'grid') return closeMenu(); $('rlog').textContent = radioLog.length ? radioLog.join('\n') : 'No stations tried yet.'; menuPaused = !G.paused; G.paused = true; $('codeOut').value = makeCode(); $('codeIn').value = ''; $('codeMsg').textContent = ''; $('menu').style.display = 'grid'; }
function closeMenu() { $('menu').style.display = 'none'; if (menuPaused) G.paused = false; }
$('menuB').addEventListener('click', e => { e.stopPropagation(); openMenu(); });
$('menuX').addEventListener('click', closeMenu);
$('newB').addEventListener('click', () => {
  if ($('newB').dataset.sure !== '1') { $('newB').dataset.sure = '1'; $('newB').textContent = 'Tap again: wipe progress and start again'; setTimeout(() => { $('newB').dataset.sure = ''; $('newB').textContent = 'Start a new game'; }, 4000); return; }
  clearSave(); location.reload();
});
$('copyB').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('codeOut').value); $('codeMsg').textContent = 'Copied. Paste it into Load on the other device.'; } catch (e) { $('codeOut').select(); $('codeMsg').textContent = 'Press and hold the code to copy it.'; } });
$('loadB').addEventListener('click', () => {
  const d = readCode($('codeIn').value); if (!d) { $('codeMsg').textContent = 'That code doesn’t look right — check it copied fully.'; return; }
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(d)); } catch (e) { }
  $('codeMsg').textContent = `Loaded £${d.cash}, ${d.done} jobs, ${d.cards.length}/7 cards. Restarting…`; setTimeout(() => location.reload(), 900);
});
$('startLoad').addEventListener('click', e => { e.stopPropagation(); menuPaused = false; $('codeOut').value = makeCode(); $('codeMsg').textContent = 'Paste a save code from another device:'; $('menu').style.display = 'grid'; });
$('radio').addEventListener('click', e => { e.stopPropagation(); radioNext(); });
$('musicB').addEventListener('click', e => { e.stopPropagation(); musicToggle(); }); $('musicB').textContent = X.musicOff ? '🔇' : '🎵'; $('radio').textContent = '📻 ' + STATIONS[X.radio % STATIONS.length].name;
$('obj').textContent = 'Ready'; frame();
$('go').addEventListener('click', () => {
  $('start').remove(); audioStart(); G.paused = false; newJob(); say('LETS GO');
});
