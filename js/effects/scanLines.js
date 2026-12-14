// js/effects/scanLines.js — darkened lines, horizontal or vertical.

/**
 * Line width is a fraction of the image (not a pixel count), so the live preview and the full-size
 * render show the same number of lines.
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img  modified in place
 * @param {{darkness:number, thickness:number, direction:'horizontal'|'vertical'}} p
 *   darkness 1–100; thickness 1–20, in 1/600ths of the image's smaller side (2 ≈ 2 px on a 600 px image)
 */
export function applyScanLines(img, p) {
    const { data, width: w, height: h } = img;
    const k = 1 - p.darkness / 100;
    const t = Math.max(1, p.thickness * Math.min(w, h) / 600);   // line width in pixels, may be fractional
    const vertical = p.direction === 'vertical';
    const len = vertical ? w : h;
    for (let line = 0; line < len; line++) {
        // how much of this pixel row/column falls inside a dark band (bands start at 0, 2t, 4t, …)
        const a = line, b = line + 1;
        let cover = 0;
        for (let band = Math.floor(a / (2 * t)) * 2 * t; band < b; band += 2 * t) {
            cover += Math.max(0, Math.min(b, band + t) - Math.max(a, band));
        }
        if (cover <= 0) continue;
        const f = 1 - cover * (1 - k);
        if (vertical) {
            for (let y = 0; y < h; y++) {
                const i = (y * w + line) * 4;
                data[i] *= f; data[i + 1] *= f; data[i + 2] *= f;
            }
        } else {
            const row = line * w * 4;
            for (let x = 0; x < w; x++) {
                const i = row + x * 4;
                data[i] *= f; data[i + 1] *= f; data[i + 2] *= f;
            }
        }
    }
}
