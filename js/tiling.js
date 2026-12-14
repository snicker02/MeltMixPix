// js/tiling.js — mirror → pre-tile grid → tile shapes.
//
// Everything is drawn at the requested output size (the live preview uses a smaller size with the
// same aspect), so the saved image is sharp at any size and matches the preview exactly.
// The shape maths is the original MeltMixPix tiling; Square/Triangle is now a true elongated
// triangular tiling (rows of squares between rows of up/down triangles).

const SQ3 = Math.sqrt(3);

export const SHAPES = [
    ['grid', 'Grid'], ['brick_wall', 'Brick Wall'], ['herringbone', 'Herringbone'], ['skewed', 'Skewed'],
    ['hexagon', 'Hexagon'], ['semi_octagon_square', 'Octagon/Square'], ['l_shape_square', 'L-Shape/Square'],
    ['hexagon_triangle', 'Hexagon/Triangle'], ['square_triangle', 'Square/Triangle'], ['rhombus', 'Rhombus'],
    ['basketweave', 'Basketweave'],
];

/** Per-shape labels for the X / Y / scale sliders, and which extra sliders show. */
export function shapeLabels(shape) {
    switch (shape) {
        case 'herringbone': case 'basketweave': return { x: 'Planks X', y: 'Planks Y', scale: 'Plank scale' };
        case 'skewed': return { x: 'Tiles X', y: 'Tiles Y', scale: 'Overlap scale', skew: true };
        case 'hexagon': return { x: 'Approx. tiles X', y: 'Approx. tiles Y', scale: 'Hexagon scale' };
        case 'hexagon_triangle': return { x: 'Approx. hexes X', y: 'Approx. hexes Y', scale: 'Shape scale' };
        case 'semi_octagon_square': return { x: 'Approx. tiles X', y: 'Approx. tiles Y', scale: 'Shape scale' };
        case 'l_shape_square': case 'square_triangle': return { x: 'Approx. units X', y: 'Approx. units Y', scale: 'Shape scale' };
        case 'rhombus': return { x: 'Rhombus count X', y: 'Rhombus count Y', scale: 'Rhombus scale' };
        default: return { x: 'Tiles X', y: 'Tiles Y', scale: 'Tile scale' };
    }
}
/** The scale each shape starts at when you pick it. */
export function defaultScale(shape) { return shape === 'skewed' ? 1.05 : 1; }

function hexPath(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i <= 6; i++) {
        const a = Math.PI / 3 * i + Math.PI / 2;
        if (i) c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); else c.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
}
function octPath(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i <= 8; i++) {
        const a = Math.PI / 4 * i + Math.PI / 8;
        if (i) c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); else c.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
    }
}
function squarePath(c, x, y, s) { c.beginPath(); c.rect(x - s / 2, y - s / 2, s, s); }
function lPath(c, x, y, u) {
    c.beginPath();
    c.moveTo(x, y); c.lineTo(x + 2 * u, y); c.lineTo(x + 2 * u, y + u);
    c.lineTo(x + u, y + u); c.lineTo(x + u, y + 2 * u); c.lineTo(x, y + 2 * u); c.closePath();
}
function triPath(c, x, y, s, up) {
    const h = s * SQ3 / 2, hs = s / 2, a = h * 2 / 3, b = h / 3;
    c.beginPath();
    if (up) { c.moveTo(x, y - a); c.lineTo(x + hs, y + b); c.lineTo(x - hs, y + b); }
    else { c.moveTo(x, y + a); c.lineTo(x - hs, y - b); c.lineTo(x + hs, y - b); }
    c.closePath();
}
function rhombPath(c, x, y, w, h) {
    c.beginPath();
    c.moveTo(x, y - h / 2); c.lineTo(x + w / 2, y); c.lineTo(x, y + h / 2); c.lineTo(x - w / 2, y); c.closePath();
}

function canvas2d(c, w, h) {
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    return ctx;
}

/**
 * @param {CanvasImageSource} src  the effected source region
 * @param {number} W  output width
 * @param {number} H  output height
 * @param {{shape:string,tilesX:number,tilesY:number,scale:number,skew:number,stagger:number,
 *          mirror:string,preX:number,preY:number}} t
 * @param {{mirror:HTMLCanvasElement,pre:HTMLCanvasElement,out:HTMLCanvasElement}} cv  canvases to draw into
 * @returns {HTMLCanvasElement} cv.out
 */
export function renderTiling(src, W, H, t, cv) {
    // 0. mirror
    const m = canvas2d(cv.mirror, W, H);
    const fx = t.mirror === 'horizontal' || t.mirror === 'both';
    const fy = t.mirror === 'vertical' || t.mirror === 'both';
    m.translate(fx ? W : 0, fy ? H : 0);
    m.scale(fx ? -1 : 1, fy ? -1 : 1);
    m.drawImage(src, 0, 0, W, H);

    // 1. pre-tile grid
    const p = canvas2d(cv.pre, W, H);
    const gx = Math.max(1, t.preX | 0), gy = Math.max(1, t.preY | 0);
    const pw = W / gx, ph = H / gy;
    for (let y = 0; y < gy; y++) for (let x = 0; x < gx; x++) p.drawImage(cv.mirror, x * pw, y * ph, pw, ph);
    const pre = cv.pre;

    // 2. tiles
    const o = canvas2d(cv.out, W, H);
    const nx = Math.max(1, t.tilesX | 0), ny = Math.max(1, t.tilesY | 0), sc = t.scale;
    const stamp = (cx, cy) => o.drawImage(pre, cx - W / 2, cy - H / 2, W, H);   // image centred on a shape
    const clipped = (path, cx, cy) => { o.save(); path(); o.clip(); stamp(cx, cy); o.restore(); };

    switch (t.shape) {
        case 'brick_wall': {
            const tw = W / nx, th = H / ny, sw = tw * sc, sh = th * sc;
            for (let y = -1; y < ny + 1; y++) {
                const off = y % 2 !== 0 ? tw / 2 : 0;
                for (let x = -2; x < nx + 2; x++) o.drawImage(pre, x * tw - off + (tw - sw) / 2, y * th + (th - sh) / 2, sw, sh);
            }
            break;
        }
        case 'herringbone': {
            const sw = (W / nx) * sc, sh = (H / ny) * sc;
            const step = Math.min(sw, sh) / Math.SQRT2;
            const cols = Math.ceil(W / step) + 4, rows = Math.ceil(H / step) + 4;
            for (let r = -2; r < rows; r++) for (let c = -2; c < cols; c++) {
                const cx = c * step + step / 2, cy = r * step + step / 2;
                const a = (r + c) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4;
                o.save();
                o.translate(cx, cy); o.rotate(a);
                o.beginPath(); o.rect(-sw / 2, -sh / 2, sw, sh); o.clip();
                o.rotate(-a); o.translate(-cx, -cy);
                stamp(cx, cy);
                o.restore();
            }
            break;
        }
        case 'skewed': {
            const tw = W / nx, th = H / ny, sw = tw * sc, sh = th * sc;
            const endX = Math.ceil(W / tw) + 3;
            for (let y = -2; y < ny + 2; y++) {
                const off = y % 2 !== 0 ? tw * t.stagger : 0;
                for (let x = -3; x < endX; x++) {
                    const k = Math.abs(x % 2) === 0 ? t.skew : -t.skew;
                    o.save();
                    o.translate(x * tw - off, y * th);
                    o.transform(1, 0, k, 1, 0, 0);
                    o.drawImage(pre, (tw - sw) / 2, (th - sh) / 2, sw, sh);
                    o.restore();
                }
            }
            break;
        }
        case 'hexagon':
        case 'hexagon_triangle': {
            const r = Math.min(W / (nx * 1.5 + 0.5), H / (ny * SQ3 + 0.5 * SQ3));
            const sr = r * sc, hw = SQ3 * r, vd = 2 * r * 3 / 4;
            const cols = Math.ceil(W / hw) + 2, rows = Math.ceil(H / vd) + 2;
            const tri = t.shape === 'hexagon_triangle';
            const ss = r * sc, td = sr * SQ3 / 2 + ss * SQ3 / 6;
            for (let row = -1; row < rows; row++) for (let col = -1; col < cols; col++) {
                const cx = col * hw + (row % 2 !== 0 ? hw / 2 : 0), cy = row * vd;
                clipped(() => hexPath(o, cx, cy, sr), cx, cy);
                if (tri) for (let i = 0; i < 6; i++) {
                    const a = Math.PI / 3 * i, tx = cx + td * Math.cos(a), ty = cy + td * Math.sin(a);
                    clipped(() => triPath(o, tx, ty, ss, i % 2 === 0), tx, ty);
                }
            }
            break;
        }
        case 'semi_octagon_square': {
            const side = Math.min(W / (nx * (1 + Math.SQRT2 / 2)), H / (ny * (1 + Math.SQRT2 / 2)));
            const orad = side / (2 * Math.sin(Math.PI / 8)) * sc, sq = side * sc;
            const d = orad * Math.cos(Math.PI / 8) + sq / 2;
            const ux = Math.ceil(W / d) + 4, uy = Math.ceil(H / d) + 4;
            for (let r = -2; r < uy; r++) for (let c = -2; c < ux; c++) {
                const cx = c * d, cy = r * d;
                if (Math.abs(r % 2) === Math.abs(c % 2)) clipped(() => octPath(o, cx, cy, orad), cx, cy);
                else clipped(() => squarePath(o, cx, cy, sq), cx, cy);
            }
            break;
        }
        case 'l_shape_square': {
            const u = Math.min(W / (nx * 2), H / (ny * 2)), su = u * sc;
            const cw = 2 * u, cols = Math.ceil(W / cw) + 2, rows = Math.ceil(H / cw) + 2;
            const L = (tx, ty, rot, cx, cy) => {
                o.save();
                o.translate(tx, ty); o.rotate(rot);
                lPath(o, 0, 0, su); o.clip();
                o.rotate(-rot); o.translate(-tx, -ty);
                stamp(cx, cy);
                o.restore();
            };
            for (let r = -1; r < rows; r++) for (let c = -1; c < cols; c++) {
                const x = c * cw, y = r * cw, cx = x + u, cy = y + u;
                L(x, y + 2 * su, -Math.PI / 2, cx, cy);
                L(x + su, y, 0, cx, cy);
                L(x + su, y + 2 * su, Math.PI, cx, cy);
                L(x + 2 * su, y + su, Math.PI / 2, cx, cy);
                clipped(() => squarePath(o, cx, cy, su), cx, cy);
            }
            break;
        }
        case 'square_triangle': {
            // Elongated triangular tiling: square rows (each offset half a square from the last)
            // with a row of alternating down / up triangles between them.
            const s = Math.min(W / nx, H / (ny * (1 + SQ3 / 2)));
            const th = s * SQ3 / 2, period = s + th;
            const cols = Math.ceil(W / s) + 3, rows = Math.ceil(H / period) + 2;
            const poly = (pts, cx, cy) => {
                o.save();
                o.beginPath();
                pts.forEach(([px, py], i) => {
                    const X = cx + (px - cx) * sc, Y = cy + (py - cy) * sc;
                    if (i) o.lineTo(X, Y); else o.moveTo(X, Y);
                });
                o.closePath(); o.clip();
                stamp(cx, cy);
                o.restore();
            };
            for (let k = -1; k < rows; k++) {
                const y0 = k * period;
                const ox = (Math.abs(k) % 2) * s / 2, ox2 = (Math.abs(k + 1) % 2) * s / 2;
                for (let c = -2; c < cols; c++) {
                    const bx = ox + c * s;
                    poly([[bx, y0], [bx + s, y0], [bx + s, y0 + s], [bx, y0 + s]], bx + s / 2, y0 + s / 2);
                    poly([[bx, y0 + s], [bx + s, y0 + s], [bx + s / 2, y0 + s + th]], bx + s / 2, y0 + s + th / 3);
                    const ux = ox2 + c * s;
                    poly([[ux, y0 + s + th], [ux + s, y0 + s + th], [ux + s / 2, y0 + s]], ux + s / 2, y0 + s + th * 2 / 3);
                }
            }
            break;
        }
        case 'rhombus': {
            // rows half a rhombus apart, every other row shifted half a rhombus, so they tessellate
            const rw = W / nx, rh = H / ny;
            for (let y = -2; y < 2 * ny + 2; y++) {
                const off = Math.abs(y % 2) === 1 ? rw / 2 : 0;
                for (let x = -2; x < nx + 2; x++) {
                    const cx = x * rw + off, cy = y * rh / 2;
                    clipped(() => rhombPath(o, cx, cy, rw * sc, rh * sc), cx, cy);
                }
            }
            break;
        }
        case 'basketweave': {
            const pw2 = W / nx, ph2 = H / ny;
            for (let r = -1; r < ny + 2; r++) for (let c = -1; c < nx + 2; c++) {
                const x = c * pw2, y = r * ph2, cx = x + pw2 / 2, cy = y + ph2 / 2;
                const horiz = (Math.floor(r / 2) + Math.floor(c / 2)) % 2 === 0;
                o.save();
                o.beginPath(); o.rect(x, y, pw2, ph2); o.clip();
                if (horiz) stamp(cx, cy);
                else {
                    o.translate(cx, cy); o.rotate(Math.PI / 2); o.translate(-cx, -cy);
                    o.drawImage(pre, cx - H / 2, cy - W / 2, H, W);
                }
                o.restore();
            }
            break;
        }
        default: { // grid
            const tw = W / nx, th = H / ny, sw = tw * sc, sh = th * sc;
            for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) o.drawImage(pre, x * tw + (tw - sw) / 2, y * th + (th - sh) / 2, sw, sh);
        }
    }
    return cv.out;
}
