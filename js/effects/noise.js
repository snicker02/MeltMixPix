// js/effects/noise.js — random brightness noise (grey, or a separate value per channel).
import { makeRng } from './util.js';

/**
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img  modified in place
 * @param {{amount:number, color:boolean, seed:number}} p  amount 1–100
 */
export function applyNoise(img, p) {
    const data = img.data;
    const rng = makeRng(p.seed);
    const amt = 127 * (p.amount / 100);
    if (p.color) {
        for (let i = 0; i < data.length; i += 4) {
            data[i]     += (rng() - 0.5) * 2 * amt;
            data[i + 1] += (rng() - 0.5) * 2 * amt;
            data[i + 2] += (rng() - 0.5) * 2 * amt;
        }
    } else {
        for (let i = 0; i < data.length; i += 4) {
            const n = (rng() - 0.5) * 2 * amt;
            data[i] += n; data[i + 1] += n; data[i + 2] += n;
        }
    }
}
