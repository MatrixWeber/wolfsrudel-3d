import { describe, expect, test } from 'vitest';
import { Rudel, SPRUENGE, STARTTAG } from '../src/modell.js';
import { BAU, hoehe } from '../src/gelaende.js';
import { GESTEN, Rudelleben } from '../src/verhalten.js';
import { KAPITEL, starteKapitel } from '../src/leben.js';

const DT = 1 / 30;
const lauf = (l, s, je) => { for (let t = 0; t < s; t += DT) { l.bewege(DT); je?.(t); } };
const gesund = l => { for (const k of l.alleTiere) for (const w of [k.p.x, k.p.y, k.p.z, k.dir, k.v]) if (!Number.isFinite(w)) throw new Error(`${k.wolf?.name ?? k.art}: ${JSON.stringify(k.p)}`); };
/** Im Hügel darf niemand stehen, außer in der Höhle und ihrem Gang */
const imHuegel = p => p.z < BAU.schnitt - 0.3 && p.z > -9 && p.x < BAU.rechts - 1.7 && p.x > BAU.links + 4 && !(p.z > BAU.kammer.z - 1.3);

describe('Alltag', () => {
    test.each(Object.entries({ start: STARTTAG, ...SPRUENGE }))('%s: alle bleiben beisammen und nicht im Hügel', (_, tag) => {
        const r = Rudel.neu(3);
        if (tag !== STARTTAG) r.bis(tag);
        for (const zeit of ['tag', 'daemmerung', 'nacht']) {
            const l = new Rudelleben(r, zeit), taten = new Set();
            let drin = 0;
            lauf(l, 150, () => { for (const k of l.woelfe) { taten.add(k.status); if (imHuegel(k.p)) drin++; } });
            gesund(l);
            expect(drin / (150 / DT)).toBeLessThan(0.02);
            expect(taten.size).toBeGreaterThan(4);
            for (const k of l.woelfe) expect(Math.hypot(k.p.x, k.p.z), `${k.wolf.name} ${k.status}`).toBeLessThan(36);
        }
    });

    test('Neugeborene bleiben in der Höhle, mit vier Wochen kommen sie heraus', () => {
        const r = Rudel.neu(3);
        r.bis(130);
        const l = new Rudelleben(r);
        const klein = l.woelfe.filter(k => l.alter(k) < 30);
        lauf(l, 60, () => { for (const k of klein) expect(k.p.z).toBeLessThan(BAU.schnitt); });
        r.bis(152);
        l.abgleichen();
        lauf(l, 200);
        expect(klein.some(k => k.wolf.verbleib || k.p.z > BAU.schnitt)).toBe(true);
    });

    test('Wer stirbt oder abwandert, verschwindet nach einer Weile', () => {
        const r = Rudel.neu(3), l = new Rudelleben(r);
        lauf(l, 20);
        r.stirbt(r.woelfe[3], 'verkehr');
        r.geht(r.woelfe[2], 'abgewandert');
        l.abgleichen();
        expect(l.scheidende).toHaveLength(2);
        lauf(l, 60);
        expect(l.scheidende).toHaveLength(0);
        expect(l.woelfe).toHaveLength(8);
    });
});

describe('Regie', () => {
    test.each([true, false])('Jagd mit Erfolg = %s endet, und das Rudel ist wieder zu Hause', erfolg => {
        const l = new Rudelleben(Rudel.neu(3));
        lauf(l, 5);
        expect(l.starteJagd(erfolg)).toBe(true);
        let naechste = Infinity;
        lauf(l, 70, () => { if (l.beute.length > 1) naechste = Math.min(naechste, ...l.woelfe.filter(k => k.regie).map(k => Math.hypot(k.p.x - l.beute[3].p.x, k.p.z - l.beute[3].p.z))); });
        expect(l.regie).toBeNull();
        expect(l.blende).toBe(0);
        expect(naechste).toBeLessThan(erfolg ? 3 : 7);
        expect(l.woelfe.every(k => !k.regie && k.p.x > -30)).toBe(true);
    });

    test.each(Object.keys(GESTEN))('Geste %s gibt beide Wölfe wieder frei', art => {
        const l = new Rudelleben(Rudel.neu(3));
        lauf(l, 25);
        const [a, b] = l.starteGeste(art, l.woelfe[2]);
        let nah = Infinity;
        lauf(l, 45, () => { nah = Math.min(nah, Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z)); });
        expect(nah).toBeLessThan(2.6);
        expect(l.regie).toBeNull();
        expect(a.regie || b.regie).toBe(false);
    });

    test.each(KAPITEL.map((k, i) => [k.name, i]))('Kapitel %s läuft bis zum Ende', (_, i) => {
        const l = starteKapitel(i), texte = new Set();
        let dauer = 0;
        while (!l.fertig && dauer < 60) { l.bewege(DT); dauer += DT; texte.add(l.text); gesund(l); }
        expect(dauer).toBeGreaterThan(22);
        expect(dauer).toBeLessThan(42);
        expect(texte.size).toBeGreaterThanOrEqual(3);
        expect(l.runa.wolf.verbleib).toBeNull();
    });
});

test('Vor dem Schnitt ist der Boden flach, dahinter steht der Hügel', () => {
    expect(Math.abs(hoehe(-12, BAU.schnitt + 0.1))).toBeLessThan(0.1);
    expect(hoehe(-12, -7)).toBeGreaterThan(1.8);
});
