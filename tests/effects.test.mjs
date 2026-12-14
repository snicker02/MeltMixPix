// Node tests for the effects: run with  node tests/effects.test.mjs
// Checks each effect changes the image, is repeatable with the same seed, changes with a new seed
// (seeded ones), keeps alpha where it should, and looks the same at two resolutions.
import { EFFECTS, defaultParams, runEffect } from '../js/effects/index.js';

let fails = 0;
const ok = (cond, msg) => { if (!cond) { fails++; console.log('  FAIL', msg); } };

function makeImg(w, h) {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, u = x / w, v = y / h;
        data[i] = 255 * (0.5 + 0.5 * Math.sin(u * 9));
        data[i + 1] = 255 * (0.5 + 0.5 * Math.sin(v * 7 + 1));
        data[i + 2] = 255 * (0.5 + 0.5 * Math.sin((u + v) * 5 + 2));
        data[i + 3] = 255;
    }
    return { data, width: w, height: h };
}
const clone = (img) => ({ data: img.data.slice(), width: img.width, height: img.height });
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.data.length; i++) s += Math.abs(a.data[i] - b.data[i]); return s / a.data.length; };
/** Box-downsample by an integer factor, for comparing resolutions. */
function down(img, f) {
    const w = img.width / f, h = img.height / f, out = new Float64Array(w * h * 4);
    for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) {
        const i = (y * img.width + x) * 4, o = ((y / f | 0) * w + (x / f | 0)) * 4;
        for (let c = 0; c < 4; c++) out[o + c] += img.data[i + c] / (f * f);
    }
    return { data: out, width: w, height: h };
}

const params = {
    noise: { amount: 60 }, scanLines: { darkness: 60, thickness: 4 }, sliceShift: { amount: 70 },
    pixelSort: { threshold: 160 }, channelShift: { amount: 80 }, blockDisplace: { amount: 60 },
    invertBlocks: { amount: 60 }, sierpinski: { depth: 3, fill: 'black' }, waveDistortion: { amplitude: 25 },
    fractalZoom: { bulge: 80, depth: 3 },
};
// res-independence: pixel-exact per-pixel effects (noise) can't match; the rest should be close
const resTol = { noise: null, pixelSort: 20, sliceShift: 22, blockDisplace: 22, invertBlocks: 22, channelShift: 12 };

for (const id of Object.keys(EFFECTS)) {
    if (id === 'none') continue;
    console.log(id);
    const p = { ...defaultParams(id), ...params[id], seed: 1234 };
    const src = makeImg(240, 180);
    const a = clone(src); runEffect(id, a, p);
    const b = clone(src); runEffect(id, b, p);
    ok(diff(a, src) > 0.5, `${id} changes the image (mean diff ${diff(a, src).toFixed(2)})`);
    ok(diff(a, b) === 0, `${id} repeatable with the same seed`);
    ok(!a.data.some(Number.isNaN), `${id} no NaN`);
    if (EFFECTS[id].seeded) {
        const c = clone(src); runEffect(id, c, { ...p, seed: 99 });
        ok(diff(a, c) > 0.1, `${id} new seed gives a new result`);
    }
    if (id !== 'sierpinski') {
        let alphaOk = true;
        for (let i = 3; i < a.data.length; i += 4) if (a.data[i] !== 255) { alphaOk = false; break; }
        ok(alphaOk, `${id} keeps the image opaque`);
    }
    if (resTol[id] !== null) {
        const big = makeImg(720, 540); runEffect(id, big, p);
        const small = makeImg(240, 180); runEffect(id, small, p);
        const d = diff(down(big, 3), small);
        const base = diff(down(makeImg(720, 540), 3), makeImg(240, 180));
        const tol = resTol[id] ?? 6;
        console.log(`   preview vs full-size mean diff ${d.toFixed(2)} (unchanged image: ${base.toFixed(2)}, allowed ${tol})`);
        ok(d < tol, `${id} preview matches full size`);
    }
}
// sierpinski 'clear' cuts see-through holes in the middle
{
    const img = makeImg(243, 243); runEffect('sierpinski', img, { depth: 1, fill: 'clear' });
    ok(img.data[((121 * 243) + 121) * 4 + 3] === 0, 'sierpinski centre is see-through');
    ok(img.data[3] === 255, 'sierpinski corner kept');
}
// pixel sort: sorted runs are non-decreasing in brightness
{
    const img = makeImg(200, 60); runEffect('pixelSort', img, { threshold: 256, which: 'darker', direction: 'horizontal', sortBy: 'brightness' });
    let mono = true;
    for (let x = 1; x < 200; x++) {
        const i = x * 4, j = (x - 1) * 4;
        const l = 0.299 * img.data[i] + 0.587 * img.data[i + 1] + 0.114 * img.data[i + 2];
        const m = 0.299 * img.data[j] + 0.587 * img.data[j + 1] + 0.114 * img.data[j + 2];
        if (l < m - 1e-6) { mono = false; break; }
    }
    ok(mono, 'pixel sort row is sorted by brightness');
}

console.log(fails ? `\n${fails} FAILED` : '\nall effect tests passed');
process.exit(fails ? 1 : 0);
