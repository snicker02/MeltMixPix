// js/effects/util.js — helpers shared by the effects.
//
// Every effect works on a plain { data, width, height } image (ImageData or a test object) in place.
// Effects that use randomness take a seeded generator, so the same seed gives the same result
// every time: the live preview doesn't flicker while you move a slider, and the full-size render
// used by Apply and Save matches the preview.
//
// Sizes are worked out from the image's own size (fractions of its width / height / smaller side),
// never fixed pixel counts, so the small live preview and the full-size render look the same.

/** mulberry32: small, fast, seeded PRNG returning floats in [0, 1). */
export function makeRng(seed) {
    let a = (seed >>> 0) || 0x9e3779b9;
    return function rng() {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Mix a seed with a salt so each effect in a stack gets its own stream. */
export function mixSeed(seed, salt) {
    let h = (seed ^ Math.imul(salt + 0x7f4a7c15, 0x85ebca6b)) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Bilinear sample of src (Uint8ClampedArray, w × h) at (x, y), clamped to the edge.
 * Writes 4 bytes into out[o..o+3].
 */
export function sampleBilinear(src, w, h, x, y, out, o) {
    if (x < 0) x = 0; else if (x > w - 1) x = w - 1;
    if (y < 0) y = 0; else if (y > h - 1) y = h - 1;
    const x0 = x | 0, y0 = y | 0;
    const x1 = x0 + 1 < w ? x0 + 1 : x0;
    const y1 = y0 + 1 < h ? y0 + 1 : y0;
    const fx = x - x0, fy = y - y0;
    const i00 = (y0 * w + x0) * 4, i10 = (y0 * w + x1) * 4;
    const i01 = (y1 * w + x0) * 4, i11 = (y1 * w + x1) * 4;
    const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
    out[o]     = src[i00]     * w00 + src[i10]     * w10 + src[i01]     * w01 + src[i11]     * w11 + 0.5;
    out[o + 1] = src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11 + 0.5;
    out[o + 2] = src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11 + 0.5;
    out[o + 3] = src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11 + 0.5;
}

/** Luminance of an RGB triple (0..255). */
export function luma(r, g, b) {
    return 0.299 * r + 0.587 * g + 0.114 * b;
}
