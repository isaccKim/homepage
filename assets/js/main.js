import * as THREE from './vendor/three-bundle.min.js';
import { N, VS, rng, buildGround, buildDecor, buildObjects } from './models.js';
import { OBJECTS, WALL_DEFAULT } from './objects.js';

const OFF = (N - 1) / 2;          // grid -> world offset (voxel centres)
const HALF = (N * VS) / 2;        // half the tile size in world units (24)
const WALL_H = 24;
const BOTTOM = -6.5 * VS;
const BG = 0x1f2757;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const $ = (s) => document.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* =====================================================================
   Pages, menu and routing (these work even when WebGL is unavailable)
   ===================================================================== */
const router = setupPages();
setupMenu();

init().catch((err) => {
  console.error(err);
  $('#loader')?.remove();
  $('#fallback').hidden = false;
  $('#labelsBtn').hidden = true;
});

function setupPages() {
  const wrap = $('#pagesWrap'), name = $('#winName'), body = $('#winBody');
  let lastFocus = null;

  function applyFilter(f) {
    document.querySelectorAll('#page-publications .filter').forEach((b) => {
      const on = b.dataset.filter === f;
      b.classList.toggle('active', on); b.setAttribute('aria-selected', on);
    });
    document.querySelectorAll('#page-publications [data-tags]').forEach((el) => {
      el.hidden = !(f === 'all' || el.dataset.tags.split(' ').includes(f));
    });
  }
  function open(page, sub) {
    const el = document.getElementById('page-' + page);
    if (!el) return close(true);
    document.querySelectorAll('.page.active').forEach((p) => p.classList.remove('active'));
    el.classList.add('active');
    name.textContent = el.dataset.title || page;
    if (page === 'publications') applyFilter(sub || 'all');
    if (wrap.hidden) { lastFocus = document.activeElement; wrap.hidden = false; }
    document.body.classList.add('win-open');
    body.scrollTop = 0;
    $('#win').focus({ preventScroll: true });
    document.title = (el.dataset.title || page).replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) + ' · Seokwon Kim';
  }
  function close(silent) {
    if (wrap.hidden) return;
    document.querySelectorAll('.video iframe').forEach((f) => f.remove()); // stop playback
    document.querySelectorAll('.video').forEach((v) => { if (!v.querySelector('.yt')) v.prepend(v._btn); });
    wrap.hidden = true;
    document.body.classList.remove('win-open');
    document.title = 'Seokwon Kim';
    if (!silent && location.hash) { try { history.pushState(null, '', location.pathname + location.search); } catch { location.hash = ''; } }
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  function route() {
    const m = location.hash.match(/^#\/([\w-]+)(?:\/([\w-]+))?/);
    if (m) open(m[1], m[2]); else close(true);
  }
  function go(page, sub) {
    const h = '#/' + page + (sub ? '/' + sub : '');
    if (location.hash === h) route(); else location.hash = h;
  }

  window.addEventListener('hashchange', route);
  window.addEventListener('popstate', route);
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !wrap.hidden) close(); });

  // publications: filters, BibTeX, et al.
  document.querySelectorAll('#page-publications .filter').forEach((b) =>
    b.addEventListener('click', () => {
      applyFilter(b.dataset.filter);
      try { history.replaceState(null, '', '#/publications' + (b.dataset.filter === 'all' ? '' : '/' + b.dataset.filter)); } catch { /* sandboxed preview */ }
    }));
  document.querySelectorAll('.bib-toggle').forEach((b) => b.addEventListener('click', () => {
    const bib = b.closest('.pub').querySelector('.bib');
    bib.hidden = !bib.hidden; b.setAttribute('aria-expanded', String(!bib.hidden));
  }));
  document.querySelectorAll('.bib .copy').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.parentElement.querySelector('pre').textContent); b.textContent = 'Copied!'; }
    catch { b.textContent = 'Select & copy'; }
    setTimeout(() => (b.textContent = 'Copy'), 1500);
  }));
  document.querySelectorAll('.et-al').forEach((b) => b.addEventListener('click', () => {
    b.previousElementSibling.hidden = false; b.remove();
  }));

  // music: load the YouTube player only when asked
  document.querySelectorAll('.video .yt').forEach((b) => { b.closest('.video')._btn = b; b.addEventListener('click', () => {
    const id = b.closest('.video').dataset.yt, f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
    f.title = b.getAttribute('aria-label'); f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true;
    b.replaceWith(f);
  }); });

  route();
  return { go, isOpen: () => !wrap.hidden };
}

function setupMenu() {
  const btn = $('#menuBtn'), menu = $('#menu');
  const set = (open) => { menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); set(menu.hidden); });
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  document.addEventListener('click', (e) => { if (!menu.hidden && !e.target.closest('#menu')) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
}

/* =====================================================================
   Helpers
   ===================================================================== */
function loadImg(src) {
  return new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function pixelate(img, sx, sy, sw, sh, w, h) {
  const c = makeCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}
const toWorld = (x, y, z) => new THREE.Vector3((x - OFF) * VS, y * VS, (z - OFF) * VS);

/* =====================================================================
   Holographic walls
   ===================================================================== */
class Wall {
  constructor(side, images) {
    this.side = side; this.images = images; this.cache = new Map();
    this.c = makeCanvas(1024, Math.round(1024 * WALL_H / (2 * HALF))); this.g = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    mat.color.setScalar(1.35);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, WALL_H), mat);
    this.mesh.renderOrder = 5;
    if (side === 'left') { this.mesh.rotation.y = Math.PI / 2; this.mesh.position.set(-HALF, WALL_H / 2 - 0.5, 0); }
    else this.mesh.position.set(0, WALL_H / 2 - 0.5, -HALF);
    this.cur = null; this.anim = false; this._sz = 88;
  }
  show(content) {
    if (content === this.cur) return;
    this.cur = content; this.t0 = performance.now(); this.anim = true;
    if (reduceMotion) { this.draw(1); this.anim = false; }
  }
  update(now) {
    if (!this.anim) return;
    const p = Math.min(1, (now - this.t0) / 420);
    this.draw(p);
    if (p >= 1) this.anim = false;
  }
  grid(g) {
    const W = this.c.width, H = this.c.height, step = W / HALF;
    g.clearRect(0, 0, W, H);
    const fill = g.createLinearGradient(0, 0, 0, H);
    fill.addColorStop(0, 'rgba(80,190,255,0.10)'); fill.addColorStop(1, 'rgba(80,190,255,0.03)');
    g.fillStyle = fill; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(127,227,255,0.14)'; g.lineWidth = 1.5; g.beginPath();
    for (let x = step; x < W; x += step) { g.moveTo(x, 0); g.lineTo(x, H); }
    for (let y = H - step; y > 0; y -= step) { g.moveTo(0, y); g.lineTo(W, y); }
    g.stroke();
  }
  text(g, c, p, x0, y0) {
    const parts = [
      ...(c.title || []).map((t) => ({ t, size: 88, lh: 96, col: '#b8f3ff' })),
      ...(c.lines || []).map((t, i) => ({ t, size: 42, lh: 58, col: '#8fdcf5', gap: i === 0 ? 22 : 0 })),
    ];
    const total = parts.reduce((s, q) => s + q.t.length, 0);
    let budget = Math.ceil(total * p), y = y0, lastX = x0, lastY = y0;
    g.shadowColor = 'rgba(110,220,255,0.9)'; g.shadowBlur = 14; g.textBaseline = 'alphabetic';
    for (const q of parts) {
      y += (q.gap || 0) + q.lh;
      if (budget <= 0) break;
      const s = q.t.slice(0, budget); budget -= q.t.length;
      g.font = `${q.size}px DotGothic16`; g.fillStyle = q.col;
      g.fillText(s, x0, y);
      lastX = x0 + g.measureText(s).width + 6; lastY = y; this._sz = q.size;
    }
    if (p < 1) { g.fillStyle = '#b8f3ff'; g.fillRect(lastX, lastY - this._sz * 0.8, this._sz * 0.45, this._sz * 0.85); }
    g.shadowBlur = 0;
  }
  image(g, c, p, box) {
    const img = this.images[c.img]; if (!img) return;
    const [cx, cy, cw, ch] = c.crop || [0, 0, 1, 1];
    const sx = cx * img.naturalWidth, sy = cy * img.naturalHeight, sw = cw * img.naturalWidth, sh = ch * img.naturalHeight;
    const s = Math.min(box.w / sw, box.h / sh), dw = sw * s, dh = sh * s, dx = box.x, dy = box.y;
    const key = c.img + (c.crop || '');
    if (!this.cache.has(key)) this.cache.set(key, pixelate(img, sx, sy, sw, sh, dw / 7, dh / 7));
    g.save();
    g.beginPath(); g.rect(dx, dy, dw, dh * p); g.clip();
    g.imageSmoothingEnabled = false; g.globalAlpha = 0.9;
    g.drawImage(this.cache.get(key), dx, dy, dw, dh);
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(80,200,255,0.16)'; g.fillRect(dx, dy, dw, dh);
    g.fillStyle = 'rgba(0,12,40,0.32)';
    for (let y = dy; y < dy + dh; y += 5) g.fillRect(dx, y, dw, 2);
    g.restore();
    g.strokeStyle = 'rgba(160,240,255,0.95)'; g.lineWidth = 4; g.shadowColor = 'rgba(110,220,255,1)'; g.shadowBlur = 16;
    g.strokeRect(dx - 6, dy - 6, dw + 12, dh + 12);
    if (p < 1) { g.fillStyle = '#d8fbff'; g.fillRect(dx, dy + dh * p - 2, dw, 4); }
    g.shadowBlur = 0;
  }
  big(g, c, p, x0, y0) {
    const tb = Math.ceil(c.big.length * Math.min(1, p * 1.6));
    g.shadowColor = 'rgba(110,220,255,0.9)'; g.shadowBlur = 18;
    g.font = '132px DotGothic16';
    const fs = Math.min(132, Math.floor(132 * 660 / g.measureText(c.big).width));
    g.font = `${fs}px DotGothic16`; g.fillStyle = '#b8f3ff'; g.fillText(c.big.slice(0, tb), x0, y0 + 130);
    if (p > 0.45) {
      const sb = Math.ceil(c.small.length * Math.min(1, (p - 0.45) / 0.55));
      g.font = '44px DotGothic16'; g.fillStyle = '#8fdcf5'; g.fillText(c.small.slice(0, sb), x0 + 6, y0 + 200);
    }
    g.shadowBlur = 0;
  }
  draw(p) {
    const g = this.g, c = this.cur;
    this.grid(g);
    if (c) {
      if (this.side === 'left') this.text(g, c, p, 70, 40);
      else if (c.img) this.image(g, c, p, { x: 300, y: 40, w: 620, h: 250 });
      else if (c.big) this.big(g, c, p, 320, 20);
      else this.text(g, c, p, 320, 10);
    }
    this.tex.needsUpdate = true;
  }
}

/* =====================================================================
   Textures drawn in canvas: poster, X-ray, LED sign, distance board
   ===================================================================== */
function posterTexture(fig) {
  const c = makeCanvas(480, 400), g = c.getContext('2d');
  g.fillStyle = '#f4f6f9'; g.fillRect(0, 0, 480, 400);
  g.fillStyle = '#1c2c66'; g.fillRect(0, 0, 480, 74);
  g.fillStyle = '#fff'; g.font = '800 34px Nunito, sans-serif'; g.fillText('MonoSAOD', 20, 42);
  g.font = '700 13px Nunito, sans-serif'; g.fillText('Monocular 3D Object Detection with Sparsely Annotated Label', 20, 62);
  g.fillStyle = '#f6c56b'; g.fillRect(372, 18, 90, 34); g.fillStyle = '#1c2c66'; g.font = '800 17px Nunito, sans-serif'; g.fillText('CVPR 26', 380, 41);
  if (fig) g.drawImage(fig, 18, 88, 444, 251);
  g.fillStyle = '#c9cfdb';
  for (let i = 0; i < 4; i++) { g.fillRect(18, 350 + i * 12, 200 - (i % 2) * 40, 6); g.fillRect(250, 350 + i * 12, 210 - (i % 3) * 30, 6); }
  const small = pixelate(c, 0, 0, 480, 400, 240, 200);
  const tex = new THREE.CanvasTexture(small);
  tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function xrayTexture() {
  const c = makeCanvas(256, 448), g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (implant) => {
    g.fillStyle = '#03060c'; g.fillRect(0, 0, 256, 448);
    const halo = g.createRadialGradient(128, 230, 10, 128, 230, 230);
    halo.addColorStop(0, 'rgba(120,150,195,0.38)'); halo.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = halo; g.fillRect(0, 0, 256, 448);
    // iliac wings + sacrum
    g.fillStyle = 'rgba(190,206,225,0.30)';
    g.beginPath(); g.ellipse(26, 392, 52, 74, -0.35, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(230, 392, 52, 74, 0.35, 0, Math.PI * 2); g.fill();
    const sac = g.createLinearGradient(0, 360, 0, 446);
    sac.addColorStop(0, 'rgba(230,238,248,0.92)'); sac.addColorStop(1, 'rgba(170,186,205,0.6)');
    g.fillStyle = sac; g.beginPath(); g.moveTo(68, 362); g.lineTo(188, 362); g.lineTo(154, 446); g.lineTo(102, 446); g.closePath(); g.fill();
    // lumbar vertebrae
    const tops = [30, 94, 160, 226, 294], hs = [46, 48, 50, 52, 54], ws = [84, 88, 92, 96, 100];
    for (let i = 0; i < 5; i++) {
      const y = tops[i], h = hs[i], w = ws[i];
      g.fillStyle = 'rgba(200,214,230,0.55)'; roundRect(g, 128 - w / 2 - 24, y + h * 0.28, w + 48, h * 0.2, 6); g.fill();
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, 'rgba(238,244,252,0.96)'); gr.addColorStop(1, 'rgba(186,202,220,0.9)');
      g.fillStyle = gr; roundRect(g, 128 - w / 2, y, w, h, 11); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath(); g.ellipse(128 - w * 0.3, y + h * 0.4, 8, 12, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(128 + w * 0.3, y + h * 0.4, 8, 12, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.beginPath(); g.ellipse(128, y + h * 0.62, 6, 14, 0, 0, Math.PI * 2); g.fill();
    }
    if (implant) {
      const levels = [[226 + 22, 96], [294 + 24, 100], [384, 104]];
      g.save(); g.shadowColor = 'rgba(255,255,255,1)'; g.shadowBlur = 22;
      for (const side of [-1, 1]) {
        g.fillStyle = '#ffffff';
        g.fillRect(128 + side * 46 - 4, levels[0][0], 9, levels[2][0] - levels[0][0]);
        for (const [y, w] of levels) {
          g.save(); g.translate(128 + side * w * 0.36, y); g.rotate(side * -0.35);
          g.fillRect(-side * 34 - (side > 0 ? 0 : 0), -5, side * 34, 10); g.fillRect(-7, -9, 14, 18); g.restore();
        }
      }
      g.restore();
      g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3;
      for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * 40, 320 + Math.sin(a) * 40); g.lineTo(128 + Math.cos(a) * 110, 320 + Math.sin(a) * 110); g.stroke(); }
    }
    g.font = '20px DotGothic16'; g.fillStyle = implant ? '#ffb4a8' : '#7fe3ff';
    g.fillText(implant ? 'INPUT' : 'ARNAI', 10, 24);
    g.fillStyle = 'rgba(200,230,255,0.6)'; g.font = '14px DotGothic16'; g.fillText('L1-S1', 200, 22);
    tex.needsUpdate = true;
  };
  draw(true);
  return { tex, draw };
}

function ledTexture(text) {
  const W = 832, H = 320, c = makeCanvas(W, H), g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  let width = 0;
  const draw = (t) => {
    g.fillStyle = '#0a0806'; g.fillRect(0, 0, W, H);
    g.font = '66px DotGothic16'; g.fillStyle = '#58ff8e'; g.textBaseline = 'alphabetic';
    g.fillText('NEWS', 28, 84);
    const d = new Date(), hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
    g.fillStyle = '#ffd36b'; g.textAlign = 'right'; g.fillText(`${hh}${d.getSeconds() % 2 ? ':' : ' '}${mm}`, W - 28, 84); g.textAlign = 'left';
    g.font = '150px DotGothic16'; g.fillStyle = '#ffae38';
    if (!width) width = g.measureText(text).width;
    const x = W - ((t * 120) % (width + W));
    g.fillText(text, x, 262);
    g.fillStyle = 'rgba(0,0,0,0.8)';
    for (let i = 0; i < W; i += 8) g.fillRect(i, 0, 2.6, H);
    for (let j = 0; j < H; j += 8) g.fillRect(0, j, W, 2.6);
    tex.needsUpdate = true;
  };
  return { tex, draw };
}

function bannerTexture() {
  const c = makeCanvas(800, 200), g = c.getContext('2d');
  g.fillStyle = '#15192a'; g.fillRect(0, 0, 800, 200);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { g.fillStyle = (i + j) % 2 ? '#ffffff' : '#15192a'; g.fillRect(j * 12 + (j > 3 ? 704 : 0) + (j > 3 ? -48 : 0), i * 50, 12, 50); }
  g.fillStyle = '#ffd36b'; g.font = '104px DotGothic16'; g.textAlign = 'center'; g.fillText('FINISH', 400, 110);
  g.fillStyle = '#e8ecff'; g.font = '40px DotGothic16'; g.fillText('2,864 km since 2021', 400, 172);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function signTexture() {
  const c = makeCanvas(300, 200), g = c.getContext('2d');
  g.fillStyle = '#132033'; g.fillRect(0, 0, 300, 200);
  g.strokeStyle = '#ff7a59'; g.lineWidth = 8; g.strokeRect(6, 6, 288, 188);
  g.fillStyle = '#ffd36b'; g.font = '92px DotGothic16'; g.textAlign = 'center'; g.fillText('2,864', 150, 112);
  g.fillStyle = '#e8ecff'; g.font = '30px DotGothic16'; g.fillText('km since 2021', 150, 160);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* =====================================================================
   Scene
   ===================================================================== */
async function init() {
  const canvas = $('#scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const DPR = Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2);
  renderer.setPixelRatio(DPR);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  // assets
  const imgSrcs = new Set(Object.values(OBJECTS).map((o) => o.right && o.right.img).filter(Boolean));
  imgSrcs.add('assets/img/pub/monosaod.webp');
  const imgList = [...imgSrcs];
  const loaded = await Promise.all(imgList.map(loadImg));
  const images = Object.fromEntries(imgList.map((s, i) => [s, loaded[i]]));
  await Promise.race([Promise.all([document.fonts.load('40px DotGothic16'), document.fonts.load('800 30px Nunito')]), sleep(2500)]);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);

  // ---------------- camera + controls
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -300, 600);
  const target = new THREE.Vector3(0, 6, 0);
  const AZ = Math.PI / 4, POLAR = Math.acos(1 / Math.sqrt(3)), DIST = 160;
  const place = (cam) => {
    cam.position.set(
      target.x + DIST * Math.sin(POLAR) * Math.sin(AZ),
      target.y + DIST * Math.cos(POLAR),
      target.z + DIST * Math.sin(POLAR) * Math.cos(AZ));
    cam.lookAt(target); cam.updateMatrixWorld();
  };
  place(camera);

  const controls = new THREE.OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.55; controls.zoomSpeed = 0.9;
  controls.minZoom = 0.8; controls.maxZoom = 3.4; controls.zoomToCursor = true;
  controls.screenSpacePanning = true;
  controls.minPolarAngle = 0.62; controls.maxPolarAngle = 1.2;
  controls.minAzimuthAngle = AZ - 0.65; controls.maxAzimuthAngle = AZ + 0.65;
  controls.update();

  // ---------------- post-processing
  const composer = new THREE.EffectComposer(renderer);
  composer.setPixelRatio(DPR);
  composer.addPass(new THREE.RenderPass(scene, camera));
  const bloom = new THREE.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), innerWidth < 640 ? 0.32 : 0.6, 0.5, 0.9);
  const outline = new THREE.OutlinePass(new THREE.Vector2(innerWidth, innerHeight), scene, camera);
  outline.edgeStrength = 5; outline.edgeGlow = 0.7; outline.edgeThickness = 1.6; outline.pulsePeriod = reduceMotion ? 0 : 1.4;
  composer.addPass(outline);
  composer.addPass(bloom);
  composer.addPass(new THREE.OutputPass());

  // ---------------- lights
  scene.add(new THREE.HemisphereLight(0xaab8ff, 0x3a2a40, 1.5));
  scene.add(new THREE.AmbientLight(0x6878c0, 0.35));
  const moon = new THREE.DirectionalLight(0xe2e6ff, 2.5);
  moon.position.set(-16, 42, 28); moon.target.position.set(0, 0, 0);
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 140 });
  moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.04; moon.shadow.radius = 3;
  scene.add(moon, moon.target);
  const point = (color, intensity, dist, x, y, z) => {
    const l = new THREE.PointLight(color, intensity, dist, 1.6); l.position.copy(toWorld(x, y, z)); scene.add(l); return l;
  };
  point(0xffc46b, 60, 22, 60.5, 9.5, 36);      // street lamp
  point(0xbfe6ff, 18, 9, 45.5, 7, 14.5);       // x-ray box
  const ledLight = point(0xffa640, 22, 12, 67, 10, 18);
  const head = new THREE.SpotLight(0xfff0c8, 120, 20, 0.55, 0.7, 1.4);
  head.position.copy(toWorld(64, 2.2, 60)); head.target.position.copy(toWorld(64, -1, 72));
  scene.add(head, head.target);

  // ---------------- voxels
  const BOX = new THREE.BoxGeometry(1, 1, 1);
  const instanced = (vox, mat, k = 1) => {
    const list = vox.list(); if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(BOX, mat, list.length);
    const m = new THREE.Matrix4(), col = new THREE.Color();
    list.forEach(([x, y, z, c], i) => {
      m.makeScale(VS, VS, VS).setPosition((x - OFF) * VS, y * VS, (z - OFF) * VS); mesh.setMatrixAt(i, m);
      col.setHex(c); if (k !== 1) col.multiplyScalar(k); mesh.setColorAt(i, col);
    });
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingBox(); mesh.computeBoundingSphere();
    return mesh;
  };
  const solidMat = () => new THREE.MeshStandardMaterial({ roughness: 0.84, metalness: 0 });
  const glowMat = new THREE.MeshBasicMaterial();

  const r = rng(20261211);
  const vObjects = buildObjects(r);
  const decor = buildDecor(r);
  const occupied = new Set();
  for (const v of [...Object.values(vObjects).flatMap((o) => [o.s, o.g]), decor.s, decor.g])
    for (const [x, y, z] of v.list()) if (y <= 2) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) occupied.add((x + dx) + ',' + (z + dz));
  const ground = instanced(buildGround(r, occupied), solidMat());
  ground.receiveShadow = true; scene.add(ground);
  const decorMesh = instanced(decor.s, solidMat());
  decorMesh.castShadow = decorMesh.receiveShadow = true; scene.add(decorMesh);
  scene.add(instanced(decor.g, glowMat, 2.5));
  const flames = decor.flames.map((f) => { const m = instanced(f, glowMat, 2.2); m.visible = false; scene.add(m); return m; });
  flames[0].visible = true;
  const fireLight = new THREE.PointLight(0xff8a35, 90, 26, 1.5); fireLight.position.copy(toWorld(...decor.fireLight)); scene.add(fireLight);
  let flameIdx = 0, flameT = 0;

  // ---------------- canvas-textured planes
  const poster = posterTexture(images['assets/img/pub/monosaod.webp']);
  const xray = xrayTexture();
  const tickerText = [...document.querySelectorAll('#page-news .news li')]
    .map((li) => `${li.querySelector('time').textContent}  ${li.querySelector('p').textContent.replace(/\s+/g, ' ').trim()}`)
    .join('   +++   ');
  const led = ledTexture(tickerText);
  const planeMat = {
    publications: () => new THREE.MeshStandardMaterial({ map: poster, emissiveMap: poster, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.9 }),
    medical: () => { const m = new THREE.MeshBasicMaterial({ map: xray.tex }); m.color.setScalar(1.6); return m; },
    news: () => { const m = new THREE.MeshBasicMaterial({ map: led.tex }); m.color.setScalar(2.0); return m; },
    running: () => { const m = new THREE.MeshBasicMaterial({ map: bannerTexture() }); m.color.setScalar(1.15); return m; },
  };

  // ---------------- interactive objects
  const objs = [];
  const pickables = [];
  const hitBoxes = [];
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const lineMats = [];
  const labelsEl = $('#labels');

  for (const [id, cfg] of Object.entries(OBJECTS)) {
    const v = vObjects[id];
    const group = new THREE.Group();
    const mat = solidMat();
    const solid = instanced(v.s, mat); solid.castShadow = solid.receiveShadow = true; group.add(solid);
    const glow = instanced(v.g, glowMat, 3); if (glow) group.add(glow);
    const box = new THREE.Box3();
    for (const [x, y, z] of [...v.s.list(), ...v.g.list()]) box.expandByPoint(toWorld(x, y, z));
    box.min.subScalar(0.5 * VS); box.max.addScalar(0.5 * VS);
    if (v.plane) {
      const { center, size, face } = v.plane;
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(size[0] * VS, size[1] * VS), planeMat[id]());
      pm.position.copy(toWorld(...center));
      if (face === '+x') { pm.rotation.y = Math.PI / 2; pm.position.x += 0.02; } else pm.position.z += 0.02;
      group.add(pm);
    }
    if (v.lidar) {
      const lid = new THREE.Group(); lid.position.copy(toWorld(...v.lidar)); lid.scale.setScalar(VS);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.85, 20), new THREE.MeshStandardMaterial({ color: 0x24272e, roughness: 0.4, metalness: 0.4 }));
      body.castShadow = true;
      const ringM = new THREE.MeshBasicMaterial({ color: 0x5fe8ff }); ringM.color.multiplyScalar(3);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 6, 28), ringM); ring.rotation.x = Math.PI / 2;
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.4, 0.55), ringM); eye.position.x = 0.86;
      lid.add(body, ring, eye); group.add(lid); v.lidarMesh = lid;
      box.max.y = Math.max(box.max.y, lid.position.y + 0.5 * VS);
    }
    scene.add(group);
    group.traverse((o) => { if (o.isMesh) { o.userData.id = id; pickables.push(o); } });

    // detection box (drawn on top of everything, like a detector overlay)
    const size = box.getSize(new THREE.Vector3()).addScalar(0.4), c = box.getCenter(new THREE.Vector3());
    const hx = size.x / 2, hy = size.y / 2, hz = size.z / 2;
    const corners = [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz], [-hx, hy, -hz], [hx, hy, -hz], [hx, hy, hz], [-hx, hy, hz]];
    const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
    const pos = []; edges.forEach(([a, b]) => pos.push(...corners[a], ...corners[b]));
    const geo = new THREE.LineSegmentsGeometry(); geo.setPositions(pos);
    const lmat = new THREE.LineMaterial({ color: new THREE.Color(cfg.color), linewidth: 2.2, transparent: true, opacity: 0, depthTest: false, depthWrite: false });
    lmat.color.multiplyScalar(1.5);
    const line = new THREE.LineSegments2(geo, lmat); line.renderOrder = 999; line.frustumCulled = false;
    const det = new THREE.Group(); det.position.copy(c); det.visible = false; scene.add(det);
    const local = corners.map((q) => new THREE.Vector3(...q));
    const hb = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), hitMat);
    hb.position.copy(c); hb.userData.id = id; hitBoxes.push(hb); scene.add(hb);

    const label = document.createElement('button');
    label.className = 'det'; label.type = 'button'; label.tabIndex = -1;
    label.style.setProperty('--c', cfg.color);
    label.innerHTML = `<span>${cfg.label}</span><span class="score">${cfg.score}</span>`;
    label.setAttribute('aria-label', `Open ${cfg.label}`);
    label.addEventListener('click', () => open(id));
    label.addEventListener('pointerenter', () => setHover(id));
    label.addEventListener('pointerleave', () => setHover(null));
    labelsEl.appendChild(label);

    objs.push({ id, cfg, group, mat, det, lmat, local, label, vis: 0, pop: 0, hov: 0, want: 0, color: new THREE.Color(cfg.color), lidar: v.lidarMesh });
  }
  const byId = Object.fromEntries(objs.map((o) => [o.id, o]));
  // tiny hook for automated screenshots / debugging
  window.__sk = {
    screenOf(id) { const p = byId[id].det.position.clone().project(camera); return [Math.round((p.x * 0.5 + 0.5) * innerWidth), Math.round((-p.y * 0.5 + 0.5) * innerHeight)]; },
  };

  // ---------------- holographic walls
  const walls = { left: new Wall('left', images), right: new Wall('right', images) };
  scene.add(walls.left.mesh, walls.right.mesh);
  walls.left.show(WALL_DEFAULT.left); walls.right.show(WALL_DEFAULT.right);
  {
    const H = WALL_H - 0.5, B = -0.5 * VS;
    const pts = [
      [-HALF, B, HALF, -HALF, H, HALF], [-HALF, B, -HALF, -HALF, H, -HALF], [HALF, B, -HALF, HALF, H, -HALF],
      [-HALF, H, HALF, -HALF, H, -HALF], [-HALF, H, -HALF, HALF, H, -HALF],
    ].flat();
    const geo = new THREE.LineSegmentsGeometry(); geo.setPositions(pts);
    const m = new THREE.LineMaterial({ color: 0x8fe9ff, linewidth: 1.6, transparent: true, opacity: 0.85 });
    m.color.multiplyScalar(1.4); lineMats.push(m);
    scene.add(new THREE.LineSegments2(geo, m));
  }

  // ---------------- grid floor
  {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uColor: { value: new THREE.Color(0x67d4ff) } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform vec3 uColor; varying vec3 vW;
        float gridLine(vec2 p, float w){ vec2 d = abs(fract(p - 0.5) - 0.5) / fwidth(p); return 1.0 - min(min(d.x, d.y) / w, 1.0); }
        void main(){
          float r = length(vW.xz);
          float fade = 1.0 - smoothstep(20.0, 110.0, r);
          float a = gridLine(vW.xz / 6.0, 0.8) * 0.13 + gridLine(vW.xz / 24.0, 1.0) * 0.16;
          a = a * fade + 0.08 * (1.0 - smoothstep(0.0, 64.0, r));
          gl_FragColor = vec4(uColor, a);
        }`,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), mat);
    floor.rotation.x = -Math.PI / 2; floor.position.y = BOTTOM - 0.06; floor.renderOrder = -1;
    scene.add(floor);
  }

  // ---------------- LiDAR rings on the ground
  const lidarRings = [];
  {
    const c = toWorld(64, 0, 54.5), n = 300;
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const m = new THREE.PointsMaterial({ color: 0x66e8ff, size: 2.2 * DPR, sizeAttenuation: false, transparent: true, depthWrite: false });
      m.color.multiplyScalar(1.6);
      const pts = new THREE.Points(geo, m); pts.frustumCulled = false; scene.add(pts);
      lidarRings.push({ pts, geo, m, phase: i / 3, c, n });
    }
  }

  // ---------------- falling petals
  const petals = (() => {
    const n = 0; // falling petals turned off
    const geo = new THREE.BufferGeometry();
    const p = new Float32Array(n * 3), vel = [];
    const canopies = [[7, 12, 7, 6], [21, 11, 4, 4.5]];
    const spawn = (i, anyY) => {
      const [cx, cy, cz, rad] = canopies[Math.random() < 0.62 ? 0 : 1];
      const w = toWorld(cx + (Math.random() * 2 - 1) * rad, cy - 1 + (Math.random() * 2 - 1) * 3, cz + (Math.random() * 2 - 1) * rad);
      if (anyY) w.y = Math.random() * w.y;
      p[i * 3] = w.x; p[i * 3 + 1] = w.y; p[i * 3 + 2] = w.z;
      vel[i] = { vy: 0.7 + Math.random() * 0.9, ph: Math.random() * 6.28, dx: 0.5 + Math.random() * 0.9, sp: 1 + Math.random() };
    };
    for (let i = 0; i < n; i++) spawn(i, true);
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.PointsMaterial({ color: 0xffc6dc, size: 3.2 * DPR, sizeAttenuation: false, transparent: true, opacity: 0.95, depthWrite: false });
    const pts = new THREE.Points(geo, m); pts.frustumCulled = false; scene.add(pts);
    return {
      update(dt, t) {
        for (let i = 0; i < n; i++) {
          const v = vel[i];
          p[i * 3 + 1] -= v.vy * dt;
          p[i * 3] += (Math.sin(t * v.sp + v.ph) * v.dx + 0.35) * dt;
          p[i * 3 + 2] += Math.cos(t * v.sp * 0.8 + v.ph) * v.dx * 0.6 * dt;
          if (p[i * 3 + 1] < -0.4 || Math.abs(p[i * 3]) > HALF - 0.2 || Math.abs(p[i * 3 + 2]) > HALF - 0.2) spawn(i, false);
        }
        geo.attributes.position.needsUpdate = true;
      },
    };
  })();

  // ---------------- sizing
  const fitPts = [];
  for (const x of [-HALF, HALF]) for (const z of [-HALF, HALF]) for (const y of [BOTTOM, WALL_H - 0.5]) fitPts.push(new THREE.Vector3(x, y, z));
  function fit() {
    const w = innerWidth, h = innerHeight, small = w < 640;
    const tmp = new THREE.OrthographicCamera(); place(tmp);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; const v = new THREE.Vector3();
    for (const q of fitPts) { v.copy(q).applyMatrix4(tmp.matrixWorldInverse); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    const padT = small ? 64 : 58, padB = small ? (h > w * 1.4 ? 160 : 90) : 26, padX = small ? 2 : 16;
    const s = Math.max((x1 - x0) / (w - 2 * padX), (y1 - y0) / (h - padT - padB));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + ((padT - padB) / 2) * s;
    Object.assign(camera, { left: cx - (w * s) / 2, right: cx + (w * s) / 2, top: cy + (h * s) / 2, bottom: cy - (h * s) / 2 });
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false); composer.setSize(w, h);
    lineMats.forEach((m) => m.resolution.set(w, h));
  }
  fit();
  addEventListener('resize', fit);

  // ---------------- interaction
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let hovered = null, wallTimer = 0, pointerIn = false, needPick = false, down = null;
  let showAll = false;
  const labelsBtn = $('#labelsBtn');
  const setShowAll = (on) => { showAll = on; labelsBtn.setAttribute('aria-pressed', String(on)); };
  setShowAll(showAll);
  labelsBtn.addEventListener('click', () => setShowAll(!showAll));
  if (coarse) $('#hint').textContent = 'Tap a box to open · Pinch to zoom';

  function setPointer(e) {
    const rct = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - rct.left) / rct.width) * 2 - 1, -((e.clientY - rct.top) / rct.height) * 2 + 1);
  }
  function pick() {
    raycaster.setFromCamera(ndc, camera);
    // exact voxels first, then the (invisible) boxes so small objects are easy to hit
    const hit = raycaster.intersectObjects(pickables, false)[0] || raycaster.intersectObjects(hitBoxes, false)[0];
    return hit ? hit.object.userData.id : null;
  }
  function setHover(id) {
    if (hovered === id) return;
    hovered = id;
    canvas.classList.toggle('pointer', !!id);
    clearTimeout(wallTimer);
    tourNext = performance.now() + 2600;           // the tour waits while the visitor is exploring
    if (id) { tourId = null; showWalls(id); }
    else wallTimer = setTimeout(() => { if (!hovered && !tourId) showWalls(null); }, 260);
  }
  function open(id) {
    const cfg = OBJECTS[id];
    router.go(cfg.page, cfg.filter);
  }

  canvas.addEventListener('pointermove', (e) => { setPointer(e); pointerIn = true; if (e.pointerType !== 'touch') needPick = true; });
  canvas.addEventListener('pointerleave', () => { pointerIn = false; setHover(null); });
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
    if (moved > 7 || dt > 650) return;
    setPointer(e);
    const id = pick();
    if (e.pointerType === 'touch') {
      setHover(id);
      if (id) setTimeout(() => open(id), 280);
    } else if (id) open(id);
  });
  controls.addEventListener('change', () => {
    needPick = pointerIn;
    const t = controls.target;
    t.x = THREE.MathUtils.clamp(t.x, -18, 18); t.z = THREE.MathUtils.clamp(t.z, -18, 18); t.y = THREE.MathUtils.clamp(t.y, -2, 18);
  });

  // ---------------- idle tour: objects take turns glowing, with their preview on the walls
  const TOUR = ['about', 'publications', 'medical', 'news', 'research', 'contact', 'music', 'running', 'awards', 'education', null];
  let tourId = null, tourIdx = -1, tourNext = performance.now() + 3200;
  function showWalls(id) {
    walls.left.show(id ? OBJECTS[id].left : WALL_DEFAULT.left); walls.right.show(id ? OBJECTS[id].right : WALL_DEFAULT.right);
  }
  function tourStep(now) {
    if (hovered || showAll || router.isOpen() || now < tourNext) return;
    tourIdx = (tourIdx + 1) % TOUR.length; tourId = TOUR[tourIdx];
    tourNext = now + (tourId ? 2800 : 3600);
    showWalls(tourId);
  }
  let lastSel = '';

  // keep visible labels from overlapping: lowest first, push the others up
  function placeLabels() {
    const vis = objs.filter((o) => o.vis > 0.01).sort((a, b) => b.ay - a.ay);
    const placed = [];
    for (const o of vis) {
      if (!o.lw) { o.lw = o.label.offsetWidth; o.lh = o.label.offsetHeight; }
      let x = Math.max(4, Math.min(o.ax, W() - o.lw - 4)), y = Math.max(o.lh + 60, o.ay);
      for (let k = 0; k < 10; k++) {
        const hit = placed.find((p) => x < p.x + p.w + 3 && x + o.lw + 3 > p.x && y - o.lh < p.y + 2 && y > p.y - p.h - 2);
        if (!hit) break;
        y = hit.y - hit.h - 3;
      }
      placed.push({ x, y, w: o.lw, h: o.lh });
      o.label.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-1px, -100%)`;
    }
  }

  // ---------------- loop
  let tPrev = performance.now(), tAcc = 0;
  const v3 = new THREE.Vector3();
  let frameNo = 0, lastXray = -1, loaderGone = false;
  const W = () => innerWidth, Hh = () => innerHeight;

  function frame() {
    requestAnimationFrame(frame);
    const now = performance.now(), dt = Math.min((now - tPrev) / 1000, 0.05); tPrev = now; tAcc += dt; const t = tAcc;
    frameNo++;
    if (router.isOpen() && frameNo % 4) return;      // a window is covering the scene: render less

    controls.update();
    if (needPick && pointerIn && !router.isOpen()) { needPick = false; setHover(pick()); }

    tourStep(now);
    const active = hovered || tourId;
    const sel = showAll ? 'all' : (active || '');
    if (sel !== lastSel) {
      lastSel = sel;
      outline.selectedObjects = showAll ? objs.map((o) => o.group) : active ? [byId[active].group] : [];
      const col = showAll ? new THREE.Color(0xffe9a8) : active ? byId[active].color.clone().lerp(new THREE.Color(0xffffff), 0.25) : new THREE.Color(0xffffff);
      outline.visibleEdgeColor.copy(col); outline.hiddenEdgeColor.copy(col).multiplyScalar(0.55);
    }

    objs.forEach((o, i) => {
      const want = showAll || active === o.id ? 1 : 0;
      if (want && !o.want) o.pop = 1;
      o.want = want;
      o.vis += (want - o.vis) * Math.min(1, dt * 14);
      o.pop = Math.max(0, o.pop - dt * 5);
      o.hov += ((hovered === o.id ? 1 : 0) - o.hov) * Math.min(1, dt * 12);
      o.mat.emissive.copy(o.color).multiplyScalar(0.16 * o.hov);
      o.group.position.y = 0.25 * o.hov;
      if (o.det.userData.y0 === undefined) o.det.userData.y0 = o.det.position.y;
      o.det.position.y = o.det.userData.y0 + 0.25 * o.hov;
      const sc = 1 + 0.14 * o.pop * o.pop;
      o.det.scale.setScalar(sc);

      // label anchor: top-left corner of the projected box
      const on = want === 1;
      o.label.classList.toggle('on', on);
      o.label.tabIndex = showAll ? 0 : -1;
      if (o.vis > 0.01) {
        let x0 = Infinity, x1 = -Infinity, my = Infinity;
        for (const q of o.local) {
          v3.copy(q).add(o.det.position).project(camera);
          const sx = (v3.x * 0.5 + 0.5) * W(); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); my = Math.min(my, (-v3.y * 0.5 + 0.5) * Hh());
        }
        const mx = (x0 + x1) / 2 - (o.lw || 60) / 2; my -= 6;
        o.ax = mx; o.ay = my;
      }
      if (o.lidar) o.lidar.rotation.y = t * 4;
    });

    placeLabels();
    walls.left.update(now); walls.right.update(now);

    if (frameNo % 2 === 0) led.draw(t);
    ledLight.intensity = 22 + Math.sin(t * 3) * 3;
    const xs = Math.floor(t / 2.6) % 2;
    if (xs !== lastXray) { lastXray = xs; xray.draw(xs === 0); }

    for (const ring of lidarRings) {
      const k = ((t * 0.45 + ring.phase) % 1), rad = 1 + k * 16;
      const a = ring.geo.attributes.position.array;
      for (let j = 0; j < ring.n; j++) {
        const ang = (j / ring.n) * Math.PI * 2;
        const x = ring.c.x + Math.cos(ang) * rad, z = ring.c.z + Math.sin(ang) * rad;
        const inside = Math.abs(x) < HALF - 0.1 && Math.abs(z) < HALF - 0.1;
        a[j * 3] = x; a[j * 3 + 1] = inside ? -0.27 : -999; a[j * 3 + 2] = z;
      }
      ring.geo.attributes.position.needsUpdate = true;
      ring.m.opacity = reduceMotion ? 0 : (1 - k) * 0.85;
    }
    petals.update(dt, t);
    flameT += dt;
    if (flameT > 0.11) { flameT = 0; flames[flameIdx].visible = false; flameIdx = (flameIdx + 1 + Math.floor(Math.random() * 2)) % flames.length; flames[flameIdx].visible = true; }
    fireLight.intensity = 80 + Math.sin(t * 13) * 12 + Math.sin(t * 7.3) * 10;

    composer.render();
    if (!loaderGone) { loaderGone = true; const l = $('#loader'); l.classList.add('done'); setTimeout(() => l.remove(), 700); }
  }
  frame();
}
