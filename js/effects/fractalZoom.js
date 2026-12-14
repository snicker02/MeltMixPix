// js/effects/fractalZoom.js — nested pinch / bulge: the image is split into halves, quarters, eighths…
// and each cell is zoomed about its own centre, weaker at each level.
import { sampleBilinear } from './util.js';

/**
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img  modified in place
 * @param {{bulge:number, depth:number}} p  bulge 1–100 (50 = none, below = pinch, above = bulge); depth 1–5
 */
export function applyFractalZoom(img, p) {
    const { data, width: w, height: h } = img;
    const src = data.slice();
    const depth = Math.max(1, Math.min(5, Math.round(p.depth)));
    const zoom = ((p.bulge - 1) / 99) * 1.6 - 0.8;
    for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
            let sx = px, sy = py;
            for (let d = 1; d <= depth; d++) {
                const lf = 2 ** (d - 1);
                const cw = w / lf, ch = h / lf;
                const cx = Math.floor(sx / cw) * cw + cw / 2;
                const cy = Math.floor(sy / ch) * ch + ch / 2;
                const s = 1 + zoom / d;
                if (s !== 0) { sx = cx + (sx - cx) / s; sy = cy + (sy - cy) / s; }
            }
            sampleBilinear(src, w, h, sx, sy, data, (py * w + px) * 4);
        }
    }
}
