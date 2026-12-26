import { PAARUNG, GEBURT, HOEHLE_BIS, SOMMER_BIS, groesse, zufallsquelle } from './modell.js';
import { BAEUME, BACH, BAU, JAGDWIESE, LICHTUNG, RUNDWEG, SOMMERPLATZ, VORPLATZ, WEIDE, boden, sanft } from './gelaende.js';

const SCHRITT = 1.15, TRAB = 2.5;
const abstand = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const auf = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
const winkeldiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const punkt = (o, r, w) => ({ x: o.x + Math.sin(w) * r, z: o.z + Math.cos(w) * r });

export const GESTEN = {
    begruessen: { name: 'Begrüßen', text: (a, b) => `${a} begrüßt ${b}: geduckt, mit angelegten Ohren und wedelnder Rute. Junge Wölfe stupsen dabei die Schnauze der Älteren an, so wie sie als Welpen um Futter gebettelt haben.` },
    spiel: { name: 'Zum Spielen auffordern', text: (a, b) => `${a} geht vorn tief und streckt das Hinterteil hoch. Das heißt für ${b}: Was jetzt kommt, ist Spiel und nicht ernst gemeint.` },
    drohen: { name: 'Drohen', text: (a, b) => `${a} stellt das Nackenfell auf und zeigt die Zähne, ${b} weicht aus. Drohen ersetzt den Kampf: Meist reicht das Zeichen, und niemand wird verletzt.` },
    beschwichtigen: { name: 'Beschwichtigen', text: (a, b) => `${a} legt sich auf den Rücken und klemmt die Rute ein. Damit sagt der Wolf zu ${b}: Ich will keinen Streit.` },
    markieren: { name: 'Markieren', text: (a, b) => `${a} hinterlässt eine Duftmarke, ${b} liest sie mit der Nase. Vor allem die Eltern markieren. Fremde riechen daran, dass dieses Revier besetzt ist.` },
};

/** Bewegt alle Tiere. Zeichnet nichts, jedes Tier trägt nur Ort, Richtung, Tempo und Haltung. */
export class Rudelleben
{
    constructor(rudel, tageszeit = 'daemmerung')
    {
        Object.assign(this, { rudel, tageszeit, zeit: 0, scheidende: [], fremde: [], schafe: [], hunde: [], wild: [], beute: [], raben: [], regie: null, text: '', kamera: null, blende: 0, heult: false, szenen: [] });
        this.zufall = zufallsquelle(rudel.zeit + 3);
        this.koerper = new Map();
        for (let i = 0; i < 3; i++) this.wild.push(this.tier('reh', { x: 21 + i * 2, z: 9 - i * 2.4 }, { groesse: i === 2 ? 0.72 : 0.95, revier: { x: 21, z: 8 } }));
        for (let i = 0; i < 4; i++) this.wild.push(this.tier('wildschwein', { x: -27 - i * 1.6, z: 7 + i % 2 * 2 }, { groesse: i > 1 ? 0.55 : 1, revier: { x: -28, z: 7 } }));
        for (let i = 0; i < 4; i++) { const p = punkt({ x: 6, z: -3 }, 3 + i, i * 2.1); this.raben.push({ p: { ...p, y: boden(p.x, p.z) }, von: null, ziel: p, flug: 1, dir: i, rast: 3 + i * 4, picken: i }); }
        this.abgleichen(true);
    }

    rnd(a, b) { return a + (b - a) * this.zufall(); }
    waehle(liste) { return liste[Math.floor(this.zufall() * liste.length)]; }
    tier(art, p, mehr = {}) { return { art, p: { x: p.x, y: boden(p.x, p.z), z: p.z }, dir: this.rnd(0, 6.28), v: 0, dreh: 0, wege: [], tempo: SCHRITT, h: {}, rest: this.rnd(0, 8), da: 1, groesse: 1, welpe: 0, ...mehr }; }

    get woelfe() { return [...this.koerper.values()]; }
    get alleTiere() { return [...this.koerper.values(), ...this.scheidende, ...this.fremde, ...this.wild, ...this.beute, ...this.schafe, ...this.hunde]; }
    alter(k) { return this.rudel.alter(k.wolf); }
    get hoehlenzeit() { const { tag } = this.rudel; return tag >= GEBURT && tag < HOEHLE_BIS && this.woelfe.some(k => this.alter(k) < 100); }
    get zentrum()
    {
        if (this.hoehlenzeit) return VORPLATZ;
        return this.rudel.tag >= HOEHLE_BIS && this.rudel.tag < SOMMER_BIS && this.woelfe.some(k => this.alter(k) < 200) ? SOMMERPLATZ : LICHTUNG;
    }

    /** Passt die Körper an das Rudel an. Nach einem Zeitsprung stehen alle gleich an ihrem neuen Platz. */
    abgleichen(sprung = false)
    {
        const { rudel } = this;
        for (const w of rudel.woelfe) if (!this.koerper.has(w.id)) {
            const k = this.tier('wolf', this.zentrum, { wolf: w, id: w.id });
            this.koerper.set(w.id, k);
            this.stelle(k, !sprung && rudel.alter(w) > 100);
        }
        for (const [id, k] of this.koerper) {
            const alter = this.alter(k);
            k.groesse = groesse(alter) * (k.wolf.geschlecht === 'm' ? 1.03 : 0.96);
            k.welpe = 1 - sanft(25, 170, alter);
            if (!k.wolf.verbleib) continue;
            this.koerper.delete(id);
            k.regie = false;
            if (k.partner) { k.partner.partner = null; k.partner = null; }
            if (sprung) continue;
            this.scheidende.push(k);
            k.geht = 1;
            k.wege = k.wolf.verbleib.art === 'tot' ? [] : [{ x: k.p.x > 0 ? 24 : -24, z: -24 }];
            k.tempo = TRAB;
            k.h = k.wolf.verbleib.art === 'tot' ? { liegen: 1, schlafen: 1 } : {};
            k.status = k.wolf.verbleib.art === 'tot' ? 'ist gestorben' : 'wandert ab';
        }
        rudel.abgaenge.length = 0;
        if (sprung) { this.scheidende = []; for (const k of this.koerper.values()) this.stelle(k); }
        const e = rudel.ereignisse;
        const zahl = (liste, n, neu) => { while (liste.length < n) liste.push(neu(liste.length)); liste.length = Math.min(liste.length, n); };
        zahl(this.fremde, e.fremde ? 2 : 0, i => this.tier('wolf', { x: 13 + i * 3, z: -25 }, { fremd: true, ton: i ? '#8d8a88' : '#c9a98a', groesse: 1, revier: { x: 14, z: -23 } }));
        zahl(this.schafe, e.schafe ? Math.ceil(e.schafe.herde / 2) : 0, i => this.tier('schaf', punkt(WEIDE, 2 + i % 4 * 1.8, i * 2.4), { groesse: 0.95 + i % 3 * 0.06, revier: WEIDE }));
        zahl(this.hunde, e.schafe?.schutz ? 2 : 0, i => this.tier('hund', punkt(WEIDE, 8, i * 3), { groesse: 0.94, revier: WEIDE }));
        const rar = rudel.wild < 0.6;
        this.wild.forEach((t, i) => { t.fort = rar && i % 3 !== 0; });
    }

    /** Setzt einen Wolf ohne Weg an einen passenden Platz. */
    stelle(k, vomRand = false)
    {
        const alter = this.alter(k), kammer = this.hoehlenzeit && (alter < 21 || this.istStillend(k));
        const z = vomRand ? { x: 18, z: -20 } : kammer ? BAU.kammer : punkt(this.zentrum, Math.sqrt(this.zufall()) * this.zentrum.r * 0.8, this.rnd(0, 6.28));
        const mutter = kammer && !this.istStillend(k);
        const p = mutter ? { x: BAU.kammer.x - 0.3 + this.rnd(-0.75, 0.75), z: BAU.kammer.z + 0.62 + this.rnd(-0.08, 0.1) } : z;
        Object.assign(k.p, { x: p.x, z: p.z, y: boden(p.x, p.z) });
        Object.assign(k, { wege: [], v: 0, tut: null, rest: 0, partner: null, dann: null, vorn: null, h: {}, regie: false, dir: kammer ? mutter ? Math.PI + this.rnd(-0.4, 0.4) : Math.PI / 2 : this.rnd(0, 6.28) });
    }

    istStillend(k) { return k.wolf.eltern && k.wolf.geschlecht === 'w' && this.woelfe.some(x => x.wolf.mutter === k.wolf.id && this.alter(x) < 21); }

    bewege(dt)
    {
        this.zeit += dt;
        if (this.regie) {
            if (this.regie.next(dt).done) this.beendeRegie();
        }
        for (const k of this.koerper.values()) {
            if (!k.regie && !k.partner && (k.rest -= dt) <= 0 && !k.wege.length) this.neueTaetigkeit(k);
            this.gehe(k, dt);
        }
        this.ausweichen(dt);
        for (const k of [...this.scheidende]) {
            this.gehe(k, dt);
            if (k.wolf.verbleib.art !== 'tot' && k.wege.length) continue;
            if ((k.da -= dt / 5) <= 0) this.scheidende.splice(this.scheidende.indexOf(k), 1);
        }
        this.bewegeWild(dt);
        for (const r of this.raben) this.bewegeRabe(r, dt);
    }

    /** Folgt den Wegpunkten mit begrenzter Drehung. Ohne Weg bleibt das Tier stehen. */
    gehe(k, dt)
    {
        const ziel = k.wege[0];
        let v = 0, dreh = 0;
        if (ziel) {
            const weit = abstand(k.p, ziel), letzte = k.wege.length === 1;
            if (weit < Math.max(letzte ? 0.22 : 0.7, k.v * (letzte ? 0.09 : 0.2))) { k.wege.shift(); if (!k.wege.length && k.schaut !== undefined && k.schaut !== null) k.wende = k.schaut; }
            else {
                const fehler = winkeldiff(auf(k.p, ziel), k.dir);
                dreh = Math.max(-1, Math.min(1, fehler * 2.2)) * (k.v > 4 ? 2.4 : 3.2);
                // Enge Kurven gehen nur langsam, sonst kreist das Tier um sein Ziel
                v = k.tempo * (k.vorn?.wege.length > 1 ? Math.min(1.3, Math.max(0.1, (abstand(k.p, k.vorn.p) - 0.7) / 1.2)) : 1) * Math.max(k.v > 4 ? 0.55 : 0.12, 1 - Math.abs(fehler) * 0.75) * (letzte ? Math.min(1, 0.25 + weit / (0.6 + k.tempo * 0.35)) : 1);
                if (Math.abs(fehler) > 1.1 && weit < k.tempo) v = Math.min(v, 0.25);
            }
        } else if (k.wende !== undefined && k.wende !== null) {
            const fehler = winkeldiff(k.wende, k.dir);
            dreh = Math.max(-1.8, Math.min(1.8, fehler * 3));
            if (Math.abs(fehler) < 0.06) { k.wende = null; dreh = 0; }
        }
        k.v += Math.max(-9 * dt, Math.min(5.5 * dt, v - k.v));
        if (!ziel && k.v < 0.05) k.v = 0;
        k.dreh = dreh;
        k.dir += dreh * dt;
        k.p.x += Math.sin(k.dir) * k.v * dt;
        k.p.z += Math.cos(k.dir) * k.v * dt;
        if (k.v > 0.05) for (const b of nahe(k.p)) {
            const d = abstand(k.p, b), r = 0.55 * k.groesse + 0.2;
            if (d < r && d > 0.01) { k.p.x += (k.p.x - b.x) / d * (r - d); k.p.z += (k.p.z - b.z) / d * (r - d); }
        }
        k.p.y = boden(k.p.x, k.p.z);
    }

    ausweichen(dt)
    {
        const alle = this.woelfe;
        for (let i = 0; i < alle.length; i++) for (let j = i + 1; j < alle.length; j++) {
            const a = alle[i], b = alle[j], d = abstand(a.p, b.p), r = 0.5 * (a.groesse + b.groesse);
            if (d >= r || d < 0.001 || a.eng || b.eng) continue;
            if (this.alter(a) < 21 || this.alter(b) < 21) continue;
            const w = Math.min(0.9 * dt, (r - d) / 2) / d, x = (a.p.x - b.p.x) * w, z = (a.p.z - b.p.z) * w;
            if (!a.h.liegen) { a.p.x += x; a.p.z += z; }
            if (!b.h.liegen) { b.p.x -= x; b.p.z -= z; }
        }
    }

    /** Schickt ein Tier los. Um den Höhlenhügel herum und durch den Gang wird der Weg ergänzt. */
    schicke(k, ziel, tempo = SCHRITT, h = {})
    {
        const ist = p => p.z < BAU.schnitt && p.z > -8 && p.x < BAU.rechts + 0.2 && p.x > BAU.links;
        const wege = [], von = k.p, drin = ist(von), rein = ist(ziel);
        const gang = [{ x: BAU.kammer.x + 1.7, z: BAU.gang }, { x: BAU.ausgang.x, z: BAU.gang }, { x: BAU.ausgang.x + 1, z: BAU.gang + 1.4 }];
        if (drin && !rein) wege.push(...gang.filter(p => p.x > von.x));
        const start = wege.at(-1) ?? von;
        if (!drin || !rein) {
            const ende = rein ? gang[2] : ziel;
            // Quer durch den Hügel? Dann vorn herum.
            for (let i = 1; i < 12; i++) {
                const x = start.x + (ende.x - start.x) * i / 12, z = start.z + (ende.z - start.z) * i / 12;
                if (x > BAU.links - 1 && x < BAU.rechts + 1 && z < BAU.schnitt + 1.2 && z > -14) { wege.push(...(start.x < ende.x ? [{ x: -19, z: -2 }, { x: -6, z: -2 }] : [{ x: -6, z: -2 }, { x: -19, z: -2 }]).filter(p => abstand(p, ende) < abstand(start, ende) + 8)); break; }
            }
            if (rein) wege.push(...[...gang].reverse());
        }
        wege.push({ x: ziel.x, z: ziel.z });
        Object.assign(k, { wege, tempo: tempo * (0.45 + 0.55 * Math.sqrt(k.groesse)), h, wende: null, schaut: null });
    }

    // --- Alltag ---

    neueTaetigkeit(k)
    {
        // Nach dem Weg kommt der zweite Teil der Tätigkeit: hinlegen, trinken, schnüffeln
        if (k.dann) { const { h, rest, status, wende } = k.dann; Object.assign(k, { h, rest, status: status ?? k.status, wende: wende ?? null, dann: null }); return; }
        Object.assign(k, { eng: false, fuettert: false, vorn: null });
        const alter = this.alter(k), { tageszeit: t } = this, z = this.zentrum, welpe = alter < 365;
        if (alter < 21) return this.tutNesthocker(k);
        if (this.istStillend(k)) { this.legeHin(k, { x: BAU.kammer.x - 0.2, z: BAU.kammer.z }, 'wärmt und säugt die Welpen', 30, { liegen: 1, blick: 0.9, kopf: -0.2 }, Math.PI / 2); return; }
        if (this.wandern(k)) return;
        const schlaf = { tag: 5, daemmerung: 0.8, nacht: 1.3 }[t], wach = { tag: 0.6, daemmerung: 1.6, nacht: 1.2 }[t];
        const erwachsen = alter > 500, w = k.wolf;
        const wahl = [
            [schlaf * (welpe ? 1.2 : 1), () => this.legeHin(k, this.platz(z), 'schläft', this.rnd(25, 60), { liegen: 1, schlafen: 1 })],
            [1.4, () => this.legeHin(k, this.platz(z), 'ruht und beobachtet', this.rnd(12, 26), { liegen: 1, blick: this.rnd(-0.8, 0.8), hecheln: this.rudel.tag > 160 && this.rudel.tag < 250 && t === 'tag' ? 1 : 0 })],
            [0.8, () => { this.schicke(k, this.platz(z)); this.danach(k, 'sitzt und horcht', this.rnd(7, 14), { sitzen: 1, ohren: 1, blick: this.rnd(-0.8, 0.8) }); }],
            [wach * 1.1, () => { this.schicke(k, this.platz(z, 1.25), SCHRITT, { tief: 0.55 }); this.danach(k, 'schnüffelt', this.rnd(3, 7), { tief: 0.95 }); }],
            [wach * (welpe ? 3 : alter < 730 ? 1.3 : 0.45), () => this.spiele(k)],
            [w.eltern ? 0 : wach * 0.7, () => this.gruesse(k)],
            [erwachsen ? wach * (this.rudel.ereignisse.fremde ? 1.8 : 0.45) : 0, () => this.markiere(k)],
            [z === SOMMERPLATZ ? 0.5 : 0.12, () => { const zz = this.rnd(-11, -2); this.schicke(k, { x: BACH(zz) - 1.5, z: zz }, TRAB * 0.8); this.danach(k, 'trinkt am Bach', this.rnd(5, 9), { tief: 1.05 }, Math.PI / 2); }],
            [w.raeude > 0.05 ? 3 + 4 * w.raeude : 0.12, () => { k.status = w.raeude > 0.05 ? 'kratzt sich, die Haut juckt' : 'kratzt sich'; k.h = { sitzen: 1, kratzen: 1, blick: 0.6 }; k.rest = this.rnd(4, 7); }],
            [this.woelfe.some(x => this.alter(x) > 21 && this.alter(x) < 150) && alter > 365 ? wach * 0.9 : 0, () => this.fuettere(k)],
            [this.hoehlenzeit && alter < 60 ? schlaf : 0, () => this.legeHin(k, { x: BAU.kammer.x + this.rnd(-1.2, 1), z: BAU.kammer.z + this.rnd(-0.3, 0.5) }, 'schläft in der Höhle', this.rnd(18, 35), { liegen: 1, schlafen: 1 })],
        ];
        let wurf = this.zufall() * wahl.reduce((s, x) => s + x[0], 0);
        for (const [g, f] of wahl) if ((wurf -= g) < 0) return f();
        wahl[1][1]();
    }

    danach(k, status, rest, h, wende) { k.status = status; k.dann = { h, rest, status, wende }; k.rest = 0; }
    legeHin(k, p, status, dauer, h, wende) { this.schicke(k, p); this.danach(k, status, dauer, h, wende); }

    /** Freier Platz im Umkreis, möglichst nicht auf einem anderen Wolf. */
    platz(z, weite = 1)
    {
        let p;
        for (let i = 0; i < 12; i++) {
            p = punkt(z, Math.sqrt(this.zufall()) * z.r * 0.85 * weite, this.rnd(0, 6.28));
            if (p.z < BAU.schnitt + 0.9 && p.x < BAU.rechts + 1.2) continue;
            if (this.woelfe.every(k => abstand(k.wege.at(-1) ?? k.p, p) > 1.5) && nahe(p).every(b => abstand(b, p) > 1.2)) break;
        }
        return p;
    }

    tutNesthocker(k)
    {
        k.eng = true;
        k.status = this.alter(k) < 13 ? 'trinkt und schläft, Augen noch geschlossen' : 'krabbelt in der Höhle';
        const trinkt = this.zufall() < 0.6;
        k.h = { liegen: 1, zu: this.alter(k) < 13 ? 1 : 0, schlafen: trinkt ? 0 : 0.8, kopf: trinkt ? 0.35 : 0 };
        k.rest = this.rnd(6, 14);
        k.wende = trinkt ? Math.PI + this.rnd(-0.35, 0.35) : k.dir + this.rnd(-0.7, 0.7);
    }

    /** Im Winter und Herbst zieht das Rudel hintereinander eine Runde durchs Revier. */
    wandern(k)
    {
        if (this.zentrum !== LICHTUNG || this.tageszeit === 'tag' || this.regie) return false;
        if (this.zeit < (this.zugAb ?? 14) || !k.wolf.eltern || this.zufall() > 0.3) return false;
        this.zugAb = this.zeit + 130;
        const folge = this.woelfe.filter(x => !x.partner && !x.regie).sort((a, b) => b.wolf.eltern - a.wolf.eltern || this.alter(b) - this.alter(a));
        folge.forEach((x, i) => {
            this.schicke(x, RUNDWEG[0], 1.75);
            Object.assign(x, { wege: [...RUNDWEG, RUNDWEG[0], this.platz(LICHTUNG)], tempo: 1.75, vorn: folge[i - 1] ?? null, dann: null, rest: 0, status: i ? 'läuft in der Spur des Vordermanns' : 'führt die Reihe an' });
        });
        return true;
    }

    paare(a, b, regie)
    {
        a.partner = b;
        b.partner = a;
        a.dann = b.dann = null;
        a.spiel = regie;
    }
    loese(a) { const b = a.partner; for (const k of [a, b]) if (k) Object.assign(k, { partner: null, spiel: null, rest: 0, h: {}, wege: [] }); }

    freie(k, bedingung) { return this.woelfe.filter(x => x !== k && !x.partner && !x.regie && !x.h.schlafen && !x.vorn && this.alter(x) > 25 && !this.istStillend(x) && bedingung(x)).sort((a, b) => abstand(a.p, k.p) - abstand(b.p, k.p)); }

    spiele(k)
    {
        const [b] = this.freie(k, x => this.alter(x) < 900 && Math.abs(x.groesse - k.groesse) < 0.45 && abstand(x.p, k.p) < 14);
        if (!b) return this.legeHin(k, this.platz(this.zentrum), 'kaut auf einem Stock', this.rnd(8, 15), { liegen: 1, tief: 0.25, maul: 0.3 });
        this.zweier(k, b, this.spielszene(k, b, this.zentrum, 9));
    }
    gruesse(k)
    {
        const [b] = this.freie(k, x => x.wolf.eltern);
        if (!b) { k.rest = 2; return; }
        this.zweier(k, b, this.grussszene(k, b));
    }
    /** Kleine Szene zu zweit im Alltag, läuft neben allem anderen her. */
    zweier(a, b, szene) { this.paare(a, b, true); this.szenen.push({ a, b, szene }); }

    markiere(k)
    {
        const b = this.waehle(BAEUME.filter(x => abstand(x, k.p) < 22 && x.z > -20) ) ?? { x: 9, z: 4 };
        const w = auf(b, k.p);
        this.schicke(k, punkt(b, 0.85, w), SCHRITT * 1.3);
        const bein = k.wolf.geschlecht === 'm';
        this.danach(k, 'markiert das Revier', 4, bein ? { bein: 1, schwanz: 0.6 } : { hocke: 1, schwanz: 0.3 }, w + Math.PI / 2 * (bein ? 1 : 0));
    }

    fuettere(k)
    {
        const welpen = this.woelfe.filter(x => this.alter(x) > 21 && this.alter(x) < 150 && !x.partner && !x.regie);
        if (!welpen.length || this.woelfe.some(x => x.fuettert)) { k.rest = 1; return; }
        const p = this.platz(this.zentrum, 0.5);
        k.fuettert = true;
        this.schicke(k, p, TRAB);
        this.danach(k, 'würgt Fleisch für die Welpen hervor', 7, { tief: 0.8, maul: 0.5 });
        for (const w of welpen) { w.dann = null; this.schicke(w, punkt(p, 0.75, this.rnd(-1.4, 1.4) + k.dir), TRAB * 1.3, { wedeln: 1 }); this.danach(w, 'bettelt um Futter', 6, { wedeln: 1, kopf: 0.9, maul: 0.25, ohren: -0.5 }); }
    }

    // --- Szenen zu zweit: laufen als Generator, jeder Schritt bekommt dt ---

    *warte(s) { while (s > 0) s -= yield; }
    *bis(fertig, laengstens = 12) { while (!fertig() && laengstens > 0) laengstens -= yield; }
    *zueinander(a, b, ort, naehe = 0.72)
    {
        const m = ort ?? { x: (a.p.x + b.p.x) / 2, z: (a.p.z + b.p.z) / 2 }, w = auf(b.p, a.p), r = naehe * (a.groesse + b.groesse);
        this.schicke(b, punkt(m, r / 2, w + Math.PI), SCHRITT);
        this.schicke(a, punkt(m, r / 2, w), TRAB);
        yield* this.bis(() => !a.wege.length && !b.wege.length, 25);
        a.wende = auf(a.p, b.p);
        b.wende = auf(b.p, a.p);
        yield* this.warte(0.7);
    }

    *grussszene(a, b, ort)
    {
        a.status = `begrüßt ${b.wolf.name}`;
        b.status = `wird von ${a.wolf.name} begrüßt`;
        yield* this.zueinander(a, b, ort);
        a.h = { ducken: 0.75, ohren: -0.8, wedeln: 1, schwanz: -0.25, kopf: 1.3, maul: 0.2 };
        b.h = { schwanz: 0.55, ohren: 0.5, kopf: -0.35 };
        a.eng = b.eng = true;
        this.schicke(a, punkt(b.p, 0.95 * b.groesse + 0.25, auf(b.p, a.p)), 0.7, a.h);
        yield* this.warte(5);
        a.h = { ...a.h, blick: 0.5 };
        b.h = { ...b.h, blick: -0.5, wedeln: 0.4 };
        yield* this.warte(3.5);
        a.eng = b.eng = false;
    }

    *spielszene(a, b, ort, dauer)
    {
        a.status = `spielt mit ${b.wolf.name}`;
        b.status = `spielt mit ${a.wolf.name}`;
        yield* this.zueinander(a, b, abstand(a.p, b.p) > 5 ? ort : null);
        a.h = { bogen: 1, schwanz: 0.8, wedeln: 1, maul: 0.3, ohren: 0.6 };
        b.h = { ohren: 1, neigen: 0.8 };
        yield* this.warte(3.6);
        b.h = { bogen: 0.8, wedeln: 1, schwanz: 0.7, maul: 0.3 };
        yield* this.warte(1.6);
        // Fangen im Kreis, danach wechseln die Rollen
        let w = auf(ort, a.p);
        for (const [flieht, jagt] of [[a, b], [b, a]]) {
            const sinn = this.zufall() < 0.5 ? 1 : -1, r = Math.min(4.2, ort.r * 0.7);
            const runde = Array.from({ length: 6 }, (_, i) => punkt(ort, r * this.rnd(0.8, 1.1), w + sinn * (0.7 + i * 0.75)));
            for (const k of [flieht, jagt]) { this.schicke(k, runde[0], 5, { maul: 0.35, schwanz: 0.2, ohren: k === jagt ? 0.8 : -0.4 }); }
            flieht.wege = runde.slice();
            jagt.wege = [{ ...flieht.p }, ...runde.slice(0, -1)];
            yield* this.bis(() => !flieht.wege.length, dauer);
            w = auf(ort, flieht.p);
            yield* this.warte(0.4);
        }
        a.h = b.h = { hecheln: 1, schwanz: 0.3 };
        yield* this.warte(2);
    }

    *drohszene(a, b, ort)
    {
        a.status = `droht ${b.wolf.name}`;
        b.status = `weicht ${a.wolf.name} aus`;
        yield* this.zueinander(a, b, ort, 1.05);
        a.h = { nacken: 1, maul: 0.42, ohren: 1, schwanz: 0.95, steif: 1, ducken: 0.12, kopf: -0.35 };
        b.h = { ohren: -0.6 };
        yield* this.warte(3.5);
        b.h = { ducken: 0.75, ohren: -1, schwanz: -0.9, kopf: -0.2 };
        yield* this.warte(3.5);
        this.schicke(b, punkt(b.p, 4, auf(a.p, b.p) + 0.5), SCHRITT, b.h);
        yield* this.warte(3);
        a.h = { ohren: 0.6, schwanz: 0.5 };
        yield* this.warte(2);
    }

    *beschwichtigungsszene(a, b, ort)
    {
        a.status = `beschwichtigt ${b.wolf.name}`;
        b.status = `steht bei ${a.wolf.name}`;
        yield* this.zueinander(a, b, ort);
        b.h = { schwanz: 0.7, ohren: 0.8 };
        a.h = { ducken: 1, ohren: -1, schwanz: -0.8 };
        yield* this.warte(2);
        a.eng = b.eng = true;
        a.h = { liegen: 1, ohren: -1, schwanz: -1 };
        yield* this.warte(1.4);
        a.h = { liegen: 1, rolle: 1, ohren: -1, schwanz: -1 };
        yield* this.warte(1.4);
        this.schicke(b, punkt(a.p, 1.05 * b.groesse, auf(a.p, b.p)), 0.7, { tief: 0.65, schwanz: 0.6 });
        b.schaut = auf(b.p, a.p);
        yield* this.warte(5);
        a.h = { ohren: -0.4 };
        b.h = { schwanz: 0.3 };
        yield* this.warte(2);
        a.eng = b.eng = false;
    }

    *markierszene(a, b)
    {
        a.status = 'markiert das Revier';
        b.status = 'riecht an der Marke';
        const baum = { x: MARKSTEIN.x, z: MARKSTEIN.z }, maennlich = a.wolf.geschlecht === 'm';
        const platz = punkt(baum, 0.72, 0.5);
        this.schicke(a, platz, TRAB);
        this.schicke(b, punkt(baum, 2.8, 1.3), TRAB * 0.9);
        yield* this.bis(() => !a.wege.length && !b.wege.length, 25);
        a.wende = 0.5 + (maennlich ? Math.PI / 2 + Math.PI : 0);
        b.wende = auf(b.p, a.p);
        yield* this.warte(1.6);
        a.h = maennlich ? { bein: 1, schwanz: 0.7, ohren: 0.5 } : { hocke: 1, schwanz: 0.4, ohren: 0.5 };
        yield* this.warte(4);
        a.h = {};
        yield* this.warte(0.6);
        this.schicke(a, punkt(baum, 3.4, -0.9), SCHRITT);
        yield* this.warte(1.6);
        this.schicke(b, punkt(baum, 0.95, 0.9), SCHRITT, { tief: 0.2 });
        yield* this.bis(() => !b.wege.length, 8);
        b.wende = auf(b.p, baum);
        b.h = { tief: 0.75, ohren: 0.5 };
        yield* this.warte(4);
    }

    // --- Regie: hält die Zeit an und führt die Kamera ---

    starteRegie(art, szene, beteiligte = [])
    {
        this.beendeRegie();
        for (const k of beteiligte) {
            const s = this.szenen.find(x => x.a === k || x.b === k);
            if (s) { this.loese(s.a); this.szenen.splice(this.szenen.indexOf(s), 1); }
            Object.assign(k, { regie: true, dann: null, h: {}, wege: [], vorn: null, eng: false });
        }
        this.regieArt = art;
        this.regie = szene;
    }
    beendeRegie()
    {
        if (!this.regie) return;
        this.regie = null;
        this.regieArt = null;
        Object.assign(this, { text: '', kamera: null, blende: 0, heult: false });
        const fern = this.beute.length > 0;
        this.beute = [];
        for (const k of this.koerper.values()) if (k.regie) { if (fern) this.stelle(k); else Object.assign(k, { regie: false, h: {}, wege: [], rest: 0, eng: false }); }
    }

    /** Wer kann eine Geste zeigen? Die Auswahl hat Vorrang. */
    gestenpaar(art, wunsch)
    {
        const bereit = this.woelfe.filter(k => this.alter(k) > 60 && !this.istStillend(k));
        const a = bereit.includes(wunsch) ? wunsch : art === 'markieren' ? bereit.find(k => k.wolf.eltern && k.wolf.geschlecht === 'm') ?? bereit[0] : bereit.find(k => !k.wolf.eltern) ?? bereit[0];
        const passt = { begruessen: k => k.wolf.eltern, beschwichtigen: k => k.wolf.eltern, spiel: k => Math.abs(k.groesse - a.groesse) < 0.3, markieren: () => true, drohen: k => !k.wolf.eltern || a.wolf.eltern }[art];
        const b = bereit.find(k => k !== a && passt(k)) ?? bereit.find(k => k !== a);
        return a && b ? [a, b] : null;
    }
    starteGeste(art, wunsch)
    {
        const paar = this.gestenpaar(art, wunsch);
        if (!paar) return null;
        this.starteRegie('geste', this.geste(art, ...paar), paar);
        return paar;
    }
    *geste(art, a, b)
    {
        const ort = { x: 1.5, z: 5, r: 6 };
        const platz = art === 'markieren' ? MARKSTEIN : ort;
        // Weite Anreisen kosten nur Geduld
        for (const [k, w] of [[a, -1.4], [b, 1.6]]) if (abstand(k.p, platz) > 8) { const p = punkt(platz, 5, w); Object.assign(k.p, { ...p, y: boden(p.x, p.z) }); k.dir = auf(p, platz); k.v = 1; }
        this.text = GESTEN[art].text(a.wolf.name, b.wolf.name);
        this.kamera = { paar: [a, b], abstand: 5 };
        yield* { begruessen: this.grussszene(a, b, ort), spiel: this.spielszene(a, b, ort, 7), drohen: this.drohszene(a, b, ort), beschwichtigen: this.beschwichtigungsszene(a, b, ort), markieren: this.markierszene(a, b) }[art];
    }

    starteHeulen()
    {
        const alle = this.woelfe.filter(k => this.alter(k) > 45 && !this.istStillend(k));
        if (!alle.length) return false;
        this.starteRegie('heulen', this.heulen(alle), alle);
        return true;
    }
    *heulen(alle)
    {
        const z = this.zentrum;
        this.text = 'Das Rudel heult. So finden sich die Wölfe wieder, stärken ihren Zusammenhalt und zeigen Nachbarn: Dieses Revier ist besetzt. Mit dem Vollmond hat das nichts zu tun.';
        alle.forEach((k, i) => { if (abstand(k.p, z) > z.r) this.schicke(k, punkt(z, z.r * 0.5, i), TRAB); });
        this.kamera = { mitte: alle, abstand: 11 };
        yield* this.warte(1.5);
        this.heult = true;
        for (const [i, k] of alle.entries()) k.einsatz = i * 0.7;
        let t = 0;
        while (t < 17) {
            t += yield;
            for (const [i, k] of alle.entries()) if (!k.wege.length) k.h = { sitzen: i % 3 === 2 ? 1 : 0, heulen: t > k.einsatz && t < 15 && (t - k.einsatz) % 5.2 < 4.2 ? 1 : 0, schwanz: 0.1 };
        }
        this.heult = false;
        yield* this.warte(1);
    }

    starteJagd(erfolg = this.zufall() < this.rudel.jagdchance())
    {
        const jaeger = this.woelfe.filter(k => this.alter(k) > 300 && !this.istStillend(k)).slice(0, 6);
        if (jaeger.length < 1) return false;
        this.jagdErfolg = null;
        this.starteRegie('jagd', this.jagd(jaeger, erfolg), jaeger);
        return true;
    }
    *jagd(jaeger, erfolg)
    {
        const o = JAGDWIESE, prozent = Math.round(this.rudel.jagdchance() * 100);
        for (let t = 0; t < 1; t += yield) this.blende = t;
        this.blende = 1;
        const setze = (k, p, dir) => { Object.assign(k.p, { ...p, y: boden(p.x, p.z) }); Object.assign(k, { dir, v: 0, wege: [] }); };
        this.beute = Array.from({ length: 5 }, (_, i) => this.tier(i ? 'reh' : 'hirsch', { x: o.x - 6 + (i % 3) * 3.2, z: o.z - 8 + i * 2 }, { groesse: i ? 1.42 : 1.6, ton: i ? '#9c8474' : undefined, h: { tief: 1 } }));
        const opfer = this.beute[3];
        jaeger.forEach((k, i) => setze(k, { x: o.x + 27 + i * 1.7, z: o.z + 6 + Math.sin(i) * 0.3 }, -Math.PI / 2));
        this.text = `Wittern: Der Wind steht günstig. Die Wölfe riechen die Hirsche, lange bevor sie sie sehen. Die Aussicht auf Erfolg liegt hier bei etwa ${prozent} von 100.`;
        this.kamera = { fest: { x: o.x + 25, y: 2.1, z: o.z + 14 }, mitte: jaeger, abstand: 8 };
        jaeger.forEach((k, i) => { this.schicke(k, { x: o.x + 21 + i * 1.6, z: o.z + 6 }, SCHRITT, { kopf: 0.7, ohren: 1 }); k.status = 'wittert Beute'; });
        for (let t = 0; t < 1; t += yield) this.blende = 1 - t;
        this.blende = 0;
        yield* this.warte(8);

        this.text = 'Anschleichen: Geduckt und langsam verteilen sie sich. Je näher sie unbemerkt kommen, desto kürzer wird die Hetze.';
        jaeger.forEach((k, i) => { this.schicke(k, { x: o.x + 9 + Math.abs(i - 1) * 1.3, z: o.z - 5 + i * 3.4 }, 1.5, { ducken: 0.85, ohren: 1, schwanz: -0.1 }); k.status = 'schleicht sich an'; });
        this.kamera = { mitte: [...jaeger, opfer], abstand: 17, seite: 0.5 };
        yield* this.warte(7.5);
        for (const [i, b] of this.beute.entries()) { b.h = { kopf: 0.6, ohren: 1 }; b.wende = Math.PI / 2 + i * 0.1; }
        yield* this.warte(1.6);

        this.text = 'Hetzen: Die Hirsche fliehen. Die Wölfe achten darauf, welches Tier zurückfällt, etwa ein junges, altes oder krankes.';
        // Alle laufen eine große Schleife über die Wiese
        const schleife = (r, ab) => Array.from({ length: 16 }, (_, i) => ({ x: o.x + Math.cos(ab + 2.6 + i * 0.42) * r, z: o.z - Math.sin(ab + 2.6 + i * 0.42) * r * 0.75 }));
        this.beute.forEach((b, i) => { this.schicke(b, o, 9.4, {}); b.wege = schleife(17 + (i % 3) * 1.7, 0); b.tempo = b === opfer ? 8.5 : 9.6; });
        yield* this.warte(0.9);
        jaeger.forEach((k, i) => { this.schicke(k, o, 9, { ohren: 0.7, maul: 0.25 }); k.status = 'hetzt die Beute'; });
        this.kamera = { mitte: [opfer, ...jaeger.slice(0, 3)], abstand: 13, seite: 1, schnell: true };
        const ende = erfolg ? 9 : 10.5;
        for (let t = 0; t < ende; t += yield) {
            const n = erfolg ? sanft(4, ende, t) : 0;
            opfer.tempo = 8.7 - n * 2.7;
            if (!erfolg && t > 5) opfer.tempo = 9.8;
            jaeger.forEach((k, i) => {
                // Versetzt hinter der Beute, bei Erfolg rücken sie auf
                const hinten = (erfolg ? 3.8 - n * 1.9 : 3.8 + t * 0.35) + i * 1.1;
                k.wege = [punkt(opfer.p, hinten * 0.5, opfer.dir + Math.PI + (i % 2 ? 0.5 : -0.5))];
                const weit = abstand(k.p, opfer.p);
                k.tempo = Math.max(2, Math.min(10.5, opfer.v + (weit - hinten) * 1.2)) * (!erfolg && t > 7 ? 0.75 : 1);
            });
        }
        this.jagdErfolg = erfolg;
        if (!erfolg) {
            jaeger.forEach(k => { k.wege = [punkt(k.p, 5, k.dir)]; k.tempo = 2; k.h = { hecheln: 1, tief: 0.1 }; k.status = 'bricht die Jagd ab'; });
            this.kamera = { mitte: jaeger, abstand: 9 };
            this.text = 'Abbruch: Die Hirsche waren schneller. Das ist der Normalfall. Die meisten Jagden enden ohne Beute, und die Wölfe sparen lieber ihre Kraft.';
            yield* this.warte(2.5);
            jaeger.forEach((k, i) => { k.h = i % 2 ? { hecheln: 1, sitzen: 1 } : { hecheln: 1 }; });
            yield* this.warte(7);
        } else {
            for (let t = 0; t < 0.8; t += yield) this.blende = t / 0.8;
            this.blende = 1;
            this.beute = [opfer];
            setze(opfer, { x: opfer.p.x, z: opfer.p.z }, Math.PI / 2);
            opfer.h = { liegen: 1, schlafen: 0.6, zu: 1 };
            jaeger.forEach((k, i) => { const w = -2.2 + i * 1.05 + (i > 1 ? 0.9 : 0); setze(k, punkt(opfer.p, 1.55, w), w + Math.PI); k.h = { tief: 0.72, ohren: -0.1 }; k.eng = true; k.status = 'frisst'; });
            this.raben.forEach((r, i) => { const p = punkt(opfer.p, 3 + i * 0.4, 0.4 + i * 0.5); Object.assign(r, { p: { ...p, y: boden(p.x, p.z) }, flug: 1, ziel: p, rast: 30 }); });
            this.kamera = { mitte: [opfer], abstand: 7.5 };
            this.text = 'Erfolg: Ein Hirsch macht das Rudel für mehrere Tage satt. Ein Wolf braucht im Schnitt drei bis vier Kilo Fleisch am Tag. Auch Raben, Füchse und Käfer leben von den Resten.';
            yield* this.warte(0.4);
            for (let t = 0; t < 1; t += yield) this.blende = 1 - t;
            this.blende = 0;
            yield* this.warte(10);
        }
        for (let t = 0; t < 0.9; t += yield) this.blende = t / 0.9;
        this.raben.forEach((r, i) => { const p = punkt({ x: 6, z: -3 }, 3 + i, i * 2.1); Object.assign(r, { p: { ...p, y: boden(p.x, p.z) }, flug: 1, ziel: p, rast: 5 + i * 3 }); });
    }

    // --- Andere Tiere ---

    bewegeWild(dt)
    {
        // Zweierszenen des Alltags
        for (const s of [...this.szenen]) {
            if (!this.koerper.has(s.a.id) || !this.koerper.has(s.b.id) || !s.a.partner || s.szene.next(dt).done) {
                if (s.a.partner === s.b) this.loese(s.a);
                this.szenen.splice(this.szenen.indexOf(s), 1);
            }
        }
        for (const t of this.wild) {
            const wolf = this.woelfe.find(k => abstand(k.p, t.p) < 9 && this.alter(k) > 150);
            if (wolf && !t.flieht) { t.flieht = true; this.schicke(t, punkt(t.p, 16, auf(wolf.p, t.p)), t.art === 'reh' ? 8 : 6, { schwanz: 0.8 }); t.rest = 14; }
            t.da = Math.max(0, Math.min(1, t.da + (t.fort ? -dt : dt) * 0.4));
            this.aese(t, dt);
        }
        for (const t of this.schafe) this.aese(t, dt);
        for (const t of this.beute) this.gehe(t, dt);
        for (const t of [...this.hunde, ...this.fremde]) {
            this.gehe(t, dt);
            if ((t.rest -= dt) > 0 || t.wege.length) continue;
            const r = t.fremd ? 5 : 8.5;
            if (this.zufall() < 0.6) this.schicke(t, punkt(t.revier, r * this.rnd(0.6, 1), this.rnd(0, 6.28)), t.fremd ? TRAB : SCHRITT, { ohren: 1, schwanz: 0.4 });
            else t.h = t.fremd ? { ohren: 1, schwanz: 0.7, nacken: 0.5, heulen: this.zufall() < 0.4 ? 1 : 0 } : { sitzen: this.zufall() < 0.5 ? 1 : 0, ohren: 0.4, blick: this.rnd(-0.8, 0.8) };
            t.rest = this.rnd(4, 9);
        }
    }
    aese(t, dt)
    {
        this.gehe(t, dt);
        if (t.wege.length || (t.rest -= dt) > 0) return;
        t.flieht = false;
        if (this.zufall() < 0.45) this.schicke(t, punkt(t.revier, this.rnd(1, t.art === 'schaf' ? 8 : 5), this.rnd(0, 6.28)), abstand(t.p, t.revier) > 10 ? 2 : 0.7, { tief: 0.5 });
        else t.h = this.zufall() < 0.7 ? { tief: t.art === 'wildschwein' ? 0.45 : 1 } : { ohren: 1, kopf: 0.4, blick: this.rnd(-0.9, 0.9) };
        t.rest = this.rnd(3, 10);
    }

    bewegeRabe(r, dt)
    {
        if (r.flug < 1) {
            r.flug = Math.min(1, r.flug + dt / r.dauer);
            const f = r.flug, s = f * f * (3 - 2 * f), h = Math.sin(f * Math.PI) * r.bogen;
            r.p.x = r.von.x + (r.ziel.x - r.von.x) * s + Math.sin(f * Math.PI) * r.quer;
            r.p.z = r.von.z + (r.ziel.z - r.von.z) * s;
            r.p.y = r.von.y + (boden(r.ziel.x, r.ziel.z) - r.von.y) * s + h;
            r.dir = Math.atan2(r.ziel.x - r.von.x + Math.cos(f * Math.PI) * r.quer * 3, r.ziel.z - r.von.z);
            return;
        }
        const stoerer = this.woelfe.some(k => k.v > 0.6 && abstand(k.p, r.p) < 1.8);
        if ((r.rast -= dt) > 0 && !stoerer) return;
        r.von = { ...r.p };
        r.ziel = punkt(this.zentrum, this.rnd(3, 9), this.rnd(-1.8, 1.8));
        const weit = abstand(r.von, r.ziel);
        Object.assign(r, { flug: 0, dauer: 1.2 + weit / 6, bogen: 1 + weit * 0.28, quer: this.rnd(-3, 3), rast: this.rnd(8, 24) });
    }
}

export const MARKSTEIN = { x: 6.2, z: 4.4 };

// Baumsuche über ein grobes Gitter, damit nicht jeder Schritt alle Bäume prüft
const gitter = new Map(), zelle = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`;
for (const b of [...BAEUME, MARKSTEIN]) { const s = zelle(b.x, b.z); gitter.set(s, [...gitter.get(s) ?? [], b]); }
function nahe(p)
{
    const aus = [];
    for (const dx of [-4, 0, 4]) for (const dz of [-4, 0, 4]) aus.push(...gitter.get(zelle(p.x + dx, p.z + dz)) ?? []);
    return aus;
}
export { PAARUNG, SCHRITT, TRAB, abstand, auf, punkt };
