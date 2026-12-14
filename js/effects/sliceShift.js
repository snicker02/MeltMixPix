// js/effects/sliceShift.js — random horizontal or vertical slices slid sideways (with wrap-around).
import { makeRng } from './util.js';

/**
 * Slices are laid out in fractions of the image, so the preview and the full-size render match.
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img  modified in place
 * @param {{amount:number, direction:'horizontal'|'vertical', seed:number}} p  amount 1–100
 */
export function applySliceShift(img, p) {
    const { data, width: w, height: h } = img;
    const a = p.amount / 100;
    const rng = makeRng(p.seed);
    const src = new Uint32Array(data.slice().buffer);
    const dst = new Uint32Array(data.buffer, data.byteOffset, w * h);
    const horizontal = p.direction !== 'vertical';
    const along = horizontal ? h : w;          // slices are stacked along this axis
    const across = horizontal ? w : h;         // and shifted along this one
    const unit = 1 / 600;                      // a "row" in normalised units
    const maxSlice = (1 + 10 * a) * unit;
    const maxShift = a * 0.3;
    const prob = 0.3 + 0.6 * a;

    let pos = 0;
    while (pos < 1) {
        const roll = rng(), sizeR = rng(), shiftR = rng();
        if (roll >= prob) { pos += unit; continue; }
        const size = Math.max(unit, sizeR * maxSlice);
        const shift = Math.round((shiftR - 0.5) * 2 * maxShift * across);
        const s0 = Math.floor(pos * along), s1 = Math.min(along, Math.floor((pos + size) * along));
        pos += size;
        if (!shift) continue;
        for (let s = s0; s < s1; s++) {
            for (let c = 0; c < across; c++) {
                const from = ((c - shift) % across + across) % across;
                if (horizontal) dst[s * w + c] = src[s * w + from];
                else dst[c * w + s] = src[from * w + s];
            }
        }
    }
}
