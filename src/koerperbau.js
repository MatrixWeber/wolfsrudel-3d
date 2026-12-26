import * as THREE from 'three';
import { zufallsquelle } from './modell.js';

// Alle Vierbeiner teilen sich dieses Skelett. Rumpfringe: [z, y, halbe Breite, halbe Höhe, Knochen 0 Becken … 4 Kopf].
// Gelenke der Beine: [y, z] für oben, Mitte, unten, Boden. Maße in Metern, z zeigt nach vorn.
export const KNOCHEN = ['becken', 'ruecken', 'brust', 'hals', 'kopf', 'kiefer', 'ohrL', 'ohrR', 'schwanz1', 'schwanz2', 'schwanz3', 'auge'];
export const BEINE = ['VL', 'VR', 'HL', 'HR'];

const WOLF = {
    rumpf: [
        [-0.55, 0.665, 0.03, 0.05, 0], [-0.5, 0.668, 0.096, 0.112, 0], [-0.41, 0.668, 0.134, 0.146, 0], [-0.28, 0.668, 0.132, 0.143, 0.3], [-0.12, 0.662, 0.12, 0.134, 0.8],
        [0.04, 0.645, 0.13, 0.16, 1.1], [0.18, 0.63, 0.145, 0.192, 1.6], [0.31, 0.632, 0.146, 0.205, 2], [0.41, 0.665, 0.134, 0.188, 2.3], [0.49, 0.715, 0.12, 0.162, 2.7],
        [0.57, 0.777, 0.11, 0.142, 3.1], [0.645, 0.832, 0.104, 0.126, 3.5], [0.7, 0.868, 0.106, 0.112, 3.9], [0.75, 0.885, 0.107, 0.1, 4], [0.8, 0.886, 0.091, 0.086, 4],
        [0.845, 0.875, 0.066, 0.066, 4], [0.885, 0.866, 0.05, 0.05, 4], [0.945, 0.86, 0.043, 0.042, 4], [0.992, 0.857, 0.037, 0.034, 4], [1.018, 0.857, 0.022, 0.022, 4],
    ],
    wirbel: { becken: [0.64, -0.36], ruecken: [0.64, -0.05], brust: [0.62, 0.24], hals: [0.67, 0.44], kopf: [0.865, 0.69], kiefer: [0.85, 0.8], schwanz: [0.71, -0.51] },
    vorn: { x: 0.082, gelenke: [[0.58, 0.35], [0.415, 0.3], [0.17, 0.335], [0, 0.35]], dicken: [[0.055, 0.1], [0.054, 0.084], [0.043, 0.056], [0.032, 0.039], [0.03, 0.036], [0.026, 0.031], [0.034, 0.04]], pfote: [0.042, 0.064] },
    hinten: { x: 0.078, gelenke: [[0.65, -0.36], [0.445, -0.27], [0.215, -0.455], [0, -0.405]], dicken: [[0.06, 0.12], [0.063, 0.112], [0.048, 0.072], [0.031, 0.044], [0.026, 0.035], [0.024, 0.029], [0.032, 0.038]], pfote: [0.039, 0.061] },
    schwanz: { laenge: 0.46, dicken: [0.03, 0.043, 0.05, 0.05, 0.036, 0.006], winkel: 0.42 },
    ohr: { ort: [0.062, 0.962, 0.72], hoch: 0.1, breit: 0.052, aussen: 0.3 },
    auge: { ort: [0.0575, 0.905, 0.833], r: 0.0165, iris: '#eeb03c' },
    kiefer: { von: [0.836, 0.79], bis: [0.828, 0.972], dick: [0.043, 0.023] },
    nase: { ort: [0, 0.87, 1.018], r: 0.02 },
    schalen: 15,
    fell: (teil, p, t) => teil === 'bein' ? THREE.MathUtils.lerp(0.012, 0.036, smooth(0.35, 0.62, p.y)) : teil === 'schwanz' ? 0.078 * (1 - 0.35 * t) : teil === 'ohr' ? 0.012 : teil === 'kiefer' ? 0.009
        : p.z > 0.68 ? Math.max(0.004, THREE.MathUtils.lerp(p.y < 0.88 && p.z < 0.8 ? 0.055 : 0.026, 0.006, smooth(0.76, 0.88, p.z)) * smooth(0.012, 0.05, Math.hypot(Math.abs(p.x) - 0.06, p.y - 0.905, p.z - 0.838)))
        : 0.058 + 0.036 * Math.exp(-(((p.z - 0.5) / 0.17) ** 2)) + 0.022 * smooth(-0.7, -1, p.y - 1.2 + Math.abs(p.z - 0.35)),
    farbe: wolfsfarbe,
};

const REH = {
    rumpf: [
        [-0.5, 0.73, 0.035, 0.05, 0], [-0.45, 0.72, 0.1, 0.12, 0], [-0.34, 0.71, 0.125, 0.15, 0], [-0.16, 0.69, 0.125, 0.15, 0.6], [0.02, 0.67, 0.132, 0.165, 1.1], [0.2, 0.67, 0.125, 0.175, 1.8],
        [0.32, 0.7, 0.108, 0.155, 2.1], [0.41, 0.78, 0.074, 0.115, 2.6], [0.47, 0.89, 0.056, 0.08, 3], [0.525, 1.0, 0.05, 0.065, 3.4], [0.575, 1.085, 0.05, 0.06, 3.9], [0.64, 1.115, 0.052, 0.056, 4],
        [0.71, 1.098, 0.041, 0.046, 4], [0.78, 1.07, 0.03, 0.035, 4], [0.835, 1.05, 0.027, 0.029, 4], [0.858, 1.043, 0.015, 0.016, 4],
    ],
    wirbel: { becken: [0.7, -0.34], ruecken: [0.69, -0.05], brust: [0.68, 0.24], hals: [0.76, 0.4], kopf: [1.09, 0.59], kiefer: [1.06, 0.66], schwanz: [0.77, -0.47] },
    vorn: { x: 0.066, gelenke: [[0.62, 0.29], [0.46, 0.25], [0.25, 0.29], [0, 0.29]], dicken: [[0.045, 0.085], [0.036, 0.055], [0.027, 0.034], [0.018, 0.022], [0.018, 0.021], [0.012, 0.015], [0.015, 0.018]], pfote: [0.018, 0.028] },
    hinten: { x: 0.068, gelenke: [[0.69, -0.34], [0.5, -0.26], [0.3, -0.42], [0, -0.38]], dicken: [[0.055, 0.12], [0.05, 0.095], [0.034, 0.052], [0.02, 0.028], [0.017, 0.023], [0.013, 0.016], [0.015, 0.018]], pfote: [0.018, 0.028] },
    schwanz: { laenge: 0.07, dicken: [0.02, 0.026, 0.026, 0.02, 0.012, 0.004], winkel: 0.5 },
    ohr: { ort: [0.045, 1.15, 0.585], hoch: 0.125, breit: 0.034, aussen: 0.75 },
    auge: { ort: [0.045, 1.115, 0.675], r: 0.014, iris: '#1a120c' },
    kiefer: { von: [1.055, 0.665], bis: [1.027, 0.815], dick: [0.024, 0.014] },
    nase: { ort: [0, 1.055, 0.857], r: 0.014 },
    schalen: 7,
    fell: teil => ({ bein: 0.007, schwanz: 0.03, ohr: 0.008, kiefer: 0.004 })[teil] ?? 0.018,
    farbe: (teil, p, n) => teil === 'schwanz' || (teil === 'rumpf' && p.z < -0.43) ? '#e9ddc4' : n.y < -0.45 && teil === 'rumpf' ? '#c9a57a' : p.z > 0.8 ? '#4a372a' : teil === 'bein' && p.y < 0.08 ? '#2b211b' : '#96603a',
};
const HIRSCH = {
    ...REH, geweih: true, schalen: 7,
    farbe: (teil, p, n) => teil === 'schwanz' || (teil === 'rumpf' && p.z < -0.42) ? '#c99e68' : p.z > 0.3 && p.y > 0.62 && p.z < 0.62 ? '#5b4030' : teil === 'bein' && p.y < 0.4 ? '#4f3b2d' : n.y < -0.45 ? '#86694d' : '#957154',
};
const WILDSCHWEIN = {
    rumpf: [
        [-0.56, 0.56, 0.035, 0.05, 0], [-0.5, 0.55, 0.11, 0.13, 0], [-0.32, 0.545, 0.165, 0.195, 0], [-0.06, 0.555, 0.18, 0.232, 1], [0.18, 0.58, 0.186, 0.26, 1.8], [0.36, 0.58, 0.165, 0.245, 2.2],
        [0.48, 0.55, 0.135, 0.2, 3], [0.6, 0.505, 0.108, 0.15, 3.9], [0.72, 0.455, 0.08, 0.102, 4], [0.84, 0.41, 0.055, 0.066, 4], [0.94, 0.38, 0.043, 0.047, 4], [0.965, 0.372, 0.036, 0.04, 4],
    ],
    wirbel: { becken: [0.56, -0.35], ruecken: [0.57, -0.05], brust: [0.57, 0.2], hals: [0.57, 0.4], kopf: [0.53, 0.55], kiefer: [0.42, 0.66], schwanz: [0.63, -0.52] },
    vorn: { x: 0.095, gelenke: [[0.48, 0.3], [0.33, 0.25], [0.13, 0.29], [0, 0.3]], dicken: [[0.06, 0.1], [0.05, 0.075], [0.038, 0.048], [0.028, 0.034], [0.027, 0.03], [0.022, 0.026], [0.025, 0.029]], pfote: [0.026, 0.038] },
    hinten: { x: 0.09, gelenke: [[0.52, -0.35], [0.36, -0.27], [0.19, -0.42], [0, -0.37]], dicken: [[0.07, 0.13], [0.06, 0.105], [0.042, 0.062], [0.03, 0.038], [0.026, 0.032], [0.022, 0.026], [0.025, 0.029]], pfote: [0.026, 0.038] },
    schwanz: { laenge: 0.22, dicken: [0.014, 0.012, 0.01, 0.01, 0.016, 0.004], winkel: 0.25 },
    ohr: { ort: [0.065, 0.63, 0.57], hoch: 0.1, breit: 0.04, aussen: 0.3 },
    auge: { ort: [0.068, 0.5, 0.71], r: 0.01, iris: '#1a120c' },
    kiefer: { von: [0.4, 0.68], bis: [0.355, 0.9], dick: [0.04, 0.022] },
    nase: { ort: [0, 0.372, 0.968], r: 0.03 },
    schalen: 9,
    fell: (teil, p) => ({ bein: 0.012, schwanz: 0.012, ohr: 0.015, kiefer: 0.01 })[teil] ?? (p.y > 0.66 ? 0.055 : 0.03),
    farbe: (teil, p, n) => teil === 'bein' && p.y < 0.25 ? '#1c1815' : p.z > 0.86 ? '#463a34' : p.y > 0.7 ? '#2e2722' : n.y < -0.4 ? '#4c4037' : '#4a3d32',
};
const SCHAF = {
    ...REH,
    rumpf: [
        [-0.48, 0.6, 0.04, 0.06, 0], [-0.43, 0.6, 0.14, 0.15, 0], [-0.3, 0.6, 0.185, 0.195, 0], [-0.05, 0.59, 0.2, 0.21, 1], [0.18, 0.59, 0.185, 0.205, 1.8], [0.31, 0.62, 0.15, 0.17, 2.2],
        [0.4, 0.69, 0.1, 0.12, 2.8], [0.46, 0.76, 0.075, 0.09, 3.4], [0.52, 0.8, 0.062, 0.07, 4], [0.59, 0.79, 0.05, 0.056, 4], [0.66, 0.755, 0.038, 0.042, 4], [0.71, 0.73, 0.03, 0.033, 4], [0.725, 0.725, 0.015, 0.02, 4],
    ],
    wirbel: { becken: [0.6, -0.3], ruecken: [0.6, -0.05], brust: [0.6, 0.2], hals: [0.66, 0.35], kopf: [0.8, 0.48], kiefer: [0.75, 0.55], schwanz: [0.66, -0.45] },
    vorn: { ...REH.vorn, x: 0.09, gelenke: [[0.5, 0.25], [0.37, 0.21], [0.19, 0.25], [0, 0.25]] },
    hinten: { ...REH.hinten, x: 0.09, gelenke: [[0.55, -0.3], [0.4, -0.23], [0.23, -0.36], [0, -0.32]] },
    schwanz: { laenge: 0.2, dicken: [0.03, 0.035, 0.035, 0.03, 0.025, 0.006], winkel: 0.1 },
    ohr: { ort: [0.055, 0.83, 0.5], hoch: 0.1, breit: 0.03, aussen: 1.5 },
    auge: { ort: [0.049, 0.795, 0.6], r: 0.011, iris: '#2a1d12' },
    kiefer: { von: [0.745, 0.57], bis: [0.705, 0.69], dick: [0.026, 0.015] },
    nase: { ort: [0, 0.735, 0.722], r: 0.012 },
    schalen: 9,
    fell: (teil, p) => ({ bein: p.y > 0.35 ? 0.05 : 0.006, schwanz: 0.03, ohr: 0.006, kiefer: 0.004 })[teil] ?? (p.z > 0.5 ? 0.008 : 0.075),
    farbe: (teil, p) => (teil === 'bein' && p.y < 0.33) || p.z > 0.52 || teil === 'ohr' || teil === 'kiefer' ? '#54473c' : '#d8ceb8',
};
const HUND = {
    ...WOLF, ohr: { ...WOLF.ohr, aussen: 1.9, hoch: 0.1 }, auge: { ...WOLF.auge, iris: '#3b2415' },
    farbe: (teil, p) => teil === 'ohr' ? '#d9cba9' : p.z > 0.84 && teil !== 'bein' ? '#e8e0cf' : '#efe8d8',
};
export const ARTEN = { wolf: WOLF, reh: REH, hirsch: HIRSCH, wildschwein: WILDSCHWEIN, schaf: SCHAF, hund: HUND };

function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

const farbtopf = new THREE.Color(), zweite = new THREE.Color();
function wolfsfarbe(teil, p, n, t)
{
    const f = farbtopf.set('#8c8071'), zu = (hex, a) => f.lerp(zweite.set(hex), a);
    if (teil === 'bein') {
        zu('#b5a084', 0.8);
        zu('#6f655a', 0.85 * smooth(0.4, 0.6, p.y));
        if (p.z > 0) zu('#4a4038', 0.7 * smooth(0.55, 0.95, n.z) * smooth(0.06, 0.16, p.y) * smooth(0.5, 0.35, p.y));
        zu('#cdb893', smooth(0.12, 0.02, p.y) * 0.6);
        return f;
    }
    if (teil === 'schwanz') { zu('#3b3129', 0.35 * smooth(-0.2, 0.8, n.y)); zu('#1f1a17', smooth(0.74, 0.9, t)); return f; }
    if (teil === 'ohr') return n.z > 0.35 ? f.set('#c9b594') : f.set('#6f5c49');
    if (teil === 'kiefer') return f.set('#e6dcc7');
    // Rumpf: dunkler Sattel, helle Flanke und Bauchseite, heller Fleck hinter der Schulter
    const oben = n.y;
    zu('#24211f', 0.88 * smooth(-0.15, 0.75, oben) * smooth(0.72, 0.5, p.z) * smooth(-0.56, -0.4, p.z));
    zu('#a8957a', 0.55 * smooth(0.1, -0.3, oben) * smooth(-0.9, -0.3, oben));
    zu('#cdbd9e', 0.85 * smooth(-0.3, -0.85, oben));
    zu('#b3a48b', 0.42 * Math.exp(-(((p.z - 0.15) / 0.085) ** 2)) * smooth(0.9, 0.4, oben));
    zu('#c9bda6', 0.7 * smooth(0.15, 0.75, n.z) * smooth(0.25, 0.4, p.z));
    if (p.z > 0.6) {
        zu('#5f5449', 0.75 * smooth(0.66, 0.76, p.z) * smooth(0.2, 0.8, oben));
        // Helle Wangen und Lefzen, dunkle Augenumrandung, helle Punkte über den Augen
        zu('#ece2cf', 0.9 * smooth(0.7, 0.76, p.z) * smooth(0.25, -0.2, oben));
        zu('#ece2cf', 0.55 * Math.exp(-((Math.hypot(Math.abs(p.x) - 0.036, p.y - 0.95, p.z - 0.822) / 0.016) ** 2)));
        zu('#2b231e', 0.92 * Math.exp(-((Math.hypot(Math.abs(p.x) - 0.06, (p.y - 0.904) * 1.3, p.z - 0.84) / 0.021) ** 2)));
        zu('#75614c', 0.7 * smooth(0.86, 0.95, p.z) * smooth(0.3, 0.9, oben));
    }
    return f;
}

const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
/** Verdichtet eine Liste von Ringen glatt. */
function verdichte(ringe, n)
{
    const aus = [];
    for (let i = 0; i < ringe.length - 1; i++) for (let j = 0; j < n; j++) {
        const [a, b, c, d] = [ringe[Math.max(0, i - 1)], ringe[i], ringe[i + 1], ringe[Math.min(ringe.length - 1, i + 2)]];
        aus.push(b.map((_, k) => cr(a[k], b[k], c[k], d[k], j / n)));
    }
    aus.push(ringe.at(-1));
    return aus;
}

class Bauteil
{
    constructor() { this.v = []; this.i = []; }
    ecke(p, n, bein, farbe, laenge, strich) { return this.v.push({ p, n, bein, f: new THREE.Color(farbe), laenge, strich }) - 1; }

    /** Röhre aus Ringen [z, y, rx, rh, knochen] an der Stelle x. */
    schlauch(spec, teil, ringe, seg, x0, knochen, strich, muld)
    {
        const start = this.v.length;
        const R = ringe.length;
        ringe.forEach(([z, y, rx, rh, k], r) => {
            const a = ringe[Math.max(0, r - 1)], b = ringe[Math.min(R - 1, r + 1)];
            const tz = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tz, ty) || 1;
            for (let s = 0; s <= seg; s++) {
                const w = s / seg * Math.PI * 2, c = Math.cos(w), si = Math.sin(w);
                const p = new THREE.Vector3(x0 + c * rx, y + si * rh * tz / l, z - si * rh * ty / l);
                const n = new THREE.Vector3(c / Math.max(rx, 0.004), si * tz / l / Math.max(rh, 0.004), -si * ty / l / Math.max(rh, 0.004)).normalize();
                muld?.(p, n, r / (R - 1));
                this.ecke(p, n, knochen(k), spec.farbe(teil, p, n, r / (R - 1)), spec.fell(teil, p, r / (R - 1)), strich(p, tz / l, ty / l));
            }
        });
        for (let r = 0; r < R - 1; r++) for (let s = 0; s < seg; s++) {
            const a = start + r * (seg + 1) + s, b = a + 1, c = a + seg + 1;
            this.i.push(a, b, c, b, c + 1, c);
        }
    }

    /** Fertige Three-Geometrie ohne Fell */
    feste(geo, bein, farbe)
    {
        const start = this.v.length, { position: p, normal: n } = geo.attributes;
        for (let i = 0; i < p.count; i++) {
            const v = new THREE.Vector3().fromBufferAttribute(p, i);
            this.ecke(v, new THREE.Vector3().fromBufferAttribute(n, i), [[bein, 1]], typeof farbe === 'function' ? farbe(v) : farbe, 0, new THREE.Vector3());
        }
        for (const i of geo.index.array) this.i.push(start + i);
    }

    geometrie(schalen)
    {
        const n = this.v.length, behaart = this.i.filter((_, i, a) => { const d = i - i % 3; return this.v[a[d]].laenge > 0; });
        const zahl = n * schalen;
        const feld = g => new Float32Array(zahl * g);
        const pos = feld(3), nor = feld(3), far = feld(3), str = feld(3), haar = feld(2), si = new Uint16Array(zahl * 4), sw = feld(4);
        const index = [...this.i];
        for (let s = 0; s < schalen; s++) {
            this.v.forEach((v, j) => {
                const k = s * n + j;
                v.p.toArray(pos, k * 3); v.n.toArray(nor, k * 3); v.f.toArray(far, k * 3); v.strich.toArray(str, k * 3);
                haar[k * 2] = s / Math.max(1, schalen - 1); haar[k * 2 + 1] = v.laenge;
                v.bein.forEach(([b, w], q) => { si[k * 4 + q] = b; sw[k * 4 + q] = w; });
            });
            if (s) for (const i of behaart) index.push(i + s * n);
        }
        const g = new THREE.BufferGeometry();
        for (const [name, a, b] of [['position', pos, 3], ['normal', nor, 3], ['color', far, 3], ['strich', str, 3], ['haar', haar, 2], ['skinIndex', si, 4], ['skinWeight', sw, 4]]) g.setAttribute(name, new THREE.BufferAttribute(a, b));
        g.setIndex(index);
        Object.assign(g.userData, { haut: this.i.length, schale: behaart.length, schalen });
        return g;
    }
}

const zwischen = (basis, letzter) => roh => { const k = Math.min(letzter, Math.max(0, roh)), a = Math.floor(k), t = smooth(0, 1, k - a); return t > 0.001 ? [[basis + a, 1 - t], [basis + a + 1, t]] : [[basis + a, 1]]; };
export const beinknochen = i => KNOCHEN.length + i * 4;

const fertig = {};
/** Haut, Haare und Gelenke einer Tierart. Alle Tiere einer Art teilen sich die Geometrie. */
export function koerperbau(art)
{
    if (fertig[art]) return fertig[art];
    const s = ARTEN[art], b = new Bauteil(), K = Object.fromEntries(KNOCHEN.map((k, i) => [k, i]));
    const nachHinten = p => new THREE.Vector3(0, p.z > 0.4 && p.z < 0.66 ? -0.9 : -0.45, -1).normalize();
    const deckel = ([z, y, , , k], dz) => [z + dz, y, 0.002, 0.002, k];
    b.schlauch(s, 'rumpf', verdichte([deckel(s.rumpf[0], -0.008), ...s.rumpf, deckel(s.rumpf.at(-1), 0.006)], art === 'wolf' || art === 'hund' ? 3 : 2), art === 'wolf' ? 26 : 18, 0, zwischen(0, 4), nachHinten);
    BEINE.forEach((name, i) => {
        const m = i < 2 ? s.vorn : s.hinten, g = m.gelenke, x = m.x * (i % 2 ? -1 : 1);
        const mitte = (a, c) => [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
        const punkte = [g[0], mitte(g[0], g[1]), g[1], mitte(g[1], g[2]), g[2], mitte(g[2], g[3]), [0.05, g[3][1] - (g[3][1] - g[2][1]) * 0.2]];
        const knochen = [0, 0, 0.6, 1, 1.6, 2, 2.4];
        const ringe = punkte.map(([y, z], j) => [z, y, ...m.dicken[j], knochen[j]]);
        ringe.unshift([g[0][1], g[0][0] + m.dicken[0][1] * 0.8, 0.012, 0.03, 0]);
        // Pfote oder Huf, unten flach
        ringe.push([g[3][1] + 0.014, 0.026, ...m.pfote, 3], [g[3][1] + 0.016, 0.006, m.pfote[0] * 0.94, m.pfote[1] * 0.94, 3], [g[3][1] + 0.016, 0, 0.004, 0.004, 3]);
        const erstes = beinknochen(i);
        const fein = verdichte(ringe.slice(0, -2), 2);
        b.schlauch(s, 'bein', [...fein, ...ringe.slice(-2)], 12, x, zwischen(erstes, 3), () => new THREE.Vector3(0, -1, -0.25));
    });
    const [sy, sz] = s.wirbel.schwanz, sch = s.schwanz;
    const schwanzpunkt = t => [sz - Math.sin(sch.winkel + t * 0.1) * t * sch.laenge, sy - Math.cos(sch.winkel + t * 0.1) * t * sch.laenge];
    b.schlauch(s, 'schwanz', verdichte(sch.dicken.map((d, i) => { const t = i / 5; return [...schwanzpunkt(t), d, d, Math.min(2, t * 2.4)]; }), 3), 12, 0, zwischen(K.schwanz1, 2), (p, tz, ty) => new THREE.Vector3(0, ty, tz));
    // Unterkiefer mit Zähnen und Zunge
    const { von, bis, dick } = s.kiefer;
    b.schlauch(s, 'kiefer', verdichte([[von[1] - 0.02, von[0], 0.006, 0.006, 0], [von[1], von[0], dick[0], dick[1], 0], [(von[1] + bis[1]) / 2, (von[0] + bis[0]) / 2, dick[0] * 0.8, dick[1] * 0.85, 0], [bis[1], bis[0], dick[0] * 0.6, dick[1] * 0.7, 0], [bis[1] + 0.016, bis[0] + 0.003, 0.004, 0.004, 0]], 2), 12, 0, () => [[K.kiefer, 1]], () => new THREE.Vector3(0, 0, -1));
    if (art === 'wolf' || art === 'hund') {
        const zahn = (x, y, z, h, dreh, k) => b.feste(new THREE.ConeGeometry(0.0052, h, 6).rotateX(dreh).translate(x, y, z), k, '#f3ecd9');
        for (const x of [-1, 1]) {
            zahn(x * 0.026, 0.836, 0.968, 0.03, Math.PI, K.kopf);
            zahn(x * 0.0205, 0.85, 0.966, 0.024, 0, K.kiefer);
            for (let i = 0; i < 4; i++) zahn(x * (0.03 + i * 0.002), 0.84, 0.938 - i * 0.02, 0.014, Math.PI, K.kopf);
        }
        b.feste(new THREE.SphereGeometry(1, 10, 6).scale(0.022, 0.006, 0.068).translate(0, 0.85, 0.9), K.kiefer, '#b9625c');
    }
    // Ohren: flache Schalen
    const [ox, oy, oz] = s.ohr.ort;
    for (const x of [1, -1]) {
        const g = new THREE.ConeGeometry(s.ohr.breit, s.ohr.hoch, 14, 5, true).translate(0, s.ohr.hoch / 2 - 0.012, 0).scale(1, 1, 0.42);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) * -0.35);
        g.computeVertexNormals();
        g.rotateX(0.12).rotateZ(-s.ohr.aussen * x).translate(ox * x, oy, oz);
        const start = b.v.length;
        for (let i = 0; i < p.count; i++) {
            const v = new THREE.Vector3().fromBufferAttribute(p, i), n = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, i);
            b.ecke(v, n, [[x > 0 ? K.ohrL : K.ohrR, 1]], s.farbe('ohr', v, n, 0), s.fell('ohr', v, 0), new THREE.Vector3(0, 1, -0.3));
        }
        for (const i of g.index.array) b.i.push(start + i);
    }
    const [ax, ay, az] = s.auge.ort;
    for (const x of [1, -1]) {
        const blick = new THREE.Vector3(x * 0.72, 0.12, 0.68).normalize(), mitte = new THREE.Vector3(ax * x, ay, az);
        b.feste(new THREE.SphereGeometry(s.auge.r, 18, 14).translate(...mitte), K.auge, v => {
            const w = v.clone().sub(mitte).normalize().dot(blick);
            return w > 0.9 ? '#0b0907' : w > 0.45 ? s.auge.iris : '#2a1d14';
        });
        b.feste(new THREE.SphereGeometry(s.auge.r * 0.2, 6, 5).translate(...mitte.clone().addScaledVector(blick, s.auge.r * 0.92).add(new THREE.Vector3(0, s.auge.r * 0.32, 0))), K.auge, '#ffffff');
    }
    b.feste(new THREE.SphereGeometry(1, 12, 8).scale(s.nase.r, s.nase.r * 0.8, s.nase.r * 0.75).translate(...s.nase.ort), K.kopf, '#15110f');
    if (s.geweih) {
        const stange = (a, c, r) => b.feste(new THREE.CylinderGeometry(r * 0.45, r, a.distanceTo(c), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), c.clone().sub(a).normalize())).translate(...a.clone().add(c).multiplyScalar(0.5)), K.kopf, '#a48a68');
        for (const x of [1, -1]) {
            const P = [[0.03, 1.15, 0.6], [0.12, 1.27, 0.53], [0.19, 1.42, 0.5], [0.18, 1.58, 0.54]].map(p => new THREE.Vector3(p[0] * x, p[1], p[2]));
            for (let i = 0; i < 3; i++) stange(P[i], P[i + 1], 0.017 - i * 0.003);
            for (const [i, d] of [[0, [0.03, 0.07, 0.17]], [1, [0.05, 0.08, 0.13]], [2, [0.09, 0.1, 0.05]], [2, [-0.05, 0.13, -0.04]]]) stange(P[i], P[i].clone().add(new THREE.Vector3(d[0] * x, d[1], d[2])), 0.011);
        }
    }
    const orte = { ...s.wirbel, ohrL: [oy, oz, ox], ohrR: [oy, oz, -ox], auge: [ay, az], schwanz1: s.wirbel.schwanz, schwanz2: [...schwanzpunkt(0.42)].reverse(), schwanz3: [...schwanzpunkt(0.8)].reverse() };
    return fertig[art] = { spec: s, geometrie: b.geometrie(s.schalen), orte };
}

const uZeit = { value: 0 };
/** Fellstoff. Jedes Tier bekommt seinen eigenen, die Shader sind für alle gleich. */
export function fellstoff({ ton = '#ffffff', dichte = 190 } = {})
{
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, color: ton, side: THREE.DoubleSide });
    m.userData.u = { uDicht: { value: dichte }, uFell: { value: 1 }, uNacken: { value: 0 }, uRaeude: { value: 0 }, uDa: { value: 1 }, uSchnee: { value: 0 }, uZeit };
    m.onBeforeCompile = fellshader;
    return m;
}
function fellshader(s)
{
    Object.assign(s.uniforms, this.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 strich; attribute vec2 haar; uniform float uFell, uNacken; varying vec3 vRuhe; varying float vSchale, vHaar, vOben;`)
        .replace('#include <begin_vertex>', `
            vec3 transformed = position;
            vRuhe = position; vSchale = haar.x; vHaar = haar.y;
            float nacken = uNacken * smoothstep(0.2, 0.8, normal.y) * smoothstep(-0.55, 0.1, position.z) * smoothstep(0.75, 0.6, position.z);
            float lang = haar.y * uFell * (1.0 + nacken * 1.3);
            transformed += normal * lang * haar.x * 0.8 + strich * lang * haar.x * haar.x * 0.9 * (1.0 - nacken * 0.8);`)
        .replace('#include <project_vertex>', '#include <project_vertex>\nvOben = transformedNormal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uDicht, uRaeude, uDa, uSchnee; varying vec3 vRuhe; varying float vSchale, vHaar, vOben;
        float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
        float weich(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
                       mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
            if (uDa < 0.999 && h31(vec3(gl_FragCoord.xy, 7.0)) > uDa) discard;
            if (vHaar > 0.0) {
                vec3 q = vRuhe * uDicht * (vHaar < 0.016 ? 1.9 : 1.0) + 200.0;
                // Mit der Entfernung werden aus Haaren Büschel, damit das Fell nie zu einer glatten Hülle verschwimmt
                float weit = clamp(log2(length(fwidth(q)) * 1.3), 0.0, 3.0), lage = floor(weit);
                float h = mix(h31(floor(q / exp2(lage))), h31(floor(q / exp2(lage + 1.0))), smoothstep(0.3, 1.0, weit - lage));
                h = mix(h, 0.62, min(1.0, weit) * 0.8 * smoothstep(0.05, 0.02, vHaar));
                float grob = weich(vRuhe * 26.0 + 40.0);
                float kahl = step(weich(vRuhe * 11.0 + 9.0), uRaeude * 0.62);
                if (vSchale > 0.0 && (vSchale > h * (0.72 + 0.5 * grob) || kahl > 0.5)) discard;
                diffuseColor.rgb *= mix(0.5, 1.22, sqrt(vSchale)) * (0.84 + 0.32 * h) * (0.86 + 0.28 * grob);
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.19, 0.17) * (0.8 + 0.4 * grob), kahl * 0.85);
            }`)
        // Helles Fell am Umriss, so hebt sich das Tier auch im Schatten ab
        .replace('#include <opaque_fragment>', 'outgoingLight *= 1.3 + 1.5 * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);\n#include <opaque_fragment>');
}

export { smooth, uZeit, zufallsquelle };
