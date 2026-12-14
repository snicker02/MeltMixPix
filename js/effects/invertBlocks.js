// js/effects/invertBlocks.js — inverts colours inside random squares and circles.
import { makeRng } from './util.js';

/**
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img  modified in place
 * @param {{amount:number, shapes:'mixed'|'squares'|'circles', seed:number}} p  amount 1–100
 */
export function applyInvertBlocks(img, p) {
    const { data, width: w, height: h } = img;
    const a = p.amount / 100;
    const rng = makeRng(p.seed);
    const m = Math.min(w, h);
    const maxFrac = Math.max(5 / 600, a * 0.25);
    const count = Math.round(5 + 100 * a);
    for (let n = 0; n < count; n++) {
        const s = Math.max(1, Math.round(Math.max(3 / 600, rng() * maxFrac) * m));
        const fx = rng(), fy = rng(), shapeR = rng();
        if (s >= w || s >= h) continue;
        const x0 = Math.floor(fx * (w - s)), y0 = Math.floor(fy * (h - s));
        const circle = p.shapes === 'circles' || (p.shapes !== 'squares' && shapeR >= 0.5);
        const c = s / 2, r2 = c * c;
        for (let by = 0; by < s; by++) {
            for (let bx = 0; bx < s; bx++) {
                if (circle) {
                    const dx = bx + 0.5 - c, dy = by + 0.5 - c;
                    if (dx * dx + dy * dy >= r2) continue;
                }
                const i = ((y0 + by) * w + x0 + bx) * 4;
                data[i] = 255 - data[i]; data[i + 1] = 255 - data[i + 1]; data[i + 2] = 255 - data[i + 2];
            }
        }
    }
}
