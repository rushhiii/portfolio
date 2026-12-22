/* The models that get typed: one figurine, one tower, and one object for each project. */
import * as THREE from "./three/three.module.js";
import { GLTFLoader } from "./three/GLTFLoader.js";

const lit = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...more });
const glow = (color) => new THREE.MeshBasicMaterial({ color });
const put = (group, geometry, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  group.add(m);
  return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function slab(w, h, r, d) {
  const s = new THREE.Shape();
  const [x, y] = [-w / 2, -h / 2];
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 });
}
const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

/* ---------- Rushi */
const ease = (t) => t * t * (3 - 2 * t);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function rushi() {
  const g = new THREE.Group();
  const me = { group: g, wave: -1, ready: false };
  me.load = new GLTFLoader().loadAsync("/ascii/rushi.glb").then(({ scene }) => {
    // Black hair on a black page would vanish, so the darks are lifted until they can be typed.
    const lift = { hair: 0xa58468, hair2: 0xc09b7c, eye: 0x2a1208, skin: 0xe8a274, skin_warm: 0xc97f5c, lip: 0x5a1f18, frame: 0xfff4dc, steel: 0xfff4dc, hood: 0xc9344e, cord: 0x3a1018, jacket: 0x4d5a63, zip: 0xe8ac52, denim: 0x7fb6d6, denim_in: 0xb9dcec };
    scene.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (lift[m.name] !== undefined) m.color.setHex(lift[m.name]);
      m.metalness = 0;
      m.roughness = m.name.startsWith("hair") ? 0.38 : 0.75;
    });
    scene.scale.setScalar(1.5);
    scene.position.y = -2.92;
    g.add(scene);
    [me.head, me.arm, me.book] = ["Head", "ArmWave", "ArmBook"].map((n) => scene.getObjectByName(n));
    me.ready = true;
  });
  me.update = (t, dt, look, calm) => {
    if (!me.ready) return;
    const k = 1 - Math.exp(-dt * 6);
    me.head.rotation.y += (look.x * 0.6 - me.head.rotation.y) * k;
    me.head.rotation.x += (look.y * 0.22 - me.head.rotation.x) * k;
    me.head.rotation.z = calm ? 0 : Math.sin(t * 0.8) * 0.03;
    g.rotation.y = look.x * 0.18;
    if (me.wave < 0) return;
    me.wave += dt;
    const up = ease(clamp(me.wave / 0.35, 0, 1)) * (1 - ease(clamp((me.wave - 1.9) / 0.45, 0, 1)));
    me.arm.rotation.z = -up * (2.3 + (calm ? 0 : Math.sin(me.wave * 11) * 0.26));
    g.position.y = calm ? 0 : Math.sin(clamp(me.wave / 0.42, 0, 1) * Math.PI) * 0.12;
    if (me.wave > 2.4) { me.wave = -1; me.arm.rotation.z = 0; }
  };
  return me;
}

/* Every other object turns a little and leans to the pointer. */
const thing = (build, sway = 0.42) => {
  const group = new THREE.Group();
  const live = build(group);
  return { group, update(t, dt, look, calm) {
    const k = 1 - Math.exp(-dt * 5);
    const s = calm ? 0.35 : Math.sin(t * 0.55) * sway;
    group.rotation.y += (s + look.x * 0.4 - group.rotation.y) * k;
    group.rotation.x += (0.12 + look.y * 0.25 - group.rotation.x) * k;
    live?.(t, calm);
  } };
};

export const things = {
  toronto: () => thing((g) => { // the CN Tower
    const c = lit(0xd9cdb6);
    const p = [[0.36, -1.7], [0.2, -1.35], [0.13, -0.7], [0.095, 0], [0.085, 0.62], [0.13, 0.66], [0.34, 0.74], [0.37, 0.83], [0.34, 0.92], [0.19, 0.97], [0.15, 1.06], [0.07, 1.1], [0.06, 1.36], [0.1, 1.38], [0.1, 1.44], [0.03, 1.47], [0.02, 2.05], [0, 2.06]].map(([x, y]) => new THREE.Vector2(x, y));
    put(g, new THREE.LatheGeometry(p, 24), c);
    for (let i = 0; i < 3; i++) { const f = put(g, box(0.07, 2.2, 0.34), c, 0, -0.62, 0); f.rotation.y = (i * Math.PI * 2) / 3; }
    const ring = put(g, new THREE.TorusGeometry(0.355, 0.035, 8, 40), glow(0xff5a4a), 0, 0.83, 0);
    ring.rotation.x = Math.PI / 2;
    [[-1.55, 0.9], [-1.18, 1.35], [-0.78, 0.75], [0.72, 1.15], [1.1, 0.8], [1.5, 1.5]].forEach(([x, h], i) => {
      put(g, box(0.32, h, 0.32), lit([0x6d8f86, 0x587a80, 0x83775f][i % 3]), x, -1.7 + h / 2, -0.1 + (i % 2) * 0.25);
      for (let k = 0; k < Math.floor(h * 5); k++) if (hash(i * 9 + k) > 0.35) put(g, box(0.07, 0.07, 0.02), glow(0xffd98a), x + (hash(k + i) > 0.5 ? 0.07 : -0.07), -1.6 + k * 0.19, 0.075 + (i % 2) * 0.25);
    });
    const tip = put(g, new THREE.SphereGeometry(0.05, 8, 8), glow(0xff4030), 0, 2.06, 0);
    return (t, calm) => { tip.visible = calm || t % 1.6 < 0.9; };
  }),

  viora: () => thing((g) => { // a clock that is right
    put(g, new THREE.CylinderGeometry(1.42, 1.42, 0.2, 64), lit(0x3d4b46)).rotation.x = Math.PI / 2;
    put(g, new THREE.TorusGeometry(1.45, 0.14, 14, 72), lit(0xe0485c));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const b = put(g, box(i % 3 ? 0.06 : 0.12, i % 3 ? 0.16 : 0.3, 0.06), glow(0xf3ead6), Math.sin(a) * 1.13, Math.cos(a) * 1.13, 0.14);
      b.rotation.z = -a;
    }
    const hand = (w, l, m, z) => { const p = new THREE.Group(); put(p, box(w, l, 0.06), m, 0, l / 2 - 0.12, z); g.add(p); return p; };
    const [h, m, s] = [hand(0.16, 0.74, glow(0xfff6e2), 0.17), hand(0.11, 1.06, glow(0xfff6e2), 0.22), hand(0.05, 1.18, glow(0xff5b6c), 0.27)];
    put(g, new THREE.SphereGeometry(0.12, 12, 12), glow(0xff5b6c), 0, 0, 0.27);
    return () => {
      const d = new Date();
      const sec = d.getSeconds();
      const min = d.getMinutes() + sec / 60;
      s.rotation.z = (-sec / 60) * Math.PI * 2;
      m.rotation.z = (-min / 60) * Math.PI * 2;
      h.rotation.z = (-((d.getHours() % 12) + min / 60) / 12) * Math.PI * 2;
    };
  }),

  scriptable: () => thing((g) => { // a phone, with its widgets lifting off
    put(g, slab(1.66, 3.3, 0.3, 0.2), lit(0xcfc7ba), 0, 0, -0.2);
    put(g, slab(1.5, 3.14, 0.24, 0.02), lit(0x14201d), 0, 0, 0.005);
    const at = [[-0.36, 1.05, 0.62, 0.62, 0xf0b04c], [0.36, 1.05, 0.62, 0.62, 0x63b7c4], [0, 0.33, 1.34, 0.62, 0xefe6d2], [-0.36, -0.39, 0.62, 0.62, 0xd9566a], [0.36, -0.39, 0.62, 0.62, 0x8fbf72]];
    const tiles = at.map(([x, y, w, h, c]) => put(g, slab(w, h, 0.14, 0.08), lit(c, { emissive: c, emissiveIntensity: 0.25 }), x, y, 0.03));
    for (let i = 0; i < 4; i++) put(g, slab(0.24, 0.24, 0.07, 0.05), lit(0xbdb5a6), -0.51 + i * 0.34, -1.2, 0.03);
    return (t, calm) => tiles.forEach((m, i) => { m.position.z = 0.06 + (calm ? 0.1 : Math.max(0, Math.sin(t * 1.1 - i * 0.9)) * 0.42); });
  }),

  enso: () => thing((g) => { // sixty strokes
    const ink = [0xfff3dc, 0xe9d9b8, 0xc9b48c].map((c) => lit(c, { emissive: c, emissiveIntensity: 0.18 }));
    for (let i = 0; i < 60; i++) {
      const u = i / 59;
      const arc = Math.PI * 2 * (0.93 - hash(i + 3) * 0.2 * u);
      const s = put(g, new THREE.TorusGeometry(1.12 + u * 0.5, 0.012 + hash(i) * 0.013, 5, 90, arc), ink[i % 3], 0, 0, (hash(i + 9) - 0.5) * 0.16);
      s.rotation.z = -2.05 + hash(i + 5) * 0.09;
    }
  }, 0.5),

  bash: () => thing((g) => { // a prompt, waiting
    put(g, slab(3.5, 2.5, 0.16, 0.2), lit(0x2f5148), 0, 0, -0.22);
    put(g, box(3.3, 0.3, 0.05), lit(0xbcc9b8), 0, 1.02, 0);
    [0xe0485c, 0xf0b04c, 0x8fbf72].forEach((c, i) => put(g, new THREE.SphereGeometry(0.075, 10, 10), glow(c), -1.48 + i * 0.22, 1.02, 0.05));
    const c = glow(0xa9f0a2);
    [[0.42, -0.72], [-0.18, 0.72]].forEach(([y, r]) => { const b = put(g, box(0.94, 0.2, 0.12), c, -0.95, y, 0.06); b.rotation.z = r; });
    const cursor = put(g, box(0.86, 0.2, 0.12), glow(0xfff3dc), 0.28, -0.5, 0.06);
    return (t, calm) => { cursor.visible = calm || t % 1.1 < 0.62; };
  }),

  marginalia: () => thing((g) => { // a shelf, one book coming off it
    const C = [0xe04a5e, 0xefe0c2, 0x5f9a88, 0xd89a45, 0xb7596a, 0xf3ead6, 0x6f8fb0, 0xc9484f];
    let x = -1.62;
    const books = C.map((c, i) => {
      const w = 0.3 + hash(i) * 0.16;
      const h = 1.75 + hash(i + 4) * 0.85;
      const b = new THREE.Group();
      put(b, box(w - 0.03, h, 1), lit(c), 0, h / 2, 0);
      for (const y of [0.82, 0.74, 0.16]) put(b, box(w - 0.02, 0.05, 0.02), lit(0x1b1512), 0, h * y, 0.505);
      b.position.set(x + w / 2, -1.2, 0);
      x += w;
      g.add(b);
      return b;
    });
    books[7].rotation.z = -0.1;
    put(g, box(3.9, 0.12, 1.2), lit(0xa8794c), 0, -1.27, 0.02);
    return (t, calm) => books.forEach((b, i) => { b.position.z = calm ? (i === 2 ? 0.5 : 0) : Math.pow(Math.max(0, Math.sin(t * 0.7 - i * 0.785)), 6) * 0.75; });
  }, 0.34),

  cards: () => thing((g) => { // a year of green squares, standing up
    const bars = [];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) {
      const v = hash(i * 7 + j * 3);
      const b = put(g, box(0.29, 1, 0.29), lit(new THREE.Color().setHSL(0.27 + v * 0.06, 0.5, 0.34 + v * 0.34)), (i - 4) * 0.39, 0, (j - 2) * 0.39);
      bars.push([b, v, i, j]);
    }
    g.children.forEach((c) => { c.position.y = 0; });
    return (t, calm) => bars.forEach(([b, v, i, j]) => { const h = 0.12 + v * 1.5 * (calm ? 1 : 0.72 + 0.28 * Math.sin(t * 1.3 + i * 0.6 + j)); b.scale.y = h; b.position.y = h / 2 - 0.75; });
  }, 0.5),

  klyvanta: () => thing((g) => { // Markdown, page after page
    const pages = [0, 1, 2, 3].map((i) => {
      const p = new THREE.Group();
      put(p, slab(2, 2.7, 0.08, 0.04), lit([0xf6efdf, 0x8fb4d6, 0x5f8dbd, 0x3f6a9c][i]));
      if (i === 0) {
        const k = glow(0x0e2036);
        for (const s of [-0.13, 0.13]) { put(p, box(0.09, 0.72, 0.05), k, -0.5 + s, 0.75, 0.06).rotation.z = -0.12; put(p, box(0.72, 0.09, 0.05), k, -0.5, 0.75 + s, 0.06); }
        [1.5, 1.2, 1.4, 0.8].forEach((w, n) => put(p, box(w, 0.1, 0.04), lit(0x4a78a8), -0.8 + w / 2, 0.08 - n * 0.32, 0.06));
      }
      g.add(p);
      return p;
    });
    return (t, calm) => { const s = calm ? 0.7 : 0.55 + 0.45 * Math.sin(t * 0.9); pages.forEach((p, i) => p.position.set(i * 0.26 * s - 0.2, i * 0.17 * s - 0.1, -i * 0.42 * s)); };
  }),
};
