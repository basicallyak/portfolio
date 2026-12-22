/* ================= IMPORTS & SETUP ================= */
import * as THREE from 'three';

gsap.registerPlugin(ScrollTrigger);

const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
const MOUSE = { x: 0, y: 0, px: -9999, py: -9999 };
addEventListener('pointermove', (e) => {
  MOUSE.px = e.clientX; MOUSE.py = e.clientY;
  MOUSE.x = (e.clientX / innerWidth) * 2 - 1;
  MOUSE.y = (e.clientY / innerHeight) * 2 - 1;
});

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const lerp = (a, b, t) => a + (b - a) * t;

/* ================= THEME TOGGLE ================= */
const themeToggle = $('#themeToggle');
themeToggle.setAttribute('aria-pressed', document.documentElement.dataset.theme === 'dark');
themeToggle.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme === 'dark';
  const next = dark ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('theme', next);
  themeToggle.setAttribute('aria-pressed', next === 'dark');
});

/* ================= CLOCK ================= */
const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
});
const tick = () => { $('#time').textContent = fmt.format(new Date()); };
tick(); setInterval(tick, 1000);

/* ================= CUSTOM CURSOR ================= */
const CURSOR = $('.cursor');
let cx = 0, cy = 0;
document.addEventListener('pointerover', (e) => {
  CURSOR.classList.toggle('big', !!e.target.closest('a, button, .tile.project, .node, .key'));
});

/* ================= NAME LETTERS (Act 01 & Act 06) ================= */
function splitLetters(container) {
  const lines = container.querySelectorAll('.line, [data-t]');
  return [...lines].map((line) => [...line.dataset.t].map((ch) => {
    const b = document.createElement('b');
    b.textContent = ch;
    line.appendChild(b);
    return b;
  }));
}
const NAME_GROUPS = splitLetters($('#name'));
const BIG_GROUPS = (() => {
  const bigWord = $('#bigWord');
  const line = document.createElement('span');
  line.className = 'line';
  line.dataset.t = bigWord.dataset.t;
  bigWord.textContent = '';
  bigWord.appendChild(line);
  return splitLetters(bigWord);
})();

if (!STILL) {
  const all = NAME_GROUPS.flat();
  gsap.set(all, { opacity: 0, y: 40, rotationX: -70 });
  gsap.to(all, { opacity: 1, y: 0, rotationX: 0, duration: 0.9, ease: 'power3.out', stagger: 0.05, delay: 0.2 });
}

function letterSwell(groups, t) {
  groups.forEach((letters, gi) => {
    letters.forEach((b, li) => {
      const r = b.getBoundingClientRect();
      const d = Math.hypot(MOUSE.px - (r.left + r.width / 2), MOUSE.py - (r.top + r.height / 2));
      const k = Math.min(1, Math.max(0, 1 - d / 220) + (Math.sin(t * 2 - (gi * 7 + li) * 0.55) + 1) / 2 * 0.25);
      b.style.fontVariationSettings = `"wght" ${300 + k * 500}, "wdth" ${75 + k * 25}`;
    });
  });
}

/* ================= MARQUEE ================= */
const TRACK = $('#marqTrack');
let marqueeTween;
if (!STILL && TRACK) {
  TRACK.innerHTML += TRACK.innerHTML;
  marqueeTween = gsap.to(TRACK, { xPercent: -50, duration: 16, repeat: -1, ease: 'none' });
  const marqEl = TRACK.parentElement;
  marqEl.addEventListener('pointerenter', () => marqueeTween.pause());
  marqEl.addEventListener('pointerleave', () => marqueeTween.play());
  ScrollTrigger.create({ onUpdate: (self) => marqueeTween.timeScale(self.direction < 0 ? -1 : 1) });
}

/* ================= RAIL NAV ================= */
$$('.rail a').forEach((a) => {
  a.addEventListener('click', (e) => {
    e.preventDefault();
    const target = $(a.getAttribute('href'));
    if (target) target.scrollIntoView({ behavior: STILL ? 'auto' : 'smooth' });
  });
  const target = $(a.getAttribute('href'));
  if (!target) return;
  ScrollTrigger.create({
    trigger: target, start: 'top 50%', end: 'bottom 50%',
    onToggle: (self) => a.classList.toggle('active', self.isActive)
  });
});

/* ================= DISCRETE REVEALS — every tile, single owner each ================= */
const revealTiles = $$('.act .tile');
if (!STILL) {
  revealTiles.forEach((tile, i) => {
    const r0 = parseFloat(tile.dataset.r || (i % 2 === 0 ? -2.5 : 2.5));
    gsap.fromTo(tile,
      { opacity: 0, y: 36, rotation: r0 },
      {
        opacity: 1, y: 0, rotation: r0 * 0.15,
        duration: 0.45, ease: 'power3.out', overwrite: 'auto',
        scrollTrigger: { trigger: tile, start: 'top 90%', toggleActions: 'play none none reverse' }
      });
  });
} else {
  gsap.set(revealTiles, { opacity: 1, y: 0, rotation: 0 });
}

/* ================= ACT 02a — CIRCUIT PLAYGROUND ================= */
const liveNodes = new Set();
$$('.node').forEach((node) => {
  const activate = () => {
    const trace = document.getElementById(node.dataset.trace);
    if (liveNodes.has(node)) {
      liveNodes.delete(node); node.classList.remove('on'); trace.classList.remove('live');
    } else {
      liveNodes.add(node); node.classList.add('on'); trace.classList.add('live');
    }
    const led = $('#led');
    if (liveNodes.size === 4) {
      led.classList.add('live');
      $('#circuitCap').textContent = 'Circuit complete. LED lit.';
    } else {
      led.classList.remove('live');
      $('#circuitCap').textContent = `Click a node to send current. ${4 - liveNodes.size} to go.`;
    }
  };
  node.addEventListener('click', activate);
  node.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } });
});

/* ================= ACT 02b — VOXEL (drag + explode) ================= */
function stage(canvas, camZ) {
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  const s = new THREE.Scene();
  const c = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
  c.position.z = camZ;
  s.add(new THREE.AmbientLight(0xffffff, 1.2));
  const d = new THREE.DirectionalLight(0xffffff, 2.4);
  d.position.set(3, 4, 5); s.add(d);
  const st = { s, c, r, vis: true };
  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    r.setSize(w, h, false); c.aspect = w / h; c.updateProjectionMatrix();
  };
  new ResizeObserver(fit).observe(canvas);
  new IntersectionObserver((e) => { st.vis = e[0].isIntersecting; }).observe(canvas);
  return st;
}

const B = stage($('#vox'), 12);
const vg = new THREE.Group();
const voxGeo = new THREE.BoxGeometry(0.88, 0.88, 0.88);
const voxMats = [0x9a63ff, 0x2f4bff, 0xffd23f, 0x9a63ff].map((c) =>
  new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.6 }));
const voxels = [];
for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) for (let z = 0; z < 4; z++) {
  const m = new THREE.Mesh(voxGeo, voxMats[(Math.random() * 4) | 0]);
  const home = new THREE.Vector3(x - 1.5, y - 1.5, z - 1.5);
  const away = home.clone().multiplyScalar(1.9).add(new THREE.Vector3().randomDirection().multiplyScalar(0.8));
  m.position.copy(home); vg.add(m); voxels.push({ m, home, away });
}
B.s.add(vg);
let boom = false, dragging = false, lastX = 0;
const VOX_TILE = $('#voxTile');
VOX_TILE.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') boom = true; });
VOX_TILE.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { boom = false; dragging = false; } });
VOX_TILE.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; });
addEventListener('pointerup', () => { dragging = false; });
addEventListener('pointermove', (e) => { if (dragging) { vg.rotation.y += (e.clientX - lastX) * 0.01; lastX = e.clientX; } });
VOX_TILE.addEventListener('click', () => { boom = !boom; });

/* ================= ACT 02c — CNN PLAYGROUND ================= */
(() => {
  const tile = $('#cnnTile');
  if (!tile) return;
  const piecesEl = $('#cnnPieces');
  const svg = $('#cnnSvg');
  const robotEl = $('#cnnRobot');
  const countEl = $('#cnnCount');
  const dotsEl = $('#cnnDots');
  const resetBtn = $('#cnnReset');
  const NS = 'http://www.w3.org/2000/svg';

  const activeTimelines = new Set();
  const colors = ['#ff5ca8', '#fff', '#2f4bff', '#2f4bff', '#5ce0b0', '#5ce0b0'];
  const parts = [
    [{ x: 6, y: 0, w: 2, h: 1 }, { x: 4, y: 1, w: 6, h: 3 }],
    [{ x: 4, y: 5, w: 6, h: 5 }],
    [{ x: 2, y: 4, w: 2, h: 5 }],
    [{ x: 10, y: 4, w: 2, h: 5 }],
    [{ x: 4, y: 9, w: 2, h: 4 }],
    [{ x: 8, y: 9, w: 2, h: 4 }]
  ];

  /* input piece buttons */
  const pieceEls = parts.map((ps, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cnn-piece';
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', `Robot piece ${i + 1}`);
    const sv = document.createElementNS(NS, 'svg');
    sv.setAttribute('viewBox', '0 0 14 14');
    ps.forEach((p) => {
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', p.x); r.setAttribute('y', p.y);
      r.setAttribute('width', p.w); r.setAttribute('height', p.h);
      r.setAttribute('fill', colors[i]);
      sv.appendChild(r);
    });
    btn.appendChild(sv);
    piecesEl.appendChild(btn);
    return btn;
  });

  /* output robot parts */
  const robotParts = [];
  parts.forEach((ps, i) => {
    ps.forEach((p) => {
      const r = document.createElementNS(NS, 'rect');
      r.setAttribute('x', p.x); r.setAttribute('y', p.y);
      r.setAttribute('width', p.w); r.setAttribute('height', p.h);
      r.setAttribute('fill', colors[i]);
      r.setAttribute('opacity', '0');
      robotEl.appendChild(r);
      robotParts.push({ el: r, piece: i });
    });
  });

  /* network geometry: input(6) -> conv1(5) -> conv2(4) -> output(6) */
  const LAYERS = [
    { x: 20, n: 6, y0: 17, dy: 26, cls: 'cnn-in', r: 7, label: 'INPUT' },
    { x: 128, n: 5, y0: 30, dy: 28, cls: 'cnn-h1', r: 6, label: 'CONV 1' },
    { x: 216, n: 4, y0: 45, dy: 29, cls: 'cnn-h2', r: 6, label: 'CONV 2' },
    { x: 314, n: 6, y0: 17, dy: 26, cls: 'cnn-out', r: 7, label: 'OUTPUT' }
  ];
  const nodes = LAYERS.map((l) =>
    [...Array(l.n)].map((_, i) => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', l.x); c.setAttribute('cy', l.y0 + i * l.dy); c.setAttribute('r', l.r);
      c.setAttribute('class', `cnn-node ${l.cls}`);
      svg.appendChild(c);
      return c;
    })
  );
  /* layer labels */
  LAYERS.forEach((l) => {
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('x', l.x); t.setAttribute('y', 170);
    t.setAttribute('text-anchor', 'middle');
    t.setAttribute('font-size', '10'); t.setAttribute('font-weight', '800');
    t.setAttribute('class', 'cnn-lbl');
    t.textContent = l.label;
    svg.appendChild(t);
  });

  /* static faint connection lines + bright per-segment draw lines */
  const pos = (layer, i) => ({ x: LAYERS[layer].x, y: LAYERS[layer].y0 + i * LAYERS[layer].dy });
  const hiLines = new Map();
  for (let a = 0; a < LAYERS.length - 1; a++) {
    nodes[a].forEach((_, i) => {
      nodes[a + 1].forEach((_, j) => {
        const p1 = pos(a, i), p2 = pos(a + 1, j);
        const ln = document.createElementNS(NS, 'line');
        ln.setAttribute('x1', p1.x); ln.setAttribute('y1', p1.y);
        ln.setAttribute('x2', p2.x); ln.setAttribute('y2', p2.y);
        ln.setAttribute('class', 'cnn-line');
        svg.insertBefore(ln, svg.firstChild);
      });
    });
  }
  function hiLine(a, i, j) {
    const key = `${a}-${i}-${j}`;
    if (hiLines.has(key)) return hiLines.get(key);
    const p1 = pos(a, i), p2 = pos(a + 1, j);
    const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const ln = document.createElementNS(NS, 'line');
    ln.setAttribute('x1', p1.x); ln.setAttribute('y1', p1.y);
    ln.setAttribute('x2', p2.x); ln.setAttribute('y2', p2.y);
    ln.setAttribute('class', 'cnn-line-hi');
    ln.setAttribute('stroke-dasharray', len);
    ln.setAttribute('stroke-dashoffset', len);
    svg.insertBefore(ln, svg.firstChild);
    hiLines.set(key, ln);
    return ln;
  }

  const selected = new Set();

  function light(el) {
    el.classList.add('lit');
    if (!STILL) {
      gsap.fromTo(el, { scale: 1.4, transformOrigin: 'center' }, { scale: 1, duration: 0.35, ease: 'power2.out' });
    }
  }

  function updateUI() {
    countEl.textContent = `${selected.size} / 6`;
    dotsEl.innerHTML = '';
    [...Array(6)].forEach((_, i) => {
      const d = document.createElement('i');
      if (selected.has(i)) d.classList.add('on');
      dotsEl.appendChild(d);
    });
    robotEl.classList.toggle('done', selected.size === 6);
  }

  function firePiece(i) {
    const h1 = i % 5, h2 = i % 4;
    const path = [
      { line: hiLine(0, i, h1), node: nodes[1][h1] },
      { line: hiLine(1, h1, h2), node: nodes[2][h2] },
      { line: hiLine(2, h2, i), node: nodes[3][i] }
    ];
    selected.add(i);
    pieceEls[i].classList.add('sel');
    pieceEls[i].setAttribute('aria-pressed', 'true');
    updateUI();

    if (STILL) {
      light(nodes[0][i]);
      path.forEach((s) => { s.line.setAttribute('stroke-dashoffset', '0'); light(s.node); });
      robotParts.filter((p) => p.piece === i).forEach((p) => p.el.setAttribute('opacity', '1'));
      return;
    }

    const tl = gsap.timeline({ onComplete: () => activeTimelines.delete(tl) });
    activeTimelines.add(tl);
    tl.to(nodes[0][i], { scale: 1.35, transformOrigin: 'center', duration: 0.1, ease: 'power2.out' })
      .to(nodes[0][i], { scale: 1, duration: 0.15 }, '+=');
    path.forEach((s) => {
      tl.to(s.line, { strokeDashoffset: 0, duration: 0.22, ease: 'power2.inOut' });
      tl.add(() => light(s.node));
      tl.to(s.node, { scale: 1.35, transformOrigin: 'center', duration: 0.12, ease: 'power2.out' });
      tl.to(s.node, { scale: 1, duration: 0.15, ease: 'power2.out' });
    });
    tl.to(robotParts.filter((p) => p.piece === i).map((p) => p.el),
      { opacity: 1, duration: 0.3, ease: 'power2.out' }, '-=0.1');
    if (selected.size === 6) {
      tl.add(() => gsap.to(robotEl, { scale: 1.06, duration: 0.22, yoyo: true, repeat: 1, ease: 'power2.inOut' }));
    }
  }

  function deselect(i) {
    selected.delete(i);
    const btn = pieceEls[i];
    btn.classList.remove('sel');
    btn.setAttribute('aria-pressed', 'false');
    btn.querySelectorAll('rect').forEach((r, k) => r.setAttribute('fill', colors[i]));
    robotParts.filter((p) => p.piece === i).forEach((p) => {
      gsap.killTweensOf(p.el);
      gsap.set(p.el, { clearProps: 'opacity' });
      p.el.setAttribute('opacity', '0');
    });
    updateUI();
  }

  function resetAll() {
    activeTimelines.forEach((tl) => tl.kill());
    activeTimelines.clear();
    gsap.killTweensOf([...nodes.flat(), ...hiLines.values(), ...robotParts.map((p) => p.el), robotEl]);
    gsap.set(nodes.flat(), { clearProps: 'transform,scale' });
    nodes.flat().forEach((n) => n.classList.remove('lit'));
    selected.clear();
    pieceEls.forEach((btn, i) => {
      btn.classList.remove('sel');
      btn.setAttribute('aria-pressed', 'false');
      btn.querySelectorAll('rect').forEach((r) => r.setAttribute('fill', colors[i]));
    });
    hiLines.forEach((ln) => ln.setAttribute('stroke-dashoffset', ln.getAttribute('stroke-dasharray')));
    robotParts.forEach((p) => {
      gsap.killTweensOf(p.el);
      gsap.set(p.el, { clearProps: 'opacity' });
      p.el.setAttribute('opacity', '0');
    });
    gsap.set(robotEl, { clearProps: 'scale,transform' });
    robotEl.classList.remove('done');
    updateUI();
  }

  pieceEls.forEach((btn, i) => {
    btn.addEventListener('click', () => {
      if (selected.has(i)) deselect(i); else firePiece(i);
    });
    btn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); btn.click(); } });
  });

  resetBtn.addEventListener('click', resetAll);

  updateUI();
})();

/* ================= ACT 02d — DECISION MACHINE ================= */
const outcomeEl = $('#outcome');
const meterFill = $('#meterFill');
$$('.choice').forEach((btn) => {
  btn.addEventListener('click', () => {
    $$('.choice').forEach((b) => b.classList.remove('sel'));
    btn.classList.add('sel');
    outcomeEl.textContent = btn.dataset.outcome;
    meterFill.style.width = (40 + Math.random() * 55) + '%';
    if (!STILL) gsap.fromTo(outcomeEl, { x: -8 }, { x: 0, duration: 0.4, ease: 'power3.out' });
  });
});

/* ================= ACT 02e — TYPOGRAPHY LAB ================= */
const labWord = $('#labWord');
const wghtCtl = $('#wghtCtl'), wdthCtl = $('#wdthCtl'), trackCtl = $('#trackCtl');
function applyLab() {
  labWord.style.fontVariationSettings = `"wght" ${wghtCtl.value}, "wdth" ${wdthCtl.value}`;
  labWord.style.letterSpacing = trackCtl.value + 'px';
}
[wghtCtl, wdthCtl, trackCtl].forEach((c) => c.addEventListener('input', applyLab));
applyLab();
if (!STILL && FINE) {
  labWord.addEventListener('pointermove', (e) => {
    const r = labWord.getBoundingClientRect();
    wghtCtl.value = Math.round(200 + (e.clientX - r.left) / r.width * 600);
    wdthCtl.value = Math.round(75 + (1 - (e.clientY - r.top) / r.height) * 25);
    applyLab();
  });
}

/* ================= ACT 03 — PROJECT SCRUBS ================= */
if (!STILL) {
  gsap.timeline({
    scrollTrigger: { trigger: '.arthiq', start: 'top 80%', end: 'top 22%', scrub: 0.5, invalidateOnRefresh: true }
  })
    .to('#arthiqBeats li', { opacity: 1, stagger: 0.6, duration: 0.5 })
    .to('#phoneFill', { width: '100%', duration: 1 }, 0);

  gsap.timeline({
    scrollTrigger: { trigger: '.inframind', start: 'top 80%', end: 'top 22%', scrub: 0.5, invalidateOnRefresh: true }
  })
    .to('#infraBeats li', { opacity: 1, stagger: 0.6, duration: 0.5 })
    .to('.inode', { fill: '#ff5ca8', stagger: 0.3, duration: 0.4 }, 0.8);
} else {
  gsap.set('#arthiqBeats li', { opacity: 1 });
  gsap.set('#infraBeats li', { opacity: 1 });
  gsap.set('#phoneFill', { width: '100%' });
  gsap.set('.inode', { fill: '#ff5ca8' });
}

/* ================= ACT 03 — KEYPAD (code: 2026) ================= */
const CODE = '2026';
let entry = '';
const kpScreen = $('#kpScreen');
const keypad = $('.keypad');
function kpRender() { kpScreen.textContent = (entry.padEnd(4, '\u2014')).slice(0, 4) || '\u2014\u2014\u2014\u2014'; }
kpRender();
$$('.key').forEach((key) => {
  key.addEventListener('click', () => {
    const k = key.dataset.k;
    if (k === 'del') { entry = entry.slice(0, -1); kpScreen.classList.remove('open'); }
    else if (k === 'go') {
      if (entry === CODE) {
        kpScreen.textContent = 'OPEN'; kpScreen.classList.add('open');
      } else {
        keypad.classList.remove('shake'); void keypad.offsetWidth; keypad.classList.add('shake');
        entry = ''; kpScreen.classList.remove('open');
      }
    } else if (entry.length < 4) { entry += k; }
    if (k !== 'go') kpRender();
  });
});

/* ================= ACT 03 — CASE STUDY MODAL ================= */
const CASES = {
  arthiq: {
    tag: 'Fintech · Founder · since Jun 2026', title: 'Arthiq',
    body: [
      ['Problem', 'Money decisions get flattened into yes/no. Real choices — pay now, part-pay, EMI, wait — have different futures attached.'],
      ['Approach', 'A financial decision-making platform: reason through each path, see affordability and outcome, then decide.'],
      ['Built', 'Product direction, financial decision logic, AI co-pilot (Gemini), React/Vite frontend, serverless API on Vercel.'],
      ['Outcome', 'Running as a public demo. Now iterating toward the Action Plan feature and a mobile app.']
    ],
    pills: ['React', 'Vite', 'FastAPI', 'Gemini', 'Vercel']
  },
  inframind: {
    tag: 'ML · KVS RSBVP · Oct 2025 – Apr 2026', title: 'InfraMind',
    body: [
      ['Problem', 'Infrastructure fails before anyone sees it coming — failures are expensive precisely because they surprise.'],
      ['Approach', 'Use infrastructure parameters and machine learning to produce risk scores and health reports before failures.'],
      ['Built', 'Regression-based risk prediction, infrastructure risk indices, model outputs translated into scores and reports. InfraMind 2.0: modular node-based visualization.'],
      ['Outcome', 'First position at the regional level; presented at the national exhibition in Pune. Judges recommended the project be considered for patenting.']
    ],
    pills: ['Python', 'Regression', 'Risk scoring', 'Data viz']
  },
  doorlock: {
    tag: 'Electronics · National-level exhibition', title: 'Smart Door Lock',
    body: [
      ['Problem', 'Access control is where software meets the physical world — I wanted to build that intersection myself.'],
      ['Approach', 'Arduino Uno with keypad password entry and an electronically controlled lock.'],
      ['Built', 'I2C LCD interface, servo mechanism, 12V solenoid lock via relay module, auto-relock, lockout after repeated wrong attempts, Bluetooth interaction + MIT App Inventor mobile-app concept.'],
      ['Outcome', 'Selected for a national-level exhibition.']
    ],
    pills: ['Arduino', 'C++', 'Relay', 'Bluetooth', 'MIT App Inventor']
  },
  design: {
    tag: 'Visual design · Upwork · May 2025 – Jan 2026', title: 'Graphic Design',
    body: [
      ['Problem', 'Ideas need to communicate instantly — across logos, apparel, planners and digital assets.'],
      ['Approach', 'Concept, refine, adapt: composition, typography, visual hierarchy, minimalism.'],
      ['Built', 'Logos, T-shirt designs, digital planners and other assets, taken from idea to finished output across styles.'],
      ['Outcome', 'Freelance client work on Upwork over eight months.']
    ],
    pills: ['Illustrator', 'Premiere Pro', 'Canva']
  }
};

const backdrop = $('#modalBackdrop');
const modal = $('.modal');
let lastFocus = null;
function openCase(id) {
  const data = CASES[id];
  if (!data) return;
  lastFocus = document.activeElement;
  $('#modalTag').textContent = data.tag;
  $('#modalTitle').textContent = data.title;
  $('#modalBody').innerHTML = data.body.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('');
  $('#modalPills').innerHTML = data.pills.map((p) => `<li>${p}</li>`).join('');
  backdrop.classList.add('open');
  backdrop.setAttribute('aria-hidden', 'false');
  if (!STILL) gsap.fromTo(modal, { y: 40, opacity: 0, rotation: -2 }, { y: 0, opacity: 1, rotation: 0, duration: 0.45, ease: 'power3.out' });
  marqueeTween && marqueeTween.pause();
  $('#modalClose').focus();
}
function closeCase() {
  backdrop.classList.remove('open');
  backdrop.setAttribute('aria-hidden', 'true');
  marqueeTween && marqueeTween.play();
  lastFocus && lastFocus.focus();
  ScrollTrigger.refresh();
}
$$('.tile.project').forEach((card) => {
  const open = () => openCase(card.dataset.case);
  card.addEventListener('click', (e) => { if (!e.target.closest('.key')) open(); });
  card.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.target.closest('.key')) { e.preventDefault(); open(); }
  });
});
$('#modalClose').addEventListener('click', closeCase);
backdrop.addEventListener('click', (e) => { if (e.target === backdrop) closeCase(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && backdrop.classList.contains('open')) closeCase(); });

/* ================= ACT 04 — JOURNEY (native arrow navigation) ================= */
const Journey = (() => {
  const scroller = $('#jScroll');
  const prev = $('#jPrev');
  const next = $('#jNext');
  const countEl = $('#jCount');
  const dotsEl = $('#jDots');
  const cards = $$('.milestone');
  if (!scroller || !cards.length) return {};

  cards.forEach((_, i) => {
    const d = document.createElement('i');
    dotsEl.appendChild(d);
  });

  const step = cards.length > 1
    ? cards[1].offsetLeft - cards[0].offsetLeft
    : cards[0].offsetWidth + 20;

  function move(dir) {
    scroller.scrollBy({ left: dir * step, behavior: 'smooth' });
    setTimeout(update, 250);
  }
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  scroller.addEventListener('scroll', update, { passive: true });
  addEventListener('resize', () => { update(); });

  function update() {
    const sl = scroller.scrollLeft;
    const max = scroller.scrollWidth - scroller.clientWidth;
    prev.disabled = sl <= 2;
    next.disabled = sl >= max - 2;
    const idx = Math.min(cards.length - 1, Math.max(0, Math.round(sl / step)));
    countEl.textContent = `${idx + 1} / ${cards.length}`;
    $$('.jdots i').forEach((d, i) => d.classList.toggle('on', i === idx));
  }
  update();
  return { move };
})();

/* ================= ACT 05 — GUITAR STRINGS + SOUND ================= */
const Guitar = (() => {
  const strings = $$('.string');
  const toggle = $('#soundToggle');
  const NOTES = [82.41, 110, 146.83, 196, 246.94, 329.63]; /* E2 A2 D3 G3 B3 E4 */
  let ctx = null;
  let enabled = false;
  let last = { time: -99, idx: -1 };

  function ensureCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  }

  function pluck(i) {
    const now = ctx.currentTime;
    if (now - last.time < 0.14 && last.idx === i) return;
    last = { time: now, idx: i };
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(NOTES[i], now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(NOTES[i] * 0.45, 40), now + 0.5);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.17, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.6);
  }

  function trigger(i) {
    if (!enabled || !ctx) return;
    if (ctx.state === 'suspended') ctx.resume();
    pluck(i);
    strings[i].classList.remove('pluck'); void strings[i].offsetWidth; strings[i].classList.add('pluck');
  }

  strings.forEach((s, i) => {
    s.addEventListener('pointerenter', () => trigger(i));
    s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); trigger(i); } });
  });

  toggle.addEventListener('click', () => {
    enabled = !enabled;
    toggle.setAttribute('aria-pressed', enabled);
    toggle.textContent = enabled ? 'Sound: on' : 'Sound: off';
    ensureCtx();
    if (enabled && ctx.state === 'suspended') ctx.resume();
  });
})();

/* ================= ACT 06 — CLOSING WORD ================= */
if (!STILL) {
  BIG_GROUPS.forEach((letters) => letters.forEach((b) => {
    const r = b.getBoundingClientRect();
    const d = Math.hypot(MOUSE.px - (r.left + r.width / 2), MOUSE.py - (r.top + r.height / 2));
    const k = Math.max(0, 1 - d / 260);
    b.style.fontVariationSettings = `"wght" ${300 + k * 500}, "wdth" ${75 + k * 25}`;
  }));
}

/* ================= MAGNETIC CTA ================= */
const CTA = $('#cta');
if (!STILL && FINE && CTA) {
  const mx = gsap.quickTo(CTA, 'x', { duration: 0.4, ease: 'power3.out' });
  const my = gsap.quickTo(CTA, 'y', { duration: 0.4, ease: 'power3.out' });
  CTA.addEventListener('pointermove', (e) => {
    const r = CTA.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < 70) { mx(dx * 0.3); my(dy * 0.3); } else { mx(0); my(0); }
  });
  CTA.addEventListener('pointerleave', () => { mx(0); my(0); });
}

/* ================= MAIN LOOP ================= */
const clock = new THREE.Clock();
function frame() {
  const t = clock.getElapsedTime();
  if (!STILL) {
    letterSwell(NAME_GROUPS, t);
    BIG_GROUPS.forEach((letters) => letters.forEach((b) => {
      const r = b.getBoundingClientRect();
      const d = Math.hypot(MOUSE.px - (r.left + r.width / 2), MOUSE.py - (r.top + r.height / 2));
      const k = Math.max(0, 1 - d / 260);
      b.style.fontVariationSettings = `"wght" ${300 + k * 500}, "wdth" ${75 + k * 25}`;
    }));
    cx = lerp(cx, MOUSE.px, 0.25);
    cy = lerp(cy, MOUSE.py, 0.25);
    CURSOR.style.transform = `translate(${cx - CURSOR.offsetWidth / 2}px, ${cy - CURSOR.offsetHeight / 2}px)`;
  }
  if (B.vis) {
    vg.rotation.y += 0.008;
    vg.rotation.x += (0.4 + MOUSE.y * 0.3 - vg.rotation.x) * 0.05;
    voxels.forEach(({ m, home, away }) => m.position.lerp(boom ? away : home, 0.12));
    B.r.render(B.s, B.c);
  }
  requestAnimationFrame(frame);
}
if (!STILL) frame(); else B.r.render(B.s, B.c);
