import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NAMEN, Rudel } from '../src/modell.js';
import { dauer, setzeSprache, SPRACHEN, t } from '../src/sprache.js';
import { NAMEN_RU, TEXTE } from '../src/texte.js';
import { Rudelleben } from '../src/verhalten.js';

const platzhalter = satz => (satz.match(/\{\w+\}/g) ?? []).sort();
const quelle = datei => readFileSync(datei, 'utf8');

afterEach(() => setzeSprache('en'));

describe('Übersetzungen', () => {
    it('jeder Satz steht in allen Sprachen mit denselben Platzhaltern', () => {
        for (const [satz, fassungen] of Object.entries(TEXTE)) {
            expect(fassungen, satz).toHaveLength(Object.keys(SPRACHEN).length - 1);
            for (const f of fassungen) {
                expect(f.trim(), satz).not.toBe('');
                expect(platzhalter(f), satz).toEqual(platzhalter(satz));
            }
        }
    });

    it('jeder deutsche Satz in Seite und Quelltext hat eine Übersetzung', () => {
        const seite = quelle('index.html').split('<body')[1];
        const saetze = [
            ...[...seite.matchAll(/<(p|h1|h2|summary)\b[^>]*>([^<]+)<\/\1>/g)].map(m => m[2]),
            ...[...seite.matchAll(/<button[^>]*>([^<]+)</g), ...seite.matchAll(/aria-label="([^"]+)"/g)].map(m => m[1]),
            ...['main', 'modell', 'verhalten', 'leben'].flatMap(d => [...quelle(`src/${d}.js`).matchAll(/'([^'\n]*)'/g)].map(m => m[1]))
                .filter(s => /^[\p{L}{][^#<>=]*\p{L}[,.:]? \p{L}/u.test(s) || /^[A-ZÄÖÜ][a-zäöüß]+$/.test(s) && !Object.values(NAMEN).flat().includes(s) && !/^(Escape|Arrow|Runa|Falk|Tour)$/.test(s)),
        ].filter(s => /\p{L}{2}/u.test(s));
        expect(saetze.length).toBeGreaterThan(180);
        expect(saetze.filter(s => !(s in TEXTE))).toEqual([]);
    });

    it('jede Tätigkeit aus der Simulation hat eine Übersetzung', () => {
        const gesehen = new Set();
        for (const tag of [20, 125, 150, 200, 320]) for (const zeit of ['tag', 'nacht']) {
            const rudel = Rudel.neu(tag);
            rudel.bis(tag);
            const l = new Rudelleben(rudel, zeit);
            l.abgleichen(true);
            const schaue = s => { for (let i = 0; i < s * 20; i++) { l.bewege(0.05); for (const k of l.woelfe) gesehen.add([k.status].flat()[0]); } };
            schaue(150);
            l.starteJagd();
            schaue(60);
        }
        gesehen.delete(undefined);
        gesehen.delete('');
        expect(gesehen.size).toBeGreaterThan(20);
        expect([...gesehen].filter(s => !(s in TEXTE))).toEqual([]);
    }, 60000);

    it('kennt jeden Namen auf Russisch, auch mit Nummer', () => {
        expect(Object.values(NAMEN).flat().filter(n => !(n in NAMEN_RU))).toEqual([]);
        setzeSprache('ru');
        expect(t(['{name} ist verhungert.', { name: 'Ylva 2', geschlecht: 'w' }])).toBe('Ильва 2 умерла от голода.');
        expect(t(['{name} ist verhungert.', { name: 'Arik', geschlecht: 'm' }])).toBe('Арик умер от голода.');
    });

    it('bildet die Mehrzahl von Zeitspannen', () => {
        const jahre = n => dauer(n, 'year');
        expect([jahre(1), jahre(2)]).toEqual(['1 year', '2 years']);
        setzeSprache('ru');
        expect([jahre(1), jahre(3), jahre(5)]).toEqual(['1 год', '3 года', '5 лет']);
    });
});

describe('Sprachwahl', () => {
    afterEach(() => vi.unstubAllGlobals());

    async function lade(search, gemerkt = null)
    {
        const speicher = { getItem: () => gemerkt, setItem: vi.fn() };
        const history = { replaceState: vi.fn() };
        vi.stubGlobal('location', { search });
        vi.stubGlobal('localStorage', speicher);
        vi.stubGlobal('history', history);
        vi.resetModules();
        return { ...await import('../src/sprache.js'), speicher, history };
    }

    it('?lang= geht vor der gemerkten Sprache und wird gemerkt, Unbekanntes zählt nicht', async () => {
        const { aktuelleSprache, speicher } = await lade('?lang=de', 'es');
        expect(aktuelleSprache()).toBe('de');
        expect(speicher.setItem).toHaveBeenCalledWith('wolfsrudel-sprache', 'de');
        expect((await lade('?lang=xx', 'es')).aktuelleSprache()).toBe('es');
        expect((await lade('')).aktuelleSprache()).toBe('en');
    });

    it('ein Wechsel in der App ersetzt ?lang= in der Adresse', async () => {
        const { setzeSprache: wechsle, history } = await lade('?lang=de');
        wechsle('ru');
        expect(history.replaceState).toHaveBeenCalledWith(null, '', '?lang=ru');
    });
});
