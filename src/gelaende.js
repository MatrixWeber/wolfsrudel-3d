import { zufallsquelle } from './modell.js';

// Bodenform und Orte. Ein Meter ist eine Einheit, x nach rechts, z zur Kamera hin.
export const LICHTUNG = { x: 0, z: 2, r: 8 };
export const VORPLATZ = { x: -3.5, z: -1, r: 5 };
export const SOMMERPLATZ = { x: 14, z: -8, r: 6 };
export const WEIDE = { x: 46, z: -4, r: 11 };
export const JAGDWIESE = { x: -62, z: 4, r: 28 };
export const STRASSE_Z = -36;
export const BRUECKE_X = 4;
// Der Höhlenhügel ist an der Vorderseite senkrecht aufgeschnitten, damit man hineinsieht
export const BAU = { schnitt: -4.6, links: -17.5, rechts: -7.6, kammer: { x: -12.6, z: -5.65 }, gang: -5.5, ausgang: { x: -6.6, z: -5.2 } };
export const RUNDWEG = [[4, 5], [17, 1], [20, -13], [6, -20], [-6, -19], [-22, -15], [-26, 0], [-13, 4]].map(([x, z]) => ({ x, z }));
export const BACH = z => 27 + 4 * Math.sin(0.07 * z) + 1.5 * Math.sin(0.19 * z + 1);

export const sanft = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const flach = (o, x, z, rand) => sanft(o.r, o.r + rand, Math.hypot(x - o.x, z - o.z));

export function hoehe(x, z)
{
    let h = 1.1 * Math.sin(x * 0.055 + 1) * Math.cos(z * 0.06) + 0.45 * Math.sin(x * 0.13 - z * 0.09) + 0.6;
    h *= flach(LICHTUNG, x, z, 14) * flach(SOMMERPLATZ, x, z, 9) * flach(WEIDE, x, z, 10) * flach({ x: -10, z: -5, r: 10 }, x, z, 10);
    h *= 0.3 + 0.7 * flach(JAGDWIESE, x, z, 14);
    h *= sanft(5, 14, Math.abs(z - STRASSE_Z));
    const quer = Math.abs(x - BACH(z));
    h -= 0.75 * sanft(3.4, 0.7, quer) * sanft(4, 12, Math.abs(z - STRASSE_Z));
    // Weit draußen steigt das Land zu bewaldeten Rücken an
    h += 9 * sanft(75, 150, Math.hypot(x * 0.8, z - 5));
    return h + huegel(x, z);
}
export const huegel = (x, z) => z > BAU.schnitt ? 0 : (1.85 + 0.95 * Math.exp(-(((x + 12.9) / 2) ** 2)) + 0.1 * Math.sin(x * 2.1 + 1) + 0.07 * Math.sin(x * 4.7 + z)) * sanft(BAU.rechts, BAU.rechts - 1.9, x) * sanft(BAU.links - 1.5, BAU.links + 3.6, x) * sanft(-15, -9.5, z);
const inHoehle = (x, z) => z < BAU.schnitt && z > BAU.kammer.z - 1.3 && x < BAU.rechts + 0.3 && x > BAU.kammer.x - 2.6;
/** Höhe, auf der ein Tier steht: in der Höhle auf dem Höhlenboden, sonst auf dem Gelände. */
export const boden = (x, z) => inHoehle(x, z) ? 0.02 : hoehe(x, z);

export const BAEUME = (() => {
    const zufall = zufallsquelle(21), liste = [];
    const frei = (x, z, r) => {
        const inKreis = (o, mehr = 0) => Math.hypot(x - o.x, z - o.z) < o.r + mehr;
        if (inKreis(LICHTUNG, 1.5) || inKreis(VORPLATZ, 1.5) || inKreis(SOMMERPLATZ, 0.5) || inKreis(WEIDE, 2) || inKreis(JAGDWIESE, 1)) return false;
        if (x > BAU.links - 1.5 && x < BAU.rechts + 3 && z > -12.5 && z < 4) return false;
        if (Math.abs(z - STRASSE_Z) < 6.5 || Math.abs(x - BACH(z)) < 3.2) return false;
        // Blickfeld der Startkamera
        if (z > 3 && z < 52 && Math.abs(x) < 15 + (z - 3) * 0.75) return false;
        // Schneise für die tief stehende Sonne, damit ihr Licht die Lichtung erreicht
        if (x < -8 && x > -48 && Math.abs(z - 1 - 0.326 * x) < 6) return false;
        // Freie Sicht auf Straße und Grünbrücke
        if (z < -16 && z > -31 && Math.abs(x - BRUECKE_X - (z + 34) * 0.8) < 8) return false;
        return liste.every(b => Math.hypot(b.x - x, b.z - z) > r);
    };
    for (let i = 0; i < 9000 && liste.length < 1150; i++) {
        const weit = i < 2500 ? 46 : 150;
        const x = (zufall() * 2 - 1) * weit * 1.15, z = (zufall() * 2 - 1) * weit * 0.95 - 8;
        if (!frei(x, z, weit < 100 ? 2.5 : 3.6)) continue;
        const nass = Math.abs(x - BACH(z)) < 9 || Math.hypot(x - WEIDE.x, z - WEIDE.z) < 18;
        const w = zufall();
        liste.push({ x, z, art: w < (nass ? 0.65 : 0.1) ? 'birke' : w < 0.28 ? 'fichte' : 'kiefer', s: 0.75 + zufall() * 0.5, dreh: zufall() * 6.28 });
    }
    // Sichtachsen der festen Kameras auf Sommerplatz, Weide und Straße
    const imWeg = (b, [ax, az, bx, bz]) => { const t = Math.max(0, Math.min(1, ((b.x - ax) * (bx - ax) + (b.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); return Math.hypot(b.x - ax - t * (bx - ax), b.z - az - t * (bz - az)) < 3.5; };
    return liste.filter(b => ![[15.8, 4, 14, -8], [49, 16, 46, -4], [19, -14.5, 5, STRASSE_Z], [16.1, -9, 14, -23]].some(s => imWeg(b, s)));
})();
