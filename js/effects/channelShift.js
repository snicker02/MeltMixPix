// js/effects/channelShift.js — red, green and blue slid sideways by different random amounts (wraps).
import { makeRng } from './util.js';

/**
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img  modified in place
 * @param {{amount:number, seed:number}} p  amount 1–100 (100 = up to 10% of the width)
 */
export function applyChannelShift(img, p) {
    const { data, width: w, height: h } = img;
    const rng = makeRng(p.seed);
    const src = data.slice();
    const maxShift = w * (p.amount / 100) * 0.1;
    const sR = Math.round((rng() - 0.5) * 2 * maxShift);
    const sG = Math.round((rng() - 0.5) * 2 * maxShift);
    const sB = Math.round((rng() - 0.5) * 2 * maxShift * 0.5);
    for (let y = 0; y < h; y++) {
        const row = y * w;
        for (let x = 0; x < w; x++) {
            const i = (row + x) * 4;
            data[i]     = src[(row + ((x + sR) % w + w) % w) * 4];
            data[i + 1] = src[(row + ((x + sG) % w + w) % w) * 4 + 1];
            data[i + 2] = src[(row + ((x + sB) % w + w) % w) * 4 + 2];
        }
    }
}
