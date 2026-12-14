// js/main.js — MeltMixPix 2.0: UI, live preview, apply / undo, export.
//
// Pipeline (every frame of the live view, and again at full size for Apply / Save / Shelf):
//   source (current history step) → pan & zoom crop → selected effect (live) → mirror → pre-tile → tiles
// The live view runs the effect on a small copy of the crop; Apply and Save run it at full size.
// Effects are seeded and sized from the image itself, so both look the same.

import { EFFECTS, defaultParams, runEffect } from './effects/index.js';
import { SHAPES, shapeLabels, defaultScale, renderTiling } from './tiling.js';

const VERSION = '2.0.0';
const MAX_WORK = 2400;     // longest side kept for the source (bigger photos are scaled down on load)
const MAX_OUT = 8192;      // longest side of the saved image
const MAX_HISTORY = 30;

const $ = (id) => document.getElementById(id);
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };

// ---------------------------------------------------------------- state
const S = {
    history: [],            // [{ img: canvas, view: {z, cx, cy} }]
    index: -1,
    view: { z: 1, cx: 0.5, cy: 0.5 },   // zoom, crop centre as a fraction of the source
    name: 'image',
    effect: 'none',
    params: {},             // per effect id: its last-used values
    seed: 1,
    tile: { shape: 'grid', tilesX: 1, tilesY: 1, scale: 1, skew: 0.5, stagger: 0.5, mirror: 'none', preX: 1, preY: 1 },
    out: { w: 0, h: 0, keep: true },
};
const base = () => S.history[S.index]?.img || null;

// ---------------------------------------------------------------- toast / busy
let toastTimer = 0;
function toast(msg, err) {
    const t = $('toast');
    t.textContent = msg; t.className = err ? 'err' : ''; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, err ? 5000 : 2600);
}
function busy(on) { $('busy').hidden = !on; }
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

// ---------------------------------------------------------------- render stages
function newCanvas(w = 1, h = 1) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** Pan/zoom crop of the current source, drawn into a w × h canvas. */
function cropTo(w, h) {
    const img = base(), c = newCanvas(w, h), g = c.getContext('2d', { willReadFrequently: true });
    const { z, cx, cy } = S.view, W = img.width, H = img.height;
    const sw = W / z, sh = H / z;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    // draw the whole source placed so that the crop rect maps onto the canvas (handles zoom < 1 too)
    const k = w / sw;
    g.drawImage(img, (0 - (cx * W - sw / 2)) * k, (0 - (cy * H - sh / 2)) * (h / sh), W * k, H * (h / sh));
    return c;
}

/** Crop + selected effect at w × h. */
function effected(w, h) {
    const c = cropTo(w, h);
    if (S.effect !== 'none') {
        const g = c.getContext('2d', { willReadFrequently: true });
        const id = g.getImageData(0, 0, w, h);
        runEffect(S.effect, id, { ...S.params[S.effect], seed: S.seed });
        g.putImageData(id, 0, 0);
    }
    return c;
}

const scratch = { mirror: newCanvas(), pre: newCanvas(), out: newCanvas() };

/** Size of the source as stored. */
function workSize() { const b = base(); return { w: b.width, h: b.height }; }

// ---------------------------------------------------------------- live preview
let dirtyFx = true, dirtyTile = true, rafId = 0, fxCache = null;
function schedule(fx) {
    if (fx) dirtyFx = true;
    dirtyTile = true;
    if (!rafId) rafId = requestAnimationFrame(drawPreview);
}

function previewSizes() {
    const wrap = $('viewWrap').getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const maxW = Math.max(64, wrap.width * dpr), maxH = Math.max(64, wrap.height * dpr);
    const k = Math.min(1, maxW / S.out.w, maxH / S.out.h, 1400 / Math.max(S.out.w, S.out.h));
    const ow = Math.max(1, Math.round(S.out.w * k)), oh = Math.max(1, Math.round(S.out.h * k));
    // source crop for the preview: enough pixels for the preview, never more than the stored source
    const { w: W, h: H } = workSize();
    const ks = Math.min(1, Math.max(ow, oh) * 1.1 / Math.max(W, H), 1000 / Math.max(W, H));
    return { ow, oh, sw: Math.max(1, Math.round(W * ks)), sh: Math.max(1, Math.round(H * ks)) };
}

function drawPreview() {
    rafId = 0;
    if (!base()) return;
    const t0 = performance.now();
    const z = previewSizes();
    if (dirtyFx || !fxCache || fxCache.width !== z.sw || fxCache.height !== z.sh) fxCache = effected(z.sw, z.sh);
    const out = renderTiling(fxCache, z.ow, z.oh, S.tile, scratch);
    const v = $('view');
    if (v.width !== z.ow) v.width = z.ow;
    if (v.height !== z.oh) v.height = z.oh;
    const g = v.getContext('2d');
    g.clearRect(0, 0, z.ow, z.oh);
    g.drawImage(out, 0, 0);
    dirtyFx = dirtyTile = false;
    const ms = Math.round(performance.now() - t0);
    $('viewInfo').textContent = `Output ${S.out.w} × ${S.out.h}  ·  preview ${z.ow} × ${z.oh}  ·  ${ms} ms`;
    v.dataset.ms = ms;
    drawSource();
}

/** Full-size render for Save / Shelf. */
async function renderFull() {
    busy(true); await nextFrame();
    try {
        const { w, h } = workSize();
        const fx = effected(w, h);
        const cv = { mirror: newCanvas(), pre: newCanvas(), out: newCanvas() };
        return renderTiling(fx, S.out.w, S.out.h, S.tile, cv);
    } finally { busy(false); }
}

// ---------------------------------------------------------------- source panel (pan / zoom)
function drawSource() {
    const img = base(), c = $('srcView');
    if (!img) return;
    const box = $('srcBox').getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const k = Math.min((box.width - 2) / img.width, (box.height - 2) / img.height);
    const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
    c.style.width = w + 'px'; c.style.height = h + 'px';
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, c.width, c.height);
    const { z, cx, cy } = S.view;
    const rw = c.width / z, rh = c.height / z, rx = cx * c.width - rw / 2, ry = cy * c.height - rh / 2;
    g.fillStyle = 'rgba(0,0,0,.5)';
    g.beginPath(); g.rect(0, 0, c.width, c.height); g.rect(rx, ry, rw, rh); g.fill('evenodd');
    g.lineWidth = 2 * dpr; g.strokeStyle = '#fff'; g.strokeRect(rx, ry, rw, rh);
    g.setLineDash([4 * dpr, 4 * dpr]); g.strokeStyle = '#8a63d8'; g.strokeRect(rx, ry, rw, rh);
}

function setView(v, fromSlider) {
    S.view = { z: Math.min(5, Math.max(0.1, v.z)), cx: Math.min(1.5, Math.max(-0.5, v.cx)), cy: Math.min(1.5, Math.max(-0.5, v.cy)) };
    if (!fromSlider) $('zoom').value = S.view.z;
    $('zoomVal').textContent = S.view.z.toFixed(2) + '×';
    schedule(true);
}

function setupSourcePointer() {
    const c = $('srcView');
    const pts = new Map();
    let start = null, lastTap = 0, tapHandled = 0;
    const frac = (e) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
    const snapshot = () => {
        const list = [...pts.values()];
        if (list.length >= 2) {
            const [a, b] = list;
            return { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), view: { ...S.view } };
        }
        return { mx: list[0].x, my: list[0].y, d: 0, view: { ...S.view } };
    };
    c.addEventListener('pointerdown', (e) => {
        if (!base()) return;
        try { c.setPointerCapture(e.pointerId); } catch (err) { /* synthetic or already-ended pointer */ }
        pts.set(e.pointerId, frac(e));
        start = snapshot(); c.classList.add('drag');
        if (e.pointerType !== 'mouse' && pts.size === 1) {
            const now = performance.now();
            if (now - lastTap < 320 && now - tapHandled > 400) { tapHandled = now; setView({ z: 1, cx: 0.5, cy: 0.5 }); }
            lastTap = now;
        }
    });
    c.addEventListener('pointermove', (e) => {
        if (!pts.has(e.pointerId)) return;
        pts.set(e.pointerId, frac(e));
        const s = snapshot();
        // keep the snapshot consistent if a finger was added
        if ((s.d > 0) !== (start.d > 0)) { start = s; return; }
        const v = { ...start.view };
        v.cx = start.view.cx + (s.mx - start.mx);
        v.cy = start.view.cy + (s.my - start.my);
        if (s.d > 0 && start.d > 0) v.z = start.view.z * (s.d / start.d);
        setView(v);
    });
    const end = (e) => {
        pts.delete(e.pointerId);
        if (pts.size) start = snapshot(); else c.classList.remove('drag');
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('dblclick', () => setView({ z: 1, cx: 0.5, cy: 0.5 }));
    c.addEventListener('wheel', (e) => {
        if (!base()) return;
        e.preventDefault();
        setView({ ...S.view, z: S.view.z * Math.exp(-e.deltaY * 0.0015) });
    }, { passive: false });
}

// ---------------------------------------------------------------- history
function pushHistory(img, view) {
    if (S.index >= 0) S.history[S.index].view = { ...S.view };
    S.history = S.history.slice(0, S.index + 1);
    S.history.push({ img, view: { ...view } });
    if (S.history.length > MAX_HISTORY) S.history.shift();
    S.index = S.history.length - 1;
    S.view = { ...view };
    syncHistory();
}
function goHistory(d) {
    const i = S.index + d;
    if (i < 0 || i >= S.history.length) return;
    S.history[S.index].view = { ...S.view };
    S.index = i;
    setView(S.history[i].view);
    syncHistory();
    toast(d < 0 ? 'Undo' : 'Redo');
}
function syncHistory() {
    $('undoBtn').disabled = S.index <= 0;
    $('redoBtn').disabled = S.index >= S.history.length - 1;
    const { w, h } = workSize();
    $('srcInfo').textContent = `Source ${w} × ${h}` + (S.index > 0 ? `  ·  ${S.index} effect${S.index > 1 ? 's' : ''} applied` : '');
    $('zoom').value = S.view.z; $('zoomVal').textContent = S.view.z.toFixed(2) + '×';
    schedule(true);
}

async function applyEffect() {
    if (S.effect === 'none' || !base()) return;
    busy(true); await nextFrame();
    try {
        const { w, h } = workSize();
        const baked = effected(w, h);
        const label = EFFECTS[S.effect].label;
        pushHistory(baked, { z: 1, cx: 0.5, cy: 0.5 });
        setEffect('none');
        toast(`${label} applied — pick another effect to stack on top`);
    } finally { busy(false); }
}

// ---------------------------------------------------------------- loading
function fitWork(img) {
    const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    const k = Math.min(1, MAX_WORK / Math.max(iw, ih));
    const c = newCanvas(Math.max(1, Math.round(iw * k)), Math.max(1, Math.round(ih * k)));
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, c.width, c.height);
    return { canvas: c, scaled: k < 1, iw, ih };
}

function startWith(canvas, name) {
    S.history = []; S.index = -1;
    S.name = name || 'image';
    pushHistory(canvas, { z: 1, cx: 0.5, cy: 0.5 });
    setOutSize(canvas.width, canvas.height);
    setView({ z: 1, cx: 0.5, cy: 0.5 });
}

async function loadFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type) && !/\.(png|jpe?g|gif|webp|bmp|avif)$/i.test(file.name || '')) { toast('That file is not an image.', true); return; }
    try {
        const url = URL.createObjectURL(file);
        const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('could not decode')); i.src = url; });
        URL.revokeObjectURL(url);
        const r = fitWork(img);
        startWith(r.canvas, (file.name || 'image').replace(/\.[^.]+$/, ''));
        toast(r.scaled ? `Loaded ${file.name || 'image'} (scaled from ${r.iw} × ${r.ih} to ${r.canvas.width} × ${r.canvas.height})` : `Loaded ${file.name || 'image'}`);
    } catch (e) {
        toast('Could not load that image: ' + e.message, true);
    }
}

/** A colourful built-in picture so there is something to play with before you open your own. */
function demoImage() {
    const W = 1200, H = 900, c = newCanvas(W, H), g = c.getContext('2d');
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#1b0b3a'); bg.addColorStop(0.5, '#a3245f'); bg.addColorStop(1, '#f6a21e');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const cols = ['#ffd23f', '#3bceac', '#0ead69', '#ee4266', '#540d6e', '#4cc9f0', '#f72585', '#ffffff'];
    let s = 7;
    const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 46; i++) {
        const x = r() * W, y = r() * H, rad = 20 + r() * 150;
        const gr = g.createRadialGradient(x - rad / 3, y - rad / 3, rad / 8, x, y, rad);
        gr.addColorStop(0, '#fff'); gr.addColorStop(0.25, cols[i % cols.length]); gr.addColorStop(1, cols[(i + 3) % cols.length]);
        g.globalAlpha = 0.85; g.fillStyle = gr;
        g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
        g.globalAlpha = 1; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.6)'; g.stroke();
    }
    g.lineWidth = 10; g.strokeStyle = 'rgba(255,255,255,.75)';
    for (let i = 0; i < 6; i++) {
        g.beginPath();
        for (let x = 0; x <= W; x += 10) { const y = H * (i + 0.5) / 6 + Math.sin(x / 90 + i) * 40; if (x) g.lineTo(x, y); else g.moveTo(x, y); }
        g.stroke();
    }
    g.font = 'bold 120px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#000'; g.strokeText('MeltMixPix', W / 2, H / 2);
    g.fillStyle = '#fff'; g.fillText('MeltMixPix', W / 2, H / 2);
    return c;
}

// ---------------------------------------------------------------- output size
function setOutSize(w, h) {
    const k = Math.min(1, MAX_OUT / Math.max(w, h));
    S.out.w = Math.max(16, Math.round(w * k));
    S.out.h = Math.max(16, Math.round(h * k));
    $('outW').value = S.out.w; $('outH').value = S.out.h;
    schedule(false);
}
function sourceAspect() { const { w, h } = workSize(); return w / h; }
function onOutInput(which) {
    let w = Math.round(+$('outW').value) || S.out.w, h = Math.round(+$('outH').value) || S.out.h;
    if (S.out.keep) {
        const a = sourceAspect();
        if (which === 'w') h = Math.round(w / a); else w = Math.round(h * a);
    }
    w = Math.min(MAX_OUT, Math.max(16, w)); h = Math.min(MAX_OUT, Math.max(16, h));
    S.out.w = w; S.out.h = h;
    if (which === 'w') $('outH').value = h; else $('outW').value = w;
    schedule(false);
}
function sizePreset(p) {
    const { w, h } = workSize(), a = w / h;
    const long = (L) => (a >= 1 ? [L, Math.round(L / a)] : [Math.round(L * a), L]);
    let r;
    if (p === 'source') r = [w, h];
    else if (p === 'x2') r = [w * 2, h * 2];
    else if (p === 'square') { const L = Math.max(S.out.w, S.out.h); r = [L, L]; $('keepAspect').checked = S.out.keep = false; }
    else r = long(+p);
    if (p !== 'square' && !S.out.keep) { $('keepAspect').checked = S.out.keep = true; }
    setOutSize(r[0], r[1]);
}

// ---------------------------------------------------------------- save / shelf
async function save() {
    if (!base()) return;
    try {
        const out = await renderFull();
        const blob = await new Promise((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error('PNG encode failed'))), 'image/png'));
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `MeltMixPix ${S.name}.png`;   // snicker-ui.js renames it to "MeltMixPix YYMMDDHHmm.png"
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast(`Saved ${S.out.w} × ${S.out.h} PNG`);
    } catch (e) { toast('Save failed: ' + e.message, true); }
}

function setupShelf() {
    const btn = $('shelfBtn');
    if (!window.SnickerShelf) { btn.hidden = true; $('shelfSaveBtn').hidden = true; return; }
    const getImage = async () => {
        if (!base()) throw new Error('load an image first');
        const out = await renderFull();
        return new Promise((res, rej) => out.toBlob((b) => (b ? res(b) : rej(new Error('encode failed'))), 'image/png'));
    };
    window.SnickerShelf.mount({
        app: 'MeltMixPix', button: btn,
        onImage: (file) => loadFile(file),
        getImage,
        getMeta: () => ({ name: `${S.name}_MeltMixPix.png` }),
    });
    $('shelfSaveBtn').addEventListener('click', async () => {
        try {
            if (typeof window.SnickerShelf.put !== 'function') { btn.click(); return; }
            await window.SnickerShelf.put(await getImage(), { app: 'MeltMixPix', name: `${S.name}_MeltMixPix.png` });
            toast('Saved to the shelf');
        } catch (e) { toast('Shelf: ' + e.message, true); }
    });
}

// ---------------------------------------------------------------- effect UI
function fmt(d, v) {
    const n = +v;
    const s = d.step < 1 ? n.toFixed(d.step < 0.1 ? 2 : 1) : String(Math.round(n));
    return s + (d.unit || '');
}
function setEffect(id) {
    S.effect = id;
    $('effectSel').value = id;
    if (!S.params[id]) S.params[id] = defaultParams(id);
    const fx = EFFECTS[id], box = $('effectParams');
    box.textContent = '';
    for (const d of fx.params) {
        const row = document.createElement('div');
        row.className = 'row';
        const lab = document.createElement('label');
        lab.textContent = d.label; lab.htmlFor = 'fx_' + d.id;
        row.appendChild(lab);
        let input;
        if (d.type === 'range') {
            input = document.createElement('input');
            Object.assign(input, { type: 'range', min: d.min, max: d.max, step: d.step, value: S.params[id][d.id] });
            const out = document.createElement('output');
            out.textContent = fmt(d, input.value);
            input.addEventListener('input', () => { S.params[id][d.id] = +input.value; out.textContent = fmt(d, input.value); schedule(true); });
            row.append(input, out);
        } else if (d.type === 'select') {
            input = document.createElement('select');
            for (const [v, l] of d.options) input.add(new Option(l, v));
            input.value = S.params[id][d.id];
            input.addEventListener('change', () => { S.params[id][d.id] = input.value; schedule(true); });
            row.appendChild(input);
        } else {
            input = document.createElement('input');
            input.type = 'checkbox'; input.checked = !!S.params[id][d.id];
            input.addEventListener('change', () => { S.params[id][d.id] = input.checked; schedule(true); });
            row.appendChild(input);
        }
        input.id = 'fx_' + d.id;
        box.appendChild(row);
    }
    $('rerollBtn').hidden = !fx.seeded;
    $('applyBtn').disabled = id === 'none';
    schedule(true);
}

// ---------------------------------------------------------------- tiling UI
function chipGroup(boxId, items, current, onPick) {
    const box = $(boxId);
    box.textContent = '';
    for (const [v, l] of items) {
        const b = document.createElement('button');
        b.className = 'chip' + (v === current ? ' on' : '');
        b.textContent = l; b.dataset.v = v;
        b.addEventListener('click', () => {
            box.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b));
            onPick(v);
        });
        box.appendChild(b);
    }
}
const TILE_SLIDERS = [
    ['tilesX', 'tilesX', (v) => String(v | 0)], ['tilesY', 'tilesY', (v) => String(v | 0)],
    ['tileScale', 'scale', (v) => (+v).toFixed(2)], ['skew', 'skew', (v) => (+v).toFixed(1)],
    ['stagger', 'stagger', (v) => (+v).toFixed(2)], ['preX', 'preX', (v) => String(v | 0)], ['preY', 'preY', (v) => String(v | 0)],
];
function syncTileUI() {
    for (const [id, key, f] of TILE_SLIDERS) { $(id).value = S.tile[key]; $(id + 'Val').textContent = f(S.tile[key]); }
    const L = shapeLabels(S.tile.shape);
    $('tilesXLab').textContent = L.x; $('tilesYLab').textContent = L.y; $('scaleLab').textContent = L.scale;
    $('secTiling').classList.toggle('showskew', !!L.skew);
}
function setShape(shape) {
    S.tile.shape = shape;
    S.tile.scale = defaultScale(shape);
    syncTileUI();
    schedule(false);
}

// ---------------------------------------------------------------- phone tabs
function setupTabs() {
    const panel = $('panel');
    const sections = [...panel.querySelectorAll(':scope > section')];
    const bar = document.createElement('nav');
    bar.id = 'tabbar';
    panel.prepend(bar);
    const pick = (sec) => {
        sections.forEach((s) => s.classList.toggle('tabon', s === sec));
        bar.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sec === sec.id));
        store('meltmixpix.tab', sec.id);
        drawSource();
    };
    for (const s of sections) {
        const b = document.createElement('button');
        b.textContent = s.dataset.tab; b.dataset.sec = s.id;
        b.addEventListener('click', () => pick(s));
        bar.appendChild(b);
    }
    pick(sections.find((s) => s.id === store('meltmixpix.tab')) || sections[0]);
    const mq = window.matchMedia('(max-width: 760px), (max-height: 500px) and (orientation: landscape)');
    const apply = () => { document.body.classList.toggle('tabbed', mq.matches); schedule(false); };
    mq.addEventListener('change', apply);
    apply();
}

// ---------------------------------------------------------------- wiring
function init() {
    $('appVersion').textContent = 'v' + VERSION;

    for (const [id, fx] of Object.entries(EFFECTS)) $('effectSel').add(new Option(fx.label, id));
    $('effectSel').addEventListener('change', () => setEffect($('effectSel').value));
    $('rerollBtn').addEventListener('click', () => { S.seed = (Math.random() * 2 ** 31) >>> 0 || 1; schedule(true); });
    $('applyBtn').addEventListener('click', applyEffect);

    chipGroup('shapeGrid', SHAPES, S.tile.shape, setShape);
    chipGroup('mirrorGrid', [['none', 'None'], ['horizontal', 'Horizontal'], ['vertical', 'Vertical'], ['both', 'Both']], S.tile.mirror,
        (v) => { S.tile.mirror = v; schedule(false); });
    for (const [id, key, f] of TILE_SLIDERS) {
        $(id).addEventListener('input', () => { S.tile[key] = +$(id).value; $(id + 'Val').textContent = f($(id).value); schedule(false); });
    }
    syncTileUI();

    $('zoom').addEventListener('input', () => setView({ ...S.view, z: +$('zoom').value }, true));
    $('resetViewBtn').addEventListener('click', () => setView({ z: 1, cx: 0.5, cy: 0.5 }));
    setupSourcePointer();

    $('outW').addEventListener('change', () => onOutInput('w'));
    $('outH').addEventListener('change', () => onOutInput('h'));
    $('keepAspect').addEventListener('change', () => { S.out.keep = $('keepAspect').checked; if (S.out.keep) onOutInput('w'); });
    $('sizePresets').addEventListener('click', (e) => { const b = e.target.closest('[data-size]'); if (b) sizePreset(b.dataset.size); });

    const open = () => $('fileInput').click();
    $('openBtn').addEventListener('click', open);
    $('openBtn2').addEventListener('click', open);
    $('fileInput').addEventListener('change', (e) => { loadFile(e.target.files[0]); e.target.value = ''; });
    $('undoBtn').addEventListener('click', () => goHistory(-1));
    $('redoBtn').addEventListener('click', () => goHistory(1));
    $('saveBtn').addEventListener('click', save);
    $('saveBtn2').addEventListener('click', save);

    // drop / paste an image anywhere
    window.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragover'); });
    window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragover'); });
    window.addEventListener('drop', (e) => {
        e.preventDefault(); document.body.classList.remove('dragover');
        const f = [...(e.dataTransfer?.files || [])].find((x) => /^image\//.test(x.type));
        if (f) loadFile(f);
    });
    window.addEventListener('paste', (e) => {
        const it = [...(e.clipboardData?.items || [])].find((x) => /^image\//.test(x.type));
        if (it) loadFile(it.getAsFile());
    });

    window.addEventListener('keydown', (e) => {
        const tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' && e.target.type === 'number') return;
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); goHistory(e.shiftKey ? 1 : -1); }
        else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); goHistory(1); }
    });

    new ResizeObserver(() => schedule(false)).observe($('viewWrap'));
    new ResizeObserver(() => drawSource()).observe($('srcBox'));

    setupTabs();
    setEffect('none');
    startWith(demoImage(), 'demo');
    setupShelf();   // after the demo, so ?shelf=<id> replaces it

    // hooks for tests
    window.MeltMixPix = { version: VERSION, state: S, renderFull, applyEffect, setEffect, setShape, loadFile, setView, goHistory };
}

init();
