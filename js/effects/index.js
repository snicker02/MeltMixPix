// js/effects/index.js — the effect list. The UI builds each effect's controls from `params`.
//
// Param kinds: range {min,max,step,def}, select {options:[[value,label]],def}, check {def}.
// `seeded: true` effects get a Reroll button and a seed (p.seed).

import { applyNoise } from './noise.js';
import { applyScanLines } from './scanLines.js';
import { applySliceShift } from './sliceShift.js';
import { applyPixelSort } from './pixelSort.js';
import { applyChannelShift } from './channelShift.js';
import { applyBlockDisplace } from './blockDisplace.js';
import { applyInvertBlocks } from './invertBlocks.js';
import { applySierpinski } from './sierpinski.js';
import { applyWaveDistortion } from './waveDistortion.js';
import { applyFractalZoom } from './fractalZoom.js';

const DIR = [['horizontal', 'Horizontal'], ['vertical', 'Vertical']];

export const EFFECTS = {
    none: { label: 'None', fn: null, params: [] },
    noise: {
        label: 'Noise', fn: applyNoise, seeded: true, params: [
            { id: 'amount', label: 'Amount', type: 'range', min: 1, max: 100, step: 1, def: 30 },
            { id: 'color', label: 'Color noise', type: 'check', def: false },
        ],
    },
    scanLines: {
        label: 'Scan Lines', fn: applyScanLines, params: [
            { id: 'darkness', label: 'Darkness', type: 'range', min: 1, max: 100, step: 1, def: 30 },
            { id: 'thickness', label: 'Thickness', type: 'range', min: 1, max: 20, step: 1, def: 2 },
            { id: 'direction', label: 'Direction', type: 'select', options: DIR, def: 'horizontal' },
        ],
    },
    sliceShift: {
        label: 'Slice Shift', fn: applySliceShift, seeded: true, params: [
            { id: 'amount', label: 'Amount', type: 'range', min: 1, max: 100, step: 1, def: 30 },
            { id: 'direction', label: 'Direction', type: 'select', options: DIR, def: 'horizontal' },
        ],
    },
    pixelSort: {
        label: 'Pixel Sort', fn: applyPixelSort, params: [
            { id: 'threshold', label: 'Threshold', type: 'range', min: 0, max: 255, step: 1, def: 100 },
            { id: 'which', label: 'Sort pixels', type: 'select', options: [['darker', 'Darker than threshold'], ['brighter', 'Brighter than threshold']], def: 'darker' },
            { id: 'direction', label: 'Direction', type: 'select', options: DIR, def: 'horizontal' },
            { id: 'sortBy', label: 'Sort by', type: 'select', options: [['brightness', 'Brightness'], ['hue', 'Hue'], ['saturation', 'Saturation'], ['red', 'Red'], ['green', 'Green'], ['blue', 'Blue']], def: 'brightness' },
            { id: 'reverse', label: 'Reverse order', type: 'check', def: false },
        ],
    },
    channelShift: {
        label: 'Channel Shift', fn: applyChannelShift, seeded: true, params: [
            { id: 'amount', label: 'Amount', type: 'range', min: 1, max: 100, step: 1, def: 30 },
        ],
    },
    blockDisplace: {
        label: 'Block Displacement', fn: applyBlockDisplace, seeded: true, params: [
            { id: 'amount', label: 'Amount', type: 'range', min: 1, max: 100, step: 1, def: 30 },
        ],
    },
    invertBlocks: {
        label: 'Invert Blocks/Circles', fn: applyInvertBlocks, seeded: true, params: [
            { id: 'amount', label: 'Amount', type: 'range', min: 1, max: 100, step: 1, def: 30 },
            { id: 'shapes', label: 'Shapes', type: 'select', options: [['mixed', 'Squares + circles'], ['squares', 'Squares'], ['circles', 'Circles']], def: 'mixed' },
        ],
    },
    sierpinski: {
        label: 'Sierpinski Carpet', fn: applySierpinski, params: [
            { id: 'depth', label: 'Depth', type: 'range', min: 1, max: 6, step: 1, def: 2 },
            { id: 'fill', label: 'Holes', type: 'select', options: [['clear', 'See-through'], ['black', 'Black'], ['white', 'White'], ['invert', 'Inverted']], def: 'clear' },
        ],
    },
    waveDistortion: {
        label: 'Wave Distortion', fn: applyWaveDistortion, params: [
            { id: 'amplitude', label: 'Amplitude', type: 'range', min: 0, max: 50, step: 1, def: 10 },
            { id: 'frequency', label: 'Frequency', type: 'range', min: 1, max: 50, step: 1, def: 5 },
            { id: 'phase', label: 'Phase', type: 'range', min: 0, max: 360, step: 1, def: 0, unit: '°' },
            { id: 'direction', label: 'Direction', type: 'select', options: [...DIR, ['both', 'Both']], def: 'horizontal' },
            { id: 'waveType', label: 'Wave', type: 'select', options: [['sine', 'Sine'], ['cosine', 'Cosine']], def: 'sine' },
        ],
    },
    fractalZoom: {
        label: 'Fractal Zoom', fn: applyFractalZoom, params: [
            { id: 'bulge', label: 'Pinch ↔ Bulge', type: 'range', min: 1, max: 100, step: 1, def: 30 },
            { id: 'depth', label: 'Depth', type: 'range', min: 1, max: 5, step: 1, def: 2 },
        ],
    },
};

/** Default parameter values for an effect. */
export function defaultParams(id) {
    const p = {};
    for (const d of EFFECTS[id]?.params || []) p[d.id] = d.def;
    return p;
}

/**
 * Run an effect on an image object in place.
 * @param {string} id
 * @param {{data:Uint8ClampedArray,width:number,height:number}} img
 * @param {object} params  (seed included for seeded effects)
 */
export function runEffect(id, img, params) {
    const fx = EFFECTS[id];
    if (!fx || !fx.fn) return;
    fx.fn(img, { ...defaultParams(id), ...params });
}
