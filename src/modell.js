// Ein Schritt ist ein Tag. Tag 1 = 1. Januar, `zeit` zählt Tage seit Neujahr im Jahr 1.
export const PAARUNG = 55, GEBURT = 122, HOEHLE_BIS = 178, SOMMER_BIS = 270;
export const SPRUENGE = { winter: 15, paarung: 50, geburt: 124, sommer: 195, herbst: 285 };
export const STARTTAG = 150;
export const EREIGNISSE = {
    beute: { name: 'Beute wird knapp', tage: 90 },
    fremde: { name: 'Fremde Wölfe', tage: 15 },
    raeude: { name: 'Räude', tage: Infinity },
    strasse: { name: 'Straße', tage: Infinity },
    schafe: { name: 'Schafherde', tage: Infinity },
};
const RAEUDE_TAGE = 140;
const HERDE = 24;
export const NAMEN = {
    w: ['Ylva', 'Tara', 'Lumi', 'Jola', 'Smilla', 'Frida', 'Nele', 'Alma', 'Kaja', 'Svea', 'Mira', 'Juna', 'Enya', 'Romy', 'Thea', 'Lotta', 'Isa', 'Wilma', 'Edda', 'Hedda', 'Malin', 'Greta', 'Liv', 'Pina'],
    m: ['Arik', 'Bosse', 'Finn', 'Milo', 'Ole', 'Lasse', 'Jaro', 'Tjark', 'Kuno', 'Levi', 'Mats', 'Nilo', 'Piet', 'Rasmus', 'Sven', 'Till', 'Veit', 'Yorick', 'Emil', 'Janko', 'Hauke', 'Ivo', 'Bela', 'Carlo'],
};

export function zufallsquelle(saat)
{
    let a = saat;
    return () => {
        a = a + 0x6D2B79F5 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

export function verlauf(punkte, t)
{
    if (t >= punkte.at(-1)[0]) return punkte.at(-1)[1];
    const i = Math.max(1, punkte.findIndex(p => p[0] >= t));
    const [a, b] = [punkte[i - 1], punkte[i]];
    return a[1] + (b[1] - a[1]) * Math.max(0, t - a[0]) / (b[0] - a[0]);
}

export const klasse = alter => alter < 365 ? 'welpe' : alter < 730 ? 'jaehrling' : 'erwachsen';
/** Schulterhöhe im Verhältnis zu einem ausgewachsenen Wolf */
export const groesse = alter => verlauf([[0, 0.2], [21, 0.31], [56, 0.47], [120, 0.68], [180, 0.82], [270, 0.93], [400, 1]], alter);
export const schnee = tag => verlauf([[1, 1], [52, 1], [74, 0], [334, 0], [354, 1], [366, 1]], tag);
export const jahrVon = zeit => Math.floor(zeit / 365) + 1;

let naechsteId = 1;

export class Rudel
{
    constructor(saat = 7, tag = STARTTAG)
    {
        this.zufall = zufallsquelle(saat);
        this.zeit = tag - 1;
        this.woelfe = [];
        // Auch Tote und Abgewanderte, für den Stammbaum
        this.alle = [];
        this.meldungen = [];
        this.abgaenge = [];
        this.ereignisse = {};
        this.wild = 1;
        this.nahrung = 0.8;
        // Der Vater der erwarteten Welpen, solange die Mutter trächtig ist
        this.traechtig = null;
        this.suche = null;
        this.ende = null;
        this.vergeben = { w: 0, m: 0 };
    }

    /** Das Startrudel: Eltern, drei Jährlinge und fünf Welpen aus diesem Mai. */
    static neu(saat)
    {
        const r = new Rudel(saat);
        const mutter = r.neuerWolf({ geschlecht: 'w', geboren: GEBURT - 1 - 4 * 365, eltern: true });
        const vater = r.neuerWolf({ geschlecht: 'm', geboren: GEBURT - 1 - 5 * 365, eltern: true });
        for (const [alter, geschlechter] of [[1, ['w', 'm', 'w']], [0, ['m', 'w', 'm', 'w', 'm']]])
            for (const geschlecht of geschlechter) r.neuerWolf({ geschlecht, geboren: GEBURT - 1 - alter * 365, mutter, vater });
        return r;
    }

    get tag() { return (this.zeit % 365 + 365) % 365 + 1; }
    get jahr() { return jahrVon(this.zeit); }
    get eltern() { return this.woelfe.filter(w => w.eltern); }
    alter(w) { return this.zeit - w.geboren; }

    neuerWolf({ geschlecht, geboren, mutter = null, vater = null, eltern = false, name })
    {
        const liste = NAMEN[geschlecht], n = name ? 0 : this.vergeben[geschlecht]++;
        const runde = Math.floor(n / liste.length);
        const w = {
            id: naechsteId++, name: name ?? liste[n % liste.length] + (runde ? ` ${runde + 1}` : ''), geschlecht, geboren, eltern,
            mutter: mutter?.id ?? null, vater: vater?.id ?? null, fell: this.zufall(), raeude: 0, raeudeTage: null, verbleib: null,
        };
        this.woelfe.push(w);
        this.alle.push(w);
        return w;
    }

    /** `text` ist ein deutscher Satz oder ein Paar aus Satz und Werten, übersetzt wird erst beim Anzeigen. */
    melde(text, art = '') { this.meldungen.push({ zeit: this.zeit, text, art }); }

    geht(w, art, ursache)
    {
        this.woelfe.splice(this.woelfe.indexOf(w), 1);
        w.verbleib = { art, ursache, zeit: this.zeit };
        this.abgaenge.push(w);
    }

    stirbt(w, ursache)
    {
        if (!this.woelfe.includes(w)) return;
        const satz = {
            schwaeche: '{name} war zu schwach und ist gestorben.', krankheit: '{name} ist an einer Krankheit gestorben.',
            hunger: '{name} ist verhungert.', verkehr: '{name} wurde von einem Auto erfasst und ist gestorben.',
            abschuss: '{name} wurde illegal geschossen.', alter: '{name} ist alt geworden und gestorben.',
            kampf: '{name} ist bei einem Kampf mit fremden Wölfen gestorben.', raeude: '{name} ist geschwächt durch die Räude gestorben.',
            ereignis: '{name} ist gestorben.',
        }[ursache];
        this.melde([satz, w], 'verlust');
        this.geht(w, 'tot', ursache);
        if (!w.eltern) return;
        if (w.geschlecht === 'w') this.traechtig = null;
        const [rest] = this.eltern;
        if (!rest) return this.loeseAuf('beide');
        this.suche = { seit: this.zeit };
        this.melde(['{name} ist jetzt allein und sucht bis zur Paarungszeit einen neuen Partner von außerhalb.', rest], 'wichtig');
    }

    loeseAuf(grund)
    {
        if (this.ende) return;
        this.ende = grund;
        this.melde('Das Rudel löst sich auf. Die übrigen Wölfe gehen eigene Wege.', 'verlust');
    }

    ausloesen(art)
    {
        if (this.ende || this.ereignisse[art]) return false;
        this.ereignisse[art] = { rest: EREIGNISSE[art].tage };
        if (art === 'beute') this.melde('Rehe, Hirsche und Wildschweine werden selten. Die Wölfe müssen weiter laufen.', 'wichtig');
        if (art === 'fremde') this.melde('Fremde Wölfe sind im Revier. Das Rudel heult und markiert häufiger.', 'wichtig');
        if (art === 'strasse') this.melde('Eine neue Straße zerschneidet das Revier.', 'wichtig');
        if (art === 'schafe') { Object.assign(this.ereignisse.schafe, { herde: HERDE, gerissen: 0 }); this.melde('Eine Schafherde weidet am Bach. Sie ist noch nicht geschützt.', 'wichtig'); }
        if (art === 'raeude') {
            const gesund = [...this.woelfe].sort(() => this.zufall() - 0.5);
            for (const w of gesund.slice(0, 2)) w.raeudeTage = 0;
            this.melde('Zwei Wölfe kratzen sich ständig. Es ist Räude, ausgelöst durch winzige Milben.', 'wichtig');
        }
        return true;
    }

    beende(art)
    {
        if (!this.ereignisse[art]) return;
        delete this.ereignisse[art];
        if (art === 'raeude') for (const w of this.woelfe) Object.assign(w, { raeude: 0, raeudeTage: null });
    }

    baueBruecke()
    {
        if (!this.ereignisse.strasse || this.ereignisse.strasse.bruecke) return;
        this.ereignisse.strasse.bruecke = true;
        this.melde('Die Grünbrücke ist fertig. Wölfe und Wild kommen jetzt sicherer über die Straße.', 'gut');
    }

    schuetzeHerde()
    {
        if (!this.ereignisse.schafe || this.ereignisse.schafe.schutz) return;
        this.ereignisse.schafe.schutz = true;
        this.melde('Elektrozaun und Herdenschutzhunde sichern jetzt die Schafe.', 'gut');
    }

    /** Erfolgsaussicht einer Jagd. Mehr Jäger helfen nur bis etwa vier Tiere. */
    jagdchance()
    {
        const jaeger = this.woelfe.filter(w => this.alter(w) > 300).length;
        return (0.12 + 0.06 * Math.min(jaeger, 4) + 0.14 * schnee(this.tag)) * (0.35 + 0.65 * this.wild);
    }

    schritt()
    {
        if (this.ende) return;
        this.zeit++;
        const { tag, zufall } = this;
        this.naehre();
        this.ereignisseAblaufen();
        this.sterben();
        if (this.ende) return;
        this.partnersuche();
        if (this.ende) return;
        this.abwandern();
        if (tag === PAARUNG && this.eltern.length === 2) {
            this.traechtig = this.nahrung > 0.3 ? this.eltern.find(w => w.geschlecht === 'm') : null;
            this.melde(this.traechtig ? 'Paarungszeit: Nur die Eltern bekommen Nachwuchs.' : 'Die Wölfe sind zu mager. In diesem Jahr gibt es keine Welpen.', 'wichtig');
        }
        if (tag === GEBURT && this.traechtig) {
            const mutter = this.eltern.find(w => w.geschlecht === 'w'), vater = this.traechtig;
            this.traechtig = null;
            const zahl = this.nahrung < 0.45 ? 3 : 4 + Math.floor(zufall() * 3);
            for (let i = 0; i < zahl; i++) this.neuerWolf({ geschlecht: zufall() < 0.5 ? 'w' : 'm', geboren: this.zeit, mutter, vater });
            this.melde(['{name} hat {zahl} Welpen geboren. Sie sind noch blind und taub.', { name: mutter.name, zahl }], 'gut');
        }
        if (tag === GEBURT + 21 && this.hatWelpen()) this.melde('Die Welpen kommen zum ersten Mal aus der Höhle.');
        if (tag === HOEHLE_BIS && this.hatWelpen()) this.melde('Das Rudel zieht mit den Welpen an den Sommerplatz.');
        if (tag === SOMMER_BIS && this.hatWelpen()) this.melde('Die Welpen sind groß genug, um mit dem Rudel zu wandern.');
    }

    hatWelpen() { return this.woelfe.some(w => this.alter(w) < 365); }

    naehre()
    {
        const wildziel = this.ereignisse.beute ? 0.25 : 1;
        this.wild += (wildziel - this.wild) * 0.05;
        const jaeger = this.woelfe.filter(w => this.alter(w) > 300).length;
        const ziel = this.wild * (0.62 + 0.09 * Math.min(jaeger, 4) + 0.08 * schnee(this.tag)) - 0.03 * Math.max(0, this.woelfe.length - 7);
        this.nahrung = Math.min(1, Math.max(0, this.nahrung + (ziel - this.nahrung) * 0.04));
    }

    ereignisseAblaufen()
    {
        const { ereignisse: e, zufall } = this;
        for (const [art, x] of Object.entries(e)) {
            x.rest--;
            if (x.rest > 0) continue;
            this.beende(art);
            if (art === 'beute') this.melde('Es gibt wieder mehr Wild im Revier.', 'gut');
            if (art === 'fremde') {
                const erwachsene = this.woelfe.filter(w => this.alter(w) > 500);
                if (zufall() < (erwachsene.length < 3 ? 0.3 : 0.08)) this.stirbt(erwachsene[Math.floor(zufall() * erwachsene.length)], 'kampf');
                else this.melde('Die fremden Wölfe sind weitergezogen.', 'gut');
            }
        }
        if (e.raeude) {
            for (const w of this.woelfe) {
                if (w.raeudeTage === null) { if (zufall() < 0.012) w.raeudeTage = 0; continue; }
                if (w.raeudeTage > RAEUDE_TAGE) continue;
                w.raeudeTage++;
                w.raeude = Math.max(0, Math.sin(Math.PI * w.raeudeTage / RAEUDE_TAGE));
            }
            if (!this.woelfe.some(w => w.raeude > 0.01 || w.raeudeTage === 0)) { this.beende('raeude'); this.melde('Die Räude ist überstanden. Das Fell wächst nach.', 'gut'); }
        }
        if (e.schafe) {
            if (!e.schafe.schutz && zufall() < 0.07) {
                const n = 1 + Math.floor(zufall() * 3);
                e.schafe.herde -= n;
                e.schafe.gerissen += n;
                this.nahrung = Math.min(1, this.nahrung + 0.05);
                this.melde(n === 1 ? 'In der Nacht wurde ein Schaf gerissen. Für den Schäfer ist das ein schwerer Verlust.' : ['In der Nacht wurden {zahl} Schafe gerissen. Für den Schäfer ist das ein schwerer Verlust.', { zahl: n }], 'verlust');
                if (e.schafe.herde < 12) { this.beende('schafe'); this.melde('Der Schäfer bringt seine Herde fort.', 'wichtig'); }
            } else if (e.schafe.schutz && zufall() < 0.012) this.melde('Zaun und Hunde haben die Wölfe abgehalten.', 'gut');
        }
    }

    sterben()
    {
        const { zufall } = this;
        const mangel = 1 + 5 * Math.max(0, 0.42 - this.nahrung) / 0.42;
        const strasse = this.ereignisse.strasse;
        for (const w of [...this.woelfe]) {
            const alter = this.alter(w), jung = alter < 365;
            const krank = 1 + w.raeude * (jung ? 4 : 1.5);
            const ursachen = {
                [w.raeude > 0.4 ? 'raeude' : this.nahrung < 0.3 ? 'hunger' : alter < 60 ? 'schwaeche' : 'krankheit']: (jung ? 0.0012 : 0.00012) * mangel * krank,
                verkehr: alter < 140 ? 0 : 0.0002 + (strasse ? strasse.bruecke ? 0.0001 : 0.0014 : 0),
                abschuss: alter < 200 ? 0 : 0.00006,
                alter: alter > 8 * 365 ? 0.0009 * (alter / 365 - 7) : 0,
            };
            let wurf = zufall();
            for (const [ursache, p] of Object.entries(ursachen)) {
                if ((wurf -= p) >= 0) continue;
                this.stirbt(w, ursache);
                break;
            }
            if (this.ende) return;
        }
    }

    partnersuche()
    {
        if (!this.suche) return;
        const [allein] = this.eltern, dauer = this.zeit - this.suche.seit;
        if (dauer > 14 && this.zufall() < 0.011) {
            const geschlecht = allein.geschlecht === 'w' ? 'm' : 'w';
            const neu = this.neuerWolf({ geschlecht, geboren: this.zeit - 730 - Math.floor(this.zufall() * 500), eltern: true });
            this.suche = null;
            this.melde(['{a} hat {b} getroffen. Die beiden bleiben zusammen, das Rudel besteht weiter.', { a: allein.name, b: neu.name }], 'gut');
        } else if (this.tag === PAARUNG && dauer > 30) this.loeseAuf('partner');
    }

    abwandern()
    {
        const kalt = this.tag > 270 || this.tag < 120;
        for (const w of [...this.woelfe]) {
            const alter = this.alter(w);
            if (w.eltern || alter < 300) continue;
            const p = (alter > 800 ? 0.03 : alter > 620 ? 0.012 : 0.0028) * (kalt ? 1 : 0.3);
            if (this.zufall() >= p) continue;
            this.geht(w, 'abgewandert');
            this.melde(['{name} wandert ab und sucht einen Partner und ein eigenes Revier.', w]);
        }
    }

    /** Läuft vorwärts bis zum nächsten Auftreten dieses Tages im Jahr. */
    bis(tag) { do this.schritt(); while (this.tag !== tag && !this.ende); }
}
