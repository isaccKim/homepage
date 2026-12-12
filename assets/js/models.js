// Voxel models for the diorama. Everything is built procedurally on an 80 x 80 grid.
// Grid coordinates: x and z run 0..79, y = 0 is the first layer above the ground.
// The ground's top layer sits at y = -1. One voxel is VS world units (the tile is 48 wide).

export const N = 80;
export const VS = 48 / N;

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

// ---------------------------------------------------------------- layout
// road along the right side, a campfire plaza in the middle, a running track along the front
export const FIRE = { x: 34, z: 40 };
const PLAZA_R = 8.6;

export function surfaceType(x, z) {
  if (x >= 60 && x <= 74) return 'road';
  if (x >= 56 && x <= 59) return 'walk';
  if (z >= 70 && z <= 77 && x >= 2 && x <= 52) return 'track';
  if (Math.hypot(x - FIRE.x, z - FIRE.z) <= PLAZA_R) return 'plaza';
  if (z >= 38 && z <= 41 && x >= 42 && x <= 55) return 'path';          // plaza -> sidewalk
  if (x >= 28 && x <= 31 && z >= 29 && z <= 32) return 'path';          // plaza -> poster
  return 'grass';
}

function road(x, z, r) {
  const asphalt = () => vary(pick(r, C.asphalt), r, 0.03);
  if (x === 60 || x === 74) return C.gutter;
  if (z >= 64 && z <= 68 && x >= 62 && x <= 72) return x % 2 === 0 ? C.lineW : asphalt();
  if (z === 62 && x >= 61 && x <= 66) return C.lineW;
  if (x === 67) return C.lineY;
  if (x === 61 || x === 73) return z % 5 === 0 ? asphalt() : C.lineW;
  return asphalt();
}

export function buildGround(r, occupied) {
  const v = new Vox();
  for (let x = 0; x < N; x++) {
    for (let z = 0; z < N; z++) {
      const t = surfaceType(x, z);
      let top;
      if (t === 'road') top = road(x, z, r);
      else if (t === 'walk') top = C.concrete;
      else if (t === 'track') top = (z === 70 || z === 77 || z === 73 || x === 46) ? C.trackLine : vary(pick(r, C.track), r, 0.04);
      else if (t === 'plaza') top = r() < 0.12 ? vary(0x9c8c76, r, 0.08) : vary(pick(r, [0x8a6a4a, 0x7f6043, 0x957452]), r, 0.04);
      else if (t === 'path') top = vary(pick(r, C.path), r, 0.03);
      else {
        top = vary(pick(r, C.grass), r, 0.05);
        const q = r();
        if (q < 0.012) top = C.yellow;
        else if (q < 0.022) top = C.white;
        else if (q < 0.028) top = C.petal;
      }
      v.set(x, -1, z, top);

      if (t === 'walk') {
        const c = x === 59 ? C.curb : ((x + z) % 2 ? C.paver[0] : C.paver[1]);
        v.set(x, 0, z, vary(c, r, 0.025));
      }
      if (t === 'grass' && !occupied.has(x + ',' + z) && r() < 0.045 && x > 1 && z > 1) {
        v.set(x, 0, z, vary(pick(r, C.tuft), r, 0.06));
      }

      const edge = x === 0 || z === 0 || x === N - 1 || z === N - 1;
      if (!edge) continue;
      for (let y = -2; y >= -6; y--) {
        let c;
        if (y === -2 && (t === 'road' || t === 'walk')) c = vary(pick(r, C.gravel), r, 0.05);
        else if (y === -2 && t === 'track') c = 0x7d3d2e;
        else if (y >= -3) c = vary(pick(r, C.soil), r, 0.05);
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
  const hedge = () => vary(pick(r, C.hedge), r, 0.06);

  // low hedges along the back edges
  s.box(0, 0, 14, 1, 1, 66, hedge);
  s.box(8, 0, 0, 40, 1, 1, hedge);
  // a few round bushes
  for (const [bx, bz, br] of [[5, 6, 2.6], [50, 5, 2.4], [52, 27, 2.2], [6, 62, 2.3], [50, 58, 2.0]]) {
    for (let x = Math.floor(bx - br); x <= Math.ceil(bx + br); x++)
      for (let z = Math.floor(bz - br); z <= Math.ceil(bz + br); z++)
        for (let y = 0; y <= Math.ceil(br); y++)
          if (Math.hypot(x - bx, (y + 0.3) * 1.25, z - bz) <= br) s.set(x, y, z, hedge());
  }

  // campfire: stone ring, crossed logs, embers
  const { x: fx, z: fz } = FIRE;
  for (let a = 0; a < 24; a++) {
    const ang = (a / 24) * Math.PI * 2, x = Math.round(fx + Math.cos(ang) * 3.6), z = Math.round(fz + Math.sin(ang) * 3.6);
    s.set(x, 0, z, vary(pick(r, [0x8f8a84, 0x7a756f, 0xa39e97]), r, 0.06));
    if (a % 3 === 0) s.set(x, 1, z, vary(0x8a857f, r, 0.08));
  }
  s.box(fx - 2, 0, fz - 2, fx + 2, 0, fz + 2, () => vary(0x2a1c14, r, 0.1));
  for (const [x, z] of [[fx - 1, fz], [fx + 1, fz + 1], [fx, fz - 1], [fx + 2, fz - 1]]) { s.del(x, 0, z); g.set(x, 0, z, 0xff6a1a); }
  s.box(fx - 3, 1, fz, fx + 3, 1, fz, (x) => vary(x % 2 ? 0x6b4527 : 0x5a3a22, r, 0.05));
  s.box(fx, 1, fz - 3, fx, 1, fz + 3, (x, y, z) => vary(z % 2 ? 0x6b4527 : 0x5a3a22, r, 0.05));
  s.set(fx - 3, 1, fz, 0xc9a173); s.set(fx + 3, 1, fz, 0xc9a173); s.set(fx, 1, fz - 3, 0xc9a173); s.set(fx, 1, fz + 3, 0xc9a173);

  // log seats around the fire
  const log = (x0, z0, x1, z1) => {
    s.box(x0, 0, z0, x1, 1, z1, (x, y, z) => vary(y === 1 ? 0x7a4e2c : 0x5f3c22, r, 0.05));
    if (x0 === x1) { s.box(x0, 0, z0, x0, 1, z0, 0xd2ab7c); s.box(x0, 0, z1, x0, 1, z1, 0xd2ab7c); }
    else { s.box(x0, 0, z0, x0, 1, z0, 0xd2ab7c); s.box(x1, 0, z0, x1, 1, z0, 0xd2ab7c); }
  };
  log(29, 47, 39, 48);
  log(26, 35, 27, 45);

  // street lamp on the sidewalk
  s.box(57, 1, 36, 57, 13, 36, C.dark);
  s.box(57, 1, 35, 57, 1, 37, C.dark);
  s.box(58, 13, 36, 60, 13, 36, C.dark);
  s.box(60, 12, 36, 61, 12, 36, 0x30343c);
  g.box(60, 11, 36, 61, 11, 36, 0xffd28a);

  // traffic cones on the far lane
  for (const [cx, cz] of [[70, 23], [70, 27], [71, 31]]) {
    s.box(cx - 1, 0, cz - 1, cx + 1, 0, cz + 1, 0xd65a1e);
    s.set(cx, 1, cz, 0xff7b25); s.set(cx, 2, cz, 0xf4f4f4); s.set(cx, 3, cz, 0xff7b25);
  }

  // flames: three frames, swapped quickly for a flicker
  const flames = [0, 1, 2].map((k) => {
    const f = new Vox(), rr = rng(97 + k * 13);
    const col = [0xffe27a, 0xffb43a, 0xff7a22, 0xff4a18];
    for (let y = 2; y <= 8; y++) {
      const rad = Math.max(0.4, 2.3 - (y - 2) * 0.36 + (rr() - 0.5) * 0.5);
      for (let x = fx - 3; x <= fx + 3; x++)
        for (let z = fz - 3; z <= fz + 3; z++) {
          const d = Math.hypot(x - fx + (rr() - 0.5) * 0.6, z - fz + (rr() - 0.5) * 0.6);
          if (d > rad || rr() < 0.12 + (y - 2) * 0.06) continue;
          const ci = Math.min(3, Math.floor(d / Math.max(rad, 0.01) * 2 + (y - 2) * 0.35));
          f.set(x, y, z, col[ci]);
        }
    }
    return f;
  });

  return { s, g, flames, fireLight: [fx, 3, fz] };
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

  // ---------- running: a runner mid-stride heading for a finish arch on the track
  {
    const s = new Vox(), g = new Vox();
    const SKIN = 0xf0c4a0, HAIR = 0x221915, SHIRT = 0xff6b35, SHORTS = 0x1c1f2b, SHOE = 0xf5f5f5, SHOE2 = 0x2f7df0;
    const c = 33, z0 = 72; // body centre x, body z 72..73 (runs toward +x)
    // front leg (z 73): thigh forward, shin down, foot planted
    s.set(c + 1, 5, 73, SHORTS); s.set(c + 2, 4, 73, SKIN); s.set(c + 2, 3, 73, SKIN); s.set(c + 2, 2, 73, SKIN);
    s.set(c + 2, 1, 73, SHOE2); s.set(c + 2, 0, 73, SHOE); s.set(c + 3, 0, 73, SHOE); s.set(c + 3, 1, 73, SHOE2);
    // back leg (z 72): pushing off, foot kicked up behind
    s.set(c - 1, 5, z0, SHORTS); s.set(c - 2, 4, z0, SKIN); s.set(c - 3, 4, z0, SKIN); s.set(c - 4, 5, z0, SKIN);
    s.set(c - 5, 5, z0, SHOE2); s.set(c - 5, 6, z0, SHOE2); s.set(c - 6, 5, z0, SHOE);
    // shorts and torso (leaning forward)
    s.box(c - 1, 6, 72, c + 1, 7, 73, SHORTS);
    s.box(c - 1, 8, 72, c + 1, 10, 73, () => vary(SHIRT, r, 0.03));
    s.box(c, 11, 72, c + 2, 12, 73, () => vary(SHIRT, r, 0.03));
    s.set(c + 1, 9, 73, 0xffffff); s.set(c + 1, 9, 72, 0xffffff); // race bib
    s.set(c, 9, 73, 0xffffff);
    // arms: near arm swings back, far arm forward
    s.set(c - 1, 11, 74, SHIRT); s.set(c - 2, 10, 74, SKIN); s.set(c - 3, 9, 74, SKIN); s.set(c - 3, 10, 74, SKIN);
    s.set(c + 2, 11, 71, SHIRT); s.set(c + 3, 10, 71, SKIN); s.set(c + 4, 11, 71, SKIN);
    // head
    s.box(c, 13, 71, c + 3, 16, 74, (x, y, z) => {
      if (y === 16 || x === c) return HAIR;
      if (y === 15) return 0xffffff;                 // headband
      return SKIN;
    });
    s.set(c + 3, 14, 72, 0x1b1b1b); s.set(c + 3, 14, 74, 0x1b1b1b); // eyes (facing +x)
    s.set(c + 3, 13, 73, 0xd9907a);

    // finish arch over the track
    const POST = 0xe9edf2;
    s.box(46, 0, 69, 46, 11, 69, POST); s.box(46, 0, 78, 46, 11, 78, POST);
    s.box(45, 0, 69, 47, 0, 69, 0x9aa1ad); s.box(45, 0, 78, 47, 0, 78, 0x9aa1ad);
    s.box(46, 10, 69, 46, 13, 78, (x, y, z) => (y === 10 || y === 13 || z === 69 || z === 78) ? POST : 0x15192a);
    O.running = { s, g, plane: { center: [46.5, 11.5, 73.5], size: [8, 2], face: '+x' } };
  }

  // ---------- music: an acoustic guitar on a stand and a small amp by the fire
  {
    const s = new Vox(), g = new Vox();
    const TOP = 0xe2b072, SIDE = 0x9a5a2e, NECK = 0x5a3520, HEAD = 0x3a2416, DARK = 0x1a1a1e;
    const cx = 46, zf = 34; // guitar front face z = 34, body z 33..34
    const rows = { 2: [44, 48], 3: [43, 49], 4: [43, 49], 5: [43, 49], 6: [44, 48], 7: [45, 47], 8: [44, 48], 9: [44, 48], 10: [45, 47] };
    for (const [y, [x0, x1]] of Object.entries(rows))
      for (let x = x0; x <= x1; x++) { s.set(x, +y, 33, SIDE); s.set(x, +y, zf, (x === x0 || x === x1) ? SIDE : vary(TOP, r, 0.03)); }
    s.set(cx, 8, zf, DARK); s.set(cx, 9, zf, DARK);                 // sound hole
    s.box(cx - 1, 4, zf, cx + 1, 4, zf, 0x4a2a17);                  // bridge
    s.box(cx, 11, zf, cx, 19, zf, NECK);
    s.box(cx - 1, 20, zf, cx + 1, 22, zf, HEAD);
    s.set(cx - 2, 21, zf, 0xc9ccd2); s.set(cx + 2, 21, zf, 0xc9ccd2); s.set(cx - 2, 20, zf, 0xc9ccd2); s.set(cx + 2, 20, zf, 0xc9ccd2);
    // stand
    s.box(44, 0, 33, 44, 1, 33, DARK); s.box(48, 0, 33, 48, 1, 33, DARK); s.box(44, 1, 34, 48, 1, 34, DARK);
    s.box(cx, 2, 32, cx, 14, 32, DARK); s.box(cx, 0, 31, cx, 1, 31, DARK);
    // amp
    s.box(50, 0, 32, 54, 4, 35, (x, y, z) => (z === 35 && y >= 1 && y <= 3 && x >= 51 && x <= 53) ? 0x3b3d44 : 0x1c1c20);
    s.box(51, 4, 35, 53, 4, 35, 0xd9b16a);
    g.set(53, 4, 35, 0xff4040);
    O.music = { s, g };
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

  // move the original 48-grid objects to their places on the 80 grid
  const move = (o, dx, dz) => {
    for (const k of ['s', 'g']) {
      const nv = new Vox();
      for (const [x, y, z, c] of o[k].list()) nv.set(x + dx, y, z + dz, c);
      o[k] = nv;
    }
    if (o.plane) o.plane = { ...o.plane, center: [o.plane.center[0] + dx, o.plane.center[1], o.plane.center[2] + dz] };
    if (o.lidar) o.lidar = [o.lidar[0] + dx, o.lidar[1], o.lidar[2] + dz];
  };
  move(O.about, 8, 4);
  move(O.publications, 8, 4);
  move(O.medical, 18, 2);
  move(O.research, 28, 27);
  move(O.news, 28, 9);
  move(O.education, 3, 22);
  move(O.awards, 7, 25);
  move(O.contact, 28, 30);

  return O;
}
