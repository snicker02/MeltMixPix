// js/effects/waveDistortion.js — sine / cosine wave warp, horizontal, vertical or both.
import { sampleBilinear } from './util.js';

/**
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img  modified in place
 * @param {{amplitude:number, frequency:number, phase:number, direction:string, waveType:string}} p
 *   amplitude 0–50, in 1/500ths of the image's smaller side (10 ≈ 10 px on a 500 px image);
 *   frequency = full waves across the image; phase in degrees
 */
export function applyWaveDistortion(img, p) {
    const { data, width: w, height: h } = img;
    const src = data.slice();
    const amp = p.amplitude * Math.min(w, h) / 500;
    const k = Math.PI * 2 * p.frequency;
    const ph = p.phase * Math.PI / 180;
    const f = p.waveType === 'cosine' ? Math.cos : Math.sin;
    const doX = p.direction === 'horizontal' || p.direction === 'both';
    const doY = p.direction === 'vertical' || p.direction === 'both';
    const rowOff = new Float32Array(h), colOff = new Float32Array(w);
    if (doX) for (let y = 0; y < h; y++) rowOff[y] = amp * f((y / h) * k + ph);
    if (doY) for (let x = 0; x < w; x++) colOff[x] = amp * f((x / w) * k + ph);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            sampleBilinear(src, w, h, x + rowOff[y], y + colOff[x], data, (y * w + x) * 4);
        }
    }
}
