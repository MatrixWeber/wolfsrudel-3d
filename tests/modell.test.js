import { describe, expect, it } from 'vitest';
import { GEBURT, groesse, PAARUNG, Rudel, verlauf } from '../src/modell.js';

const lauf = (r, tage) => { for (let i = 0; i < tage; i++) r.schritt(); return r; };
const saaten = Array.from({ length: 60 }, (_, i) => i + 1);

describe('Startrudel', () => {
    it('besteht aus zwei Eltern, drei Jährlingen und fünf Welpen mit bekannten Eltern', () => {
        const r = Rudel.neu(1);
        expect(r.eltern.map(w => w.geschlecht).sort()).toEqual(['m', 'w']);
        const kinder = r.woelfe.filter(w => !w.eltern);
        expect(kinder.filter(w => r.alter(w) < 365)).toHaveLength(5);
        expect(kinder.filter(w => r.alter(w) >= 365)).toHaveLength(3);
        expect(kinder.every(w => w.mutter === r.eltern[0].id && w.vater === r.eltern[1].id)).toBe(true);
    });
});

describe('Jahreslauf', () => {
    it('bringt nur Welpen der beiden Elterntiere hervor, und nur zur Geburtszeit', () => {
        for (const s of saaten) {
            const r = Rudel.neu(s);
            for (let i = 0; i < 1500 && !r.ende; i++) {
                const vorher = r.alle.length, eltern = [...r.eltern, r.traechtig].map(w => w?.id);
                r.schritt();
                for (const w of r.alle.slice(vorher)) {
                    if (w.eltern) continue;
                    expect(r.tag).toBe(GEBURT);
                    expect(eltern).toEqual(expect.arrayContaining([w.mutter, w.vater]));
                }
            }
        }
    });

    it('hält die Rudelgröße im Januar ohne Eingriff in einem natürlichen Rahmen', () => {
        const zahlen = [];
        for (const s of saaten) {
            const r = Rudel.neu(s);
            for (let j = 0; j < 6 && !r.ende; j++) { r.bis(15); if (!r.ende) zahlen.push(r.woelfe.length); }
        }
        const mittel = zahlen.reduce((a, b) => a + b, 0) / zahlen.length;
        expect(mittel).toBeGreaterThan(5);
        expect(mittel).toBeLessThan(10);
        expect(Math.max(...zahlen)).toBeLessThan(16);
    });

    it('verliert im ersten Jahr einen Teil der Welpen, aber nicht alle', () => {
        let leben = 0;
        for (const s of saaten) leben += lauf(Rudel.neu(s), 330).alle.filter(w => w.geboren === GEBURT - 1 && w.verbleib?.art !== 'tot').length;
        const anteil = leben / (saaten.length * 5);
        expect(anteil).toBeGreaterThan(0.45);
        expect(anteil).toBeLessThan(0.8);
    });

    it('lässt Nachwuchs abwandern, Elterntiere nie', () => {
        const r = saaten.map(s => lauf(Rudel.neu(s), 900)).flatMap(x => x.alle).filter(w => w.verbleib?.art === 'abgewandert');
        expect(r.length).toBeGreaterThan(60);
        expect(r.some(w => w.eltern)).toBe(false);
    });
});

describe('Verlust der Eltern', () => {
    it('löst das Rudel auf, wenn beide sterben', () => {
        const r = Rudel.neu(1);
        for (const w of [...r.eltern]) r.stirbt(w, 'ereignis');
        expect(r.ende).toBe('beide');
    });

    it('endet mit neuem Partner von außerhalb oder spätestens zur Paarungszeit mit der Auflösung', () => {
        const ausgang = { neu: 0, partner: 0 };
        for (const s of saaten) {
            const r = Rudel.neu(s);
            r.stirbt(r.eltern[0], 'ereignis');
            while (r.suche && !r.ende) r.schritt();
            if (r.ende === 'partner') { ausgang.partner++; expect(r.tag).toBe(PAARUNG); }
            if (!r.ende) { ausgang.neu++; const neu = r.eltern.find(w => w.mutter === null && r.zeit === r.meldungen.at(-1).zeit && w.id === Math.max(...r.alle.map(x => x.id))); expect(neu.geschlecht).toBe('w'); }
        }
        expect(ausgang.neu).toBeGreaterThan(20);
        expect(ausgang.partner).toBeGreaterThan(0);
    });
});

describe('Ereignisse', () => {
    const tote = (art, danach) => saaten.reduce((n, s) => {
        const r = Rudel.neu(s);
        if (art) r.ausloesen(art);
        danach?.(r);
        return n + lauf(r, 300).alle.filter(w => w.verbleib?.art === 'tot').length;
    }, 0);

    it('Straße kostet Leben, die Grünbrücke rettet die meisten davon', () => {
        const ohne = tote(), strasse = tote('strasse'), bruecke = tote('strasse', r => r.baueBruecke());
        expect(strasse).toBeGreaterThan(ohne * 1.3);
        expect(bruecke).toBeLessThan((ohne + strasse) / 2);
    });

    it('Beutemangel senkt Nahrung und Jagdchance, endet aber wieder', () => {
        const r = Rudel.neu(2), satt = r.nahrung, chance = r.jagdchance();
        r.ausloesen('beute');
        lauf(r, 80);
        expect(r.nahrung).toBeLessThan(satt * 0.7);
        expect(r.jagdchance()).toBeLessThan(chance);
        lauf(r, 20);
        expect(r.ereignisse.beute).toBeUndefined();
    });

    it('Räude heilt aus und lässt sich danach erneut auslösen', () => {
        const r = Rudel.neu(4);
        r.ausloesen('raeude');
        lauf(r, 40);
        expect(Math.max(...r.woelfe.map(w => w.raeude))).toBeGreaterThan(0.5);
        for (let i = 0; i < 900 && r.ereignisse.raeude && !r.ende; i++) r.schritt();
        expect(r.ereignisse.raeude).toBeUndefined();
        expect(r.woelfe.every(w => w.raeude === 0)).toBe(true);
        expect(r.ausloesen('raeude')).toBe(true);
    });

    it('Herdenschutz verhindert Risse', () => {
        for (const s of saaten.slice(0, 15)) {
            const offen = Rudel.neu(s), sicher = Rudel.neu(s);
            offen.ausloesen('schafe');
            sicher.ausloesen('schafe');
            sicher.schuetzeHerde();
            lauf(offen, 120);
            lauf(sicher, 120);
            expect(offen.meldungen.some(m => [m.text].flat()[0].includes('gerissen'))).toBe(true);
            if (sicher.ereignisse.schafe) expect(sicher.ereignisse.schafe.gerissen).toBe(0);
        }
    });
});

it('Größe wächst stetig und bleibt danach gleich', () => {
    expect(groesse(0)).toBeCloseTo(0.2);
    expect(groesse(60)).toBeGreaterThan(groesse(30));
    expect(groesse(4000)).toBe(1);
    expect(verlauf([[0, 0], [10, 10]], -5)).toBe(0);
});
