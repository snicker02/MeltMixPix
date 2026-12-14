// js/effects/sierpinski.js — Sierpinski carpet: the centre ninth of each cell is cut out, recursively.

/**
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img  modified in place
 * @param {{depth:number, fill:'clear'|'black'|'white'|'invert'}} p  depth 1–6
 */
export function applySierpinski(img, p) {
    const { data, width: w, height: h } = img;
    const fill = p.fill || 'clear';

    function hole(x, y, cw, ch) {
        const x0 = Math.floor(x), y0 = Math.floor(y);
        const x1 = Math.min(w, Math.floor(x + cw)), y1 = Math.min(h, Math.floor(y + ch));
        for (let py = y0; py < y1; py++) {
            for (let px = x0; px < x1; px++) {
                const i = (py * w + px) * 4;
                if (fill === 'clear') data[i + 3] = 0;
                else if (fill === 'black') { data[i] = data[i + 1] = data[i + 2] = 0; data[i + 3] = 255; }
                else if (fill === 'white') { data[i] = data[i + 1] = data[i + 2] = 255; data[i + 3] = 255; }
                else { data[i] = 255 - data[i]; data[i + 1] = 255 - data[i + 1]; data[i + 2] = 255 - data[i + 2]; }
            }
        }
    }
    function carpet(level, x, y, cw, ch) {
        if (level <= 0 || cw < 1 || ch < 1) return;
        const sw = cw / 3, sh = ch / 3;
        hole(x + sw, y + sh, sw, sh);
        for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 3; c++) {
                if (r === 1 && c === 1) continue;
                carpet(level - 1, x + c * sw, y + r * sh, sw, sh);
            }
        }
    }
    carpet(Math.max(1, Math.min(6, Math.round(p.depth))), 0, 0, w, h);
}
