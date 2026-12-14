// js/effects/pixelSort.js — sorts runs of pixels that pass a brightness threshold.
import { luma } from './util.js';

function hue(r, g, b) {
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    if (!d) return 0;
    let h;
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return h / 6;
}
function saturation(r, g, b) {
    const max = Math.max(r, g, b) / 255, min = Math.min(r, g, b) / 255, d = max - min;
    if (!d) return 0;
    const l = (max + min) / 2;
    return l > 0.5 ? d / (2 - max - min) : d / (max + min);
}
function keyFn(sortBy) {
    switch (sortBy) {
        case 'hue': return hue;
        case 'saturation': return saturation;
        case 'red': return (r) => r;
        case 'green': return (r, g) => g;
        case 'blue': return (r, g, b) => b;
        default: return luma;
    }
}

/**
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img  modified in place
 * @param {{threshold:number, which:'darker'|'brighter', direction:'horizontal'|'vertical',
 *          sortBy:string, reverse:boolean}} p
 */
export function applyPixelSort(img, p) {
    const { data, width: w, height: h } = img;
    const px = new Uint32Array(data.buffer, data.byteOffset, w * h);
    const key = keyFn(p.sortBy);
    const darker = p.which !== 'brighter';
    const thr = p.threshold;
    const sign = p.reverse ? -1 : 1;
    const horizontal = p.direction !== 'vertical';
    const lines = horizontal ? h : w, len = horizontal ? w : h;
    const step = horizontal ? 1 : w;

    const runPx = new Uint32Array(len), runKey = new Float32Array(len);
    let order = new Array(len);

    function flush(start, n) {
        if (n < 2) return;
        for (let i = 0; i < n; i++) order[i] = i;
        const o = order.slice(0, n).sort((a, b) => sign * (runKey[a] - runKey[b]));
        for (let i = 0; i < n; i++) px[start + i * step] = runPx[o[i]];
    }

    for (let line = 0; line < lines; line++) {
        const base = horizontal ? line * w : line;
        let n = 0, start = 0;
        for (let j = 0; j < len; j++) {
            const idx = base + j * step, i = idx * 4;
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const l = luma(r, g, b);
            if (darker ? l < thr : l > thr) {
                if (n === 0) start = idx;
                runPx[n] = px[idx];
                runKey[n] = key(r, g, b);
                n++;
            } else {
                flush(start, n);
                n = 0;
            }
        }
        flush(start, n);
    }
}
