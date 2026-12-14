// js/effects/blockDisplace.js — swaps random square blocks of the image.
import { makeRng } from './util.js';

/**
 * Block sizes and places are fractions of the image, so the preview and full-size render match.
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img  modified in place
 * @param {{amount:number, seed:number}} p  amount 1–100
 */
export function applyBlockDisplace(img, p) {
    const { data, width: w, height: h } = img;
    const a = p.amount / 100;
    const rng = makeRng(p.seed);
    const px = new Uint32Array(data.buffer, data.byteOffset, w * h);
    const m = Math.min(w, h);
    const maxFrac = Math.max(5 / 600, a * 0.2);   // largest block, as a fraction of the smaller side
    const count = Math.round(10 + 190 * a);
    for (let n = 0; n < count; n++) {
        const s = Math.max(1, Math.round(Math.max(3 / 600, rng() * maxFrac) * m));
        const fx1 = rng(), fy1 = rng(), fx2 = rng(), fy2 = rng();
        if (s >= w || s >= h) continue;
        const x1 = Math.floor(fx1 * (w - s)), y1 = Math.floor(fy1 * (h - s));
        const x2 = Math.floor(fx2 * (w - s)), y2 = Math.floor(fy2 * (h - s));
        if (x1 === x2 && y1 === y2) continue;
        for (let by = 0; by < s; by++) {
            const r1 = (y1 + by) * w + x1, r2 = (y2 + by) * w + x2;
            for (let bx = 0; bx < s; bx++) {
                const t = px[r1 + bx];
                px[r1 + bx] = px[r2 + bx];
                px[r2 + bx] = t;
            }
        }
    }
}
