// Voxel models for the diorama. Everything is built procedurally on a 48 x 48 grid.
// Grid coordinates: x and z run 0..47, y = 0 is the first layer above the ground.
// The ground's top layer sits at y = -1.

export const N = 48;

export class Vox {
  constructor() { this.m = new Map(); }
  set(x, y, z, c) { this.m.set(x + ',' + y + ',' + z, [x, y, z, c]); return this; }
  has(x, y, z) { return this.m.has(x + ',' + y + ',' + z); }
  del(x, y, z) { this.m.delete(x + ',' + y + ',' + z); return this; }
  box(x0, y0, z0, x1, y1, z1, c) {
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++)
        for (let z = z0; z <= z1; z++)
          this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
    return this;
  }
  list() { return [...this.m.values()]; }
}

export function rng(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function vary(hex, r, amt = 0.06) {
  const f = 1 + (r() * 2 - 1) * amt;
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return (c((hex >> 16) & 255) << 16) | (c((hex >> 8) & 255) << 8) | c(hex & 255);
}
const pick = (r, a) => a[Math.floor(r() * a.length)];

// ---------------------------------------------------------------- palette
const C = {
  grass: [0x4a8a3b, 0x438236, 0x529444, 0x3e7633, 0x58994a],
  tuft: [0x3a6e2f, 0x67a84f, 0x4f8f3e],
  petal: 0xf7b6cf, petal2: 0xfbd2e1, yellow: 0xffd95e, white: 0xf3f1ea,
  soil: [0x6a4529, 0x62401f, 0x6e4a2c], soil2: [0x553722, 0x5b3b24], soil3: [0x46301d, 0x4b321f],
  stone: 0x8a8077, gravel: [0x77726a, 0x6b665f, 0x827c73],
  asphalt: [0x3a3e47, 0x363a42, 0x40444d, 0x3c4049], gutter: 0x2c2f36,
  lineW: 0xe8e8e2, lineY: 0xf2c14e,
  paver: [0xbcb7ad, 0xb1aca2], curb: 0x9a958d, concrete: 0xa7a299,
  track: [0xb5553f, 0xad4f3a, 0xbb5b44], trackLine: 0xf1ece4, path: [0xcfc7b6, 0xc4bcab, 0xd6cfbf],
  bark: 0x5a3a24, bark2: 0x4a2f1d,
  blossom: [0xf8b4cf, 0xf49ac1, 0xfcc8dc, 0xf7a8c8, 0xf9bdd5, 0xef8fb6],
  hedge: [0x2f6b32, 0x356f35, 0x2a6230, 0x3a7a3a],
  steel: 0x8d949e, steel2: 0x7b828c, dark: 0x24272e,
};

// ---------------------------------------------------------------- ground
export function surfaceType(x, z) {
  if (x >= 32 && x <= 46) return 'road';
  if (x >= 28 && x <= 31) return 'walk';
  if (z >= 42 && z <= 46 && x >= 1 && x <= 26) return 'track';
  if (z >= 24 && z <= 26 && x >= 3 && x <= 27) return 'path';
  return 'grass';
}

const TREES = [
  { x: 7, z: 7, spheres: [[7, 12, 7, 5.6], [3.5, 10.5, 9, 3.4], [10.5, 10.5, 4.5, 3.4], [8, 15.5, 8.5, 3.6], [4.5, 13, 4, 3.2]] },
  { x: 21, z: 3, spheres: [[21, 10, 4, 3.9], [18, 9, 3.5, 2.8], [24, 9.5, 5, 2.6], [21.5, 12.5, 3.5, 2.7]] },
];

function road(x, z, r) {
  if (x === 32 || x === 46) return C.gutter;
  if (z >= 37 && z <= 41 && x >= 34 && x <= 44) return x % 2 === 0 ? C.lineW : vary(pick(r, C.asphalt), r, 0.03);
  if (z === 35 && x >= 34 && x <= 38) return C.lineW;
  if (x === 39) return C.lineY;
  if (x === 33 || x === 45) return z % 4 === 0 ? vary(pick(r, C.asphalt), r, 0.03) : C.lineW;
  return vary(pick(r, C.asphalt), r, 0.03);
}

export function buildGround(r, occupied) {
  const v = new Vox();
  const nearTree = (x, z) => Math.min(...TREES.map(t => Math.hypot(x - t.x, z - t.z)));
  for (let x = 0; x < N; x++) {
    for (let z = 0; z < N; z++) {
      const t = surfaceType(x, z);
      let top;
      if (t === 'road') top = road(x, z, r);
      else if (t === 'walk') top = C.concrete;
      else if (t === 'track') {
        const lane = z === 44 || (x === 20);
        top = lane ? C.trackLine : vary(pick(r, C.track), r, 0.04);
      } else if (t === 'path') top = vary(pick(r, C.path), r, 0.03);
      else {
        top = vary(pick(r, C.grass), r, 0.05);
        const d = nearTree(x, z);
        const pPetal = d < 7 ? 0.28 * (1 - d / 7) + 0.03 : 0.025;
        const q = r();
        if (q < pPetal) top = r() < 0.6 ? C.petal : C.petal2;
        else if (q < pPetal + 0.012) top = C.yellow;
        else if (q < pPetal + 0.02) top = C.white;
      }
      v.set(x, -1, z, top);

      // raised sidewalk pavers
      if (t === 'walk') {
        const c = x === 31 ? C.curb : ((x + z) % 2 ? C.paver[0] : C.paver[1]);
        v.set(x, 0, z, vary(c, r, 0.025));
      }

      // grass tufts
      if (t === 'grass' && !occupied.has(x + ',' + z) && r() < 0.05 && x > 0 && z > 0) {
        v.set(x, 0, z, vary(pick(r, C.tuft), r, 0.06));
      }

      // the cut faces (only the outer ring is ever visible)
      const edge = x === 0 || z === 0 || x === N - 1 || z === N - 1;
      if (!edge) continue;
      for (let y = -2; y >= -6; y--) {
        let c;
        if (y === -2 && (t === 'road' || t === 'walk')) c = vary(pick(r, C.gravel), r, 0.05);
        else if (y === -2 && t === 'track') c = 0x7d3d2e;
        else if (y >= -4) c = vary(pick(r, C.soil), r, 0.05);
        else if (y >= -5) c = vary(pick(r, C.soil2), r, 0.05);
        else c = vary(pick(r, C.soil3), r, 0.05);
        if (y < -2 && r() < 0.06) c = vary(C.stone, r, 0.1);
        v.set(x, y, z, c);
      }
    }
  }
  return v;
}

// ---------------------------------------------------------------- decor (non-interactive)
export function buildDecor(r) {
  const s = new Vox(), g = new Vox();

  // cherry trees
  for (const t of TREES) {
    const tall = t.spheres[0][1] - 2;
    s.box(t.x - 1, 0, t.z - 1, t.x, tall, t.z, (x, y, z) => vary(y % 3 ? C.bark : C.bark2, r, 0.06));
    // a couple of branches
    s.box(t.x - 3, tall - 1, t.z, t.x - 2, tall - 1, t.z, C.bark);
    s.box(t.x + 1, tall, t.z - 1, t.x + 2, tall, t.z - 1, C.bark);
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const [cx, cy, cz, rad] of t.spheres) {
      minX = Math.min(minX, Math.floor(cx - rad)); maxX = Math.max(maxX, Math.ceil(cx + rad));
      minY = Math.min(minY, Math.floor(cy - rad)); maxY = Math.max(maxY, Math.ceil(cy + rad));
      minZ = Math.min(minZ, Math.floor(cz - rad)); maxZ = Math.max(maxZ, Math.ceil(cz + rad));
    }
    for (let x = Math.max(0, minX); x <= Math.min(N - 1, maxX); x++)
      for (let y = Math.max(2, minY); y <= maxY; y++)
        for (let z = Math.max(0, minZ); z <= Math.min(N - 1, maxZ); z++) {
          let best = 1e9;
          for (const [cx, cy, cz, rad] of t.spheres) best = Math.min(best, Math.hypot(x - cx, (y - cy) * 1.15, z - cz) / rad);
          if (best > 1) continue;
          if (best > 0.82 && r() < 0.35) continue; // ragged edge
          let c = vary(pick(r, C.blossom), r, 0.05);
          if (r() < 0.04) c = 0xffffff;
          if (y < 8 && r() < 0.25) c = vary(0xe07fa6, r, 0.05);
          s.set(x, y, z, c);
        }
  }

  // hedges along the back edges
  s.box(0, 0, 15, 1, 1, 38, () => vary(pick(r, C.hedge), r, 0.06));
  s.box(11, 0, 0, 16, 1, 1, () => vary(pick(r, C.hedge), r, 0.06));
  for (let i = 0; i < 18; i++) { // petals stuck on the hedges
    const z = 15 + Math.floor(r() * 24); s.set(r() < 0.5 ? 0 : 1, 1, z, C.petal);
  }

  // street lamp on the sidewalk
  s.box(29, 1, 20, 29, 13, 20, C.dark);
  s.box(29, 1, 19, 29, 1, 21, C.dark);
  s.box(30, 13, 20, 32, 13, 20, C.dark);
  s.box(32, 12, 20, 33, 12, 20, 0x30343c);
  g.box(32, 11, 20, 33, 11, 20, 0xffd28a);

  // traffic cones on the far lane
  for (const [cx, cz] of [[42, 11], [42, 15], [43, 19]]) {
    s.box(cx - 1, 0, cz - 1, cx + 1, 0, cz + 1, 0xd65a1e);
    s.set(cx, 1, cz, 0xff7b25); s.set(cx, 2, cz, 0xf4f4f4); s.set(cx, 3, cz, 0xff7b25);
  }

  // bench with a laptop
  s.box(18, 2, 31, 25, 2, 32, (x) => vary(x % 2 ? 0x9c6b3f : 0x8f6038, r, 0.04));
  s.box(18, 3, 30, 25, 4, 30, (x, y) => vary(y === 4 ? 0x9c6b3f : 0x8f6038, r, 0.04));
  for (const lx of [18, 25]) { s.box(lx, 0, 31, lx, 1, 31, C.dark); s.box(lx, 0, 32, lx, 1, 32, C.dark); }
  s.box(21, 3, 31, 23, 3, 32, 0x9aa1ad);          // laptop base
  s.box(21, 4, 31, 23, 5, 31, 0x9aa1ad);          // lid
  g.box(21, 4, 32, 23, 5, 32, 0x2a6f99);          // glowing screen (facing +z)

  return { s, g };
}

// ---------------------------------------------------------------- interactive objects
export function buildObjects(r) {
  const O = {};

  // ---------- about: a voxel Seokwon in front of his poster
  {
    const s = new Vox(), g = new Vox();
    const SKIN = 0xf0c4a0, HAIR = 0x221915, NAVY = 0x1b2442, JEANS = 0x2a3a58, SHOE = 0x18181b;
    const WHITE = 0xf4f4f4, ORANGE = 0xff7a1a;
    // shoes and legs
    s.box(20, 0, 21, 21, 0, 23, SHOE); s.box(22, 0, 21, 23, 0, 23, SHOE);
    s.box(20, 1, 21, 23, 4, 22, (x) => vary(x === 21 || x === 22 ? 0x26344f : JEANS, r, 0.04));
    // torso, arms
    s.box(20, 5, 21, 23, 8, 22, () => vary(NAVY, r, 0.03));
    s.box(19, 7, 21, 19, 8, 22, NAVY); s.box(24, 7, 21, 24, 8, 22, NAVY);
    s.box(19, 5, 21, 19, 6, 22, SKIN); s.box(24, 5, 21, 24, 6, 22, SKIN);
    s.set(24, 5, 22, 0x1d1d1f); s.set(24, 5, 21, 0x1d1d1f); // watch
    // collar, lanyard and badge (front face is z = 22)
    s.set(21, 8, 22, WHITE); s.set(22, 8, 22, WHITE);
    s.set(20, 8, 22, ORANGE); s.set(23, 8, 22, ORANGE);
    s.set(21, 7, 22, ORANGE); s.set(22, 7, 22, ORANGE);
    s.set(21, 6, 22, ORANGE); s.set(22, 6, 22, ORANGE);
    s.box(21, 4, 23, 22, 5, 23, WHITE); s.set(21, 5, 23, 0x3b6fd8); s.set(22, 5, 23, 0x3b6fd8);
    s.set(23, 6, 22, 0xe9eef7); // little logo on the polo
    // neck
    s.box(21, 9, 21, 22, 9, 22, SKIN);
    // head 6 x 6 x 6
    s.box(19, 10, 19, 24, 15, 24, (x, y, z) => {
      if (y === 15) return HAIR;
      if (z === 19) return HAIR;
      if ((x === 19 || x === 24) && (z <= 21 || y >= 13)) return HAIR;
      if (z === 24 && y === 14) return HAIR;
      if (z === 24 && y === 13 && (x === 19 || x === 24)) return HAIR;
      return SKIN;
    });
    s.box(20, 16, 20, 23, 16, 23, HAIR); s.set(20, 14, 25, HAIR); s.set(21, 14, 25, HAIR);
    // face (z = 24)
    s.set(20, 13, 24, 0x2a1d17); s.set(23, 13, 24, 0x2a1d17);       // brows
    s.set(20, 12, 24, 0x1b1b1b); s.set(23, 12, 24, 0x1b1b1b);       // eyes
    s.set(20, 11, 24, 0xf2a9a0); s.set(23, 11, 24, 0xf2a9a0);       // cheeks
    s.set(21, 10, 24, WHITE); s.set(22, 10, 24, WHITE);             // big smile
    s.set(20, 10, 24, 0xd9907a); s.set(23, 10, 24, 0xd9907a);
    s.set(19, 11, 22, 0xe8b893); s.set(24, 11, 22, 0xe8b893);       // ears
    O.about = { s, g };
  }

  // ---------- publications: the CVPR poster board (texture is added in main.js)
  {
    const s = new Vox(), g = new Vox();
    s.box(5, 3, 17, 18, 14, 17, () => vary(0x3f4b46, r, 0.03));
    for (const lx of [6, 17]) { s.box(lx, 0, 17, lx, 2, 17, C.dark); s.box(lx, 0, 16, lx, 0, 18, C.dark); }
    s.box(10, 15, 17, 13, 15, 17, 0xf0f0f0); // the number tag on top
    O.publications = { s, g, plane: { center: [11.5, 8.5, 17.5], size: [12, 10], face: '+z' } };
  }

  // ---------- medical imaging: an X-ray light box (faces +x)
  {
    const s = new Vox(), g = new Vox();
    s.box(25, 3, 10, 25, 11, 15, (x, y, z) => (y === 3 || y === 11 || z === 10 || z === 15) ? vary(0xd5dbe2, r, 0.03) : 0x101820);
    s.box(24, 4, 11, 24, 10, 14, 0xb9c0c9);
    s.box(25, 0, 12, 25, 2, 13, C.dark);
    s.box(24, 0, 11, 26, 0, 14, C.dark);
    O.medical = { s, g, plane: { center: [25.5, 7, 12.5], size: [4, 7], face: '+x' } };
  }

  // ---------- research: a self-driving car waiting at the crosswalk (heads +z)
  {
    const s = new Vox(), g = new Vox();
    const BODY = 0xedf1f6, TEAL = 0x1fbfae, GLASS = 0x20304a, TRIM = 0x3a3d44, TIRE = 0x1b1c20;
    s.box(34, 1, 23, 38, 2, 32, () => vary(BODY, r, 0.015));
    s.box(34, 1, 32, 38, 1, 32, TRIM); s.box(34, 1, 23, 38, 1, 23, TRIM);
    for (const wz of [24, 30]) for (const wx of [34, 38]) s.box(wx, 0, wz, wx, 1, wz + 1, TIRE);
    for (const wz of [24, 30]) for (const wx of [34, 38]) { s.set(wx, 0, wz, 0x8e959f); }
    for (let z = 25; z <= 30; z++) { s.set(34, 2, z, TEAL); s.set(38, 2, z, TEAL); }
    // cabin
    s.box(34, 3, 31, 38, 3, 32, BODY);                    // hood
    s.box(34, 3, 23, 38, 3, 24, BODY);                    // trunk
    s.box(34, 3, 25, 38, 4, 30, (x, y, z) => {
      const side = x === 34 || x === 38, end = z === 25 || z === 30;
      if (side && end) return BODY;                      // pillars
      if (side || end) return GLASS;
      return 0x161a22;
    });
    s.box(34, 5, 25, 38, 5, 30, BODY);                    // roof
    s.box(35, 6, 27, 37, 6, 28, 0x2b2e35);               // sensor base
    s.set(33, 3, 30, BODY); s.set(39, 3, 30, BODY);       // mirrors
    s.set(36, 5, 31, 0x2b2e35);                           // camera
    // lights
    s.set(36, 2, 32, 0x2b2e35);
    for (const x of [34, 35, 37, 38]) { s.del(x, 2, 32); g.set(x, 2, 32, 0xfff2c4); }
    for (const x of [34, 38]) { s.del(x, 2, 23); g.set(x, 2, 23, 0xff3b3b); }
    O.research = { s, g, lidar: [36, 7, 27.5] };
  }

  // ---------- news: a variable-message sign gantry over the road
  {
    const s = new Vox(), g = new Vox();
    s.box(30, 1, 5, 30, 16, 6, (x, y) => vary(y % 4 ? C.steel : C.steel2, r, 0.03));
    s.box(47, 0, 5, 47, 16, 6, (x, y) => vary(y % 4 ? C.steel : C.steel2, r, 0.03));
    s.box(30, 16, 5, 47, 16, 6, () => vary(C.steel, r, 0.03));
    s.box(31, 15, 5, 46, 15, 5, C.steel2);
    s.box(32, 8, 5, 46, 14, 6, (x, y) => (y === 8 || y === 14 || x === 32 || x === 46) ? 0x2a2e37 : 0x14161b);
    O.news = { s, g, plane: { center: [39, 11, 6.5], size: [13, 5], face: '+z' } };
  }

  // ---------- education: books and a graduation cap
  {
    const s = new Vox(), g = new Vox();
    const PAGE = 0xefe6d2;
    s.box(4, 0, 28, 9, 1, 33, (x, y, z) => (x === 9 || z === 33) && y === 1 ? PAGE : vary(0x9b1d35, r, 0.04)); // KHU crimson
    s.box(5, 2, 28, 9, 3, 32, (x, y, z) => (x === 9 || z === 32) && y === 2 ? PAGE : vary(0x2f5d9e, r, 0.04));  // Handong blue
    s.box(4, 4, 29, 8, 4, 33, (x, y, z) => (x === 8 || z === 33) ? PAGE : vary(0x3c7a52, r, 0.04));
    s.box(5, 5, 29, 8, 5, 32, 0x1b1b20);                  // cap
    s.box(4, 6, 28, 9, 6, 33, 0x24242c);                  // mortarboard
    s.set(6, 7, 30, 0xf2c14e); s.set(7, 7, 31, 0xf2c14e); // button
    s.box(8, 7, 31, 9, 7, 31, 0xf2c14e);                  // tassel cord
    s.box(10, 4, 31, 10, 6, 31, 0xf2c14e); s.set(10, 3, 31, 0xffd86b);
    O.education = { s, g };
  }

  // ---------- awards: a trophy
  {
    const s = new Vox(), g = new Vox();
    const GOLD = 0xf2c14e, GOLD2 = 0xd9a232, HI = 0xffe28a;
    s.box(12, 0, 31, 16, 1, 35, (x, y) => vary(y === 1 ? 0x6b4a2e : 0x5b3d25, r, 0.04));
    s.box(13, 2, 32, 15, 2, 34, 0x2b2b30);
    s.set(14, 3, 33, GOLD2); s.set(14, 4, 33, GOLD);
    s.box(13, 5, 32, 15, 5, 34, GOLD2);
    for (let y = 6; y <= 9; y++)
      for (let x = 12; x <= 16; x++)
        for (let z = 31; z <= 35; z++) {
          const edge = x === 12 || x === 16 || z === 31 || z === 35;
          const corner = (x === 12 || x === 16) && (z === 31 || z === 35);
          if (corner && y === 6) continue;
          if (y === 6 || edge) s.set(x, y, z, (x === 16 || z === 35) ? HI : vary(GOLD, r, 0.04));
        }
    s.box(13, 6, 32, 15, 6, 34, 0x9c7420);
    s.box(11, 7, 33, 11, 8, 33, GOLD); s.box(17, 7, 33, 17, 8, 33, GOLD);
    O.awards = { s, g };
  }

  // ---------- running: shoes on the track and a distance board
  {
    const s = new Vox(), g = new Vox();
    const UP = 0xff6b35, UP2 = 0xff8a4d, SOLE = 0xf5f5f5, OUT = 0x26262b;
    const shoe = (x0, z0) => {
      s.box(x0, 0, z0, x0 + 4, 0, z0 + 1, (x) => x === x0 + 4 ? OUT : SOLE);
      s.box(x0, 1, z0, x0 + 4, 1, z0 + 1, (x) => vary(x === x0 + 4 ? UP2 : UP, r, 0.03));
      s.box(x0, 2, z0, x0 + 2, 2, z0 + 1, (x) => x === x0 + 2 ? 0xffffff : UP);
      s.set(x0, 3, z0, UP); s.set(x0, 3, z0 + 1, UP);
      s.set(x0 + 3, 1, z0 + 1, 0xffffff);
    };
    shoe(9, 43); shoe(11, 45);
    s.box(14, 0, 41, 14, 2, 41, C.dark); s.box(19, 0, 41, 19, 2, 41, C.dark);
    s.box(14, 3, 41, 19, 6, 41, 0x1d2a3a);
    O.running = { s, g, plane: { center: [16.5, 4.5, 41.5], size: [5.4, 3.6], face: '+z' } };
  }

  // ---------- contact: a red Korean postbox on the sidewalk
  {
    const s = new Vox(), g = new Vox();
    const RED = 0xd62828, RED2 = 0xb71f1f;
    s.box(29, 1, 34, 31, 5, 36, (x, y) => vary(y === 1 ? RED2 : RED, r, 0.03));
    s.box(29, 6, 35, 31, 6, 35, RED); s.set(30, 6, 34, RED); s.set(30, 6, 36, RED);
    s.box(29, 5, 36, 31, 5, 36, 0x3a0d0d); // letter slot
    s.set(30, 3, 36, 0xffffff); s.set(29, 3, 36, 0xffffff); s.set(31, 3, 36, 0xffffff); s.set(30, 2, 36, 0xffffff);
    s.set(31, 3, 35, 0xffffff); s.set(31, 3, 34, 0xffffff);
    O.contact = { s, g };
  }

  return O;
}
