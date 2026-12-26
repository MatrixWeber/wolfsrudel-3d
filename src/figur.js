import * as THREE from 'three';
import { koerperbau, fellstoff, beinknochen, KNOCHEN, BEINE, smooth } from './koerperbau.js';

const { lerp, clamp } = THREE.MathUtils;
// Drehwinkel um x: positiv heißt Nase nach unten, Schwanz nach oben. Ebene der Beine ist (y, z).
const winkel = (y, z) => Math.atan2(z, y);
const dreh = ([y, z], a) => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1]];

/** Alles, was eine Haltung ausmacht. 0 ist entspannt stehend. */
export const RUHE = {
    sitzen: 0, liegen: 0, schlafen: 0, ducken: 0, bogen: 0, rolle: 0, heulen: 0, tief: 0, kopf: 0, blick: 0, neigen: 0, maul: 0, hecheln: 0,
    ohren: 0, schwanz: 0, wedeln: 0, nacken: 0, bein: 0, hocke: 0, kratzen: 0, zu: 0, graben: 0, steif: 0,
};
const SCHNELL = { maul: 9, blick: 4, wedeln: 5, zu: 9, ohren: 6, kratzen: 5, graben: 6 };

const vorsatz = (gang, i) => i === 0 ? lerp(lerp(0.25, 0.5, gang.trab), 0.42, gang.galopp) : i === 1 ? lerp(lerp(0.75, 1, gang.trab), 0.55, gang.galopp)
    : i === 2 ? 0 : lerp(0.5, 0.11, gang.galopp);

let stufe = 1;
/** 1 = volles Fell, kleinere Werte zeichnen weniger Haarlagen. */
export const setzeFellstufe = s => stufe = s;

export class Figur
{
    constructor({ art = 'wolf', ton, saat = Math.random(), groesse = 1 } = {})
    {
        const bau = koerperbau(art);
        this.art = art;
        this.spec = bau.spec;
        this.stoff = fellstoff({ ton, dichte: art === 'wolf' || art === 'hund' ? 230 : art === 'schaf' ? 90 : 170 });
        this.u = this.stoff.userData.u;
        this.netz = new THREE.SkinnedMesh(bau.geometrie, this.stoff);
        this.netz.frustumCulled = false;
        this.netz.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.2);
        this.netz.castShadow = this.netz.receiveShadow = true;
        const { haut, schale, schalen } = bau.geometrie.userData;
        // Die Geometrie teilen sich alle Tiere der Art, deshalb wird erst beim Zeichnen gewählt, wie viele Haarlagen dieses Tier bekommt
        this.netz.onBeforeShadow = () => bau.geometrie.setDrawRange(0, haut);
        const ort = new THREE.Vector3();
        this.netz.onBeforeRender = (_, __, kamera) => {
            const weit = ort.setFromMatrixPosition(this.netz.matrixWorld).distanceTo(kamera.position);
            const n = Math.round((schalen - 1) * stufe * clamp(1.25 - weit / 45, 0.3, 1));
            // Weniger Lagen: gleichmäßig aus den unteren wählen und das Fell entsprechend kürzen fiele auf, daher schlicht die obersten weglassen
            bau.geometrie.setDrawRange(0, haut + schale * n);
        };
        this.objekt = new THREE.Group();
        this.objekt.rotation.order = 'YXZ';
        this.k = {};
        this.baueSkelett(bau.orte);
        this.objekt.add(this.netz);
        this.soll = { ...RUHE };
        this.ist = { ...RUHE };
        this.phase = saat;
        this.zeit = saat * 100;
        this.v = 0;
        this.kurve = 0;
        this.form(groesse, 0);
    }

    baueSkelett(orte)
    {
        const s = this.spec, knochen = [], elter = { ruecken: 'becken', brust: 'ruecken', hals: 'brust', kopf: 'hals', kiefer: 'kopf', ohrL: 'kopf', ohrR: 'kopf', auge: 'kopf', schwanz1: 'becken', schwanz2: 'schwanz1', schwanz3: 'schwanz2' };
        const neu = (name, [y, z, x = 0], unter) => {
            const b = new THREE.Bone();
            b.rotation.order = 'YXZ';
            b.userData.ruhe = new THREE.Vector3(x, y, z);
            b.position.copy(b.userData.ruhe);
            if (unter) { b.position.sub(unter.userData.ruhe); unter.add(b); }
            knochen.push(this.k[name] = b);
            b.userData.lokal = b.position.clone();
        };
        for (const n of KNOCHEN) neu(n, orte[n], this.k[elter[n]]);
        this.beine = BEINE.map((name, i) => {
            const m = i < 2 ? s.vorn : s.hinten, g = m.gelenke, x = m.x * (i % 2 ? -1 : 1);
            let unter = this.k[i < 2 ? 'brust' : 'becken'];
            const boden = [0.03, g[3][1]];
            [g[0], g[1], g[2], boden].forEach((p, j) => { neu(name + j, [...p, x], unter); unter = this.k[name + j]; });
            const strecke = [minus(g[1], g[0]), minus(g[2], g[1]), minus(boden, g[2])];
            return { vorn: i < 2, seite: i % 2 ? -1 : 1, g, boden, strecke, lang: strecke.map(v => Math.hypot(...v)), knochen: [0, 1, 2, 3].map(j => this.k[name + j]), i };
        });
        this.objekt.add(this.k.becken);
        this.objekt.updateMatrixWorld(true);
        this.netz.bind(new THREE.Skeleton(knochen), new THREE.Matrix4());
        // Beinhöhe der Art, damit dieselben Haltungen für Reh und Wildschwein passen
        this.hoch = s.wirbel.becken[0] / 0.64;
    }

    /** groesse 1 = erwachsen, welpe 1 = neugeboren: großer Kopf, kurze Beine */
    form(groesse, welpe)
    {
        this.groesse = groesse;
        this.welpe = welpe;
        this.objekt.scale.setScalar(groesse);
        this.beinlang = 1 - 0.3 * welpe;
        this.k.kopf.scale.set(1 + 0.42 * welpe, 1 + 0.42 * welpe, 1 + 0.12 * welpe);
        for (const o of ['ohrL', 'ohrR']) this.k[o].scale.setScalar(1 - 0.45 * welpe);
        this.k.schwanz1.scale.setScalar(1 - 0.35 * welpe);
        for (const b of this.beine) b.knochen[0].scale.setScalar(this.beinlang);
    }

    /** Neue Haltung. Nicht genannte Werte gehen auf entspannt zurück. */
    haltung(h) { for (const k in RUHE) this.soll[k] = h[k] ?? 0; }

    sofort() { Object.assign(this.ist, this.soll); }

    /** v in m/s, kurve in rad/s */
    bewege(dt, v, kurve = 0)
    {
        const h = this.ist, k = this.k, s = this.spec, H = this.hoch;
        for (const n in RUHE) h[n] += (this.soll[n] - h[n]) * (1 - Math.exp(-dt * (SCHNELL[n] ?? 3.2)));
        this.zeit += dt;
        this.v += (v - this.v) * (1 - Math.exp(-dt * 8));
        this.kurve += (kurve - this.kurve) * (1 - Math.exp(-dt * 5));
        const t = this.zeit, tempo = this.v / this.groesse / H, trippeln = Math.min(1, Math.abs(this.kurve) * 0.7) * (1 - smooth(0, 0.4, tempo));
        const gang = { trab: smooth(1.5, 2.3, tempo), galopp: smooth(4.6, 6.4, tempo) };
        const schritt = Math.max(0.05, (0.62 + 0.34 * tempo) * smooth(0, 0.75, tempo)), stand = lerp(lerp(0.62, 0.44, gang.trab), 0.27, gang.galopp);
        this.phase += dt * (tempo / schritt + trippeln * 1.6);
        const regung = Math.max(smooth(0.02, 0.5, tempo), trippeln);
        const weite = schritt * stand / 2, takt = this.phase * Math.PI * 2;

        // Rumpf
        const kurz = 1 - this.beinlang;
        const lage = { by: s.wirbel.becken[0] - 0.65 * H * kurz, bz: s.wirbel.becken[1], bp: 0, rp: 0, cp: 0, hz: 0, hy: 0, hm: 0, vz: 0, vy: 0, vm: 0 };
        const mische = (w, ziel) => { if (w > 0.001) for (const n in lage) lage[n] = lerp(lage[n], ziel[n] ?? 0, w); };
        lage.by -= regung * (0.012 + 0.018 * gang.trab + 0.05 * gang.galopp);
        lage.by += (0.012 * (1 - gang.galopp) * Math.cos(takt * 2 + 0.6) * (0.5 + gang.trab) + 0.035 * gang.galopp * Math.sin(takt - 0.6)) * regung;
        lage.bp = gang.galopp * (0.13 * Math.sin(takt + 0.9) - 0.02) - 0.2 * h.steif * 0.1;
        lage.rp = gang.galopp * 0.2 * Math.sin(takt + 2.6);
        lage.cp = gang.galopp * -0.16 * Math.sin(takt + 2.2);
        const duck = Math.max(h.ducken, h.hocke * 0.6);
        lage.by -= duck * 0.17 * H * this.beinlang + h.hocke * 0.1;
        lage.bp += h.ducken * 0.04 + h.tief * 0.09 - h.hocke * 0.28 + h.graben * 0.12;
        mische(h.bogen, { by: s.wirbel.becken[0] - 0.65 * H * kurz - 0.01, bz: -0.4, bp: 0.6 * (1 - 0.4 * this.welpe), rp: -0.05, vz: 0.2, vm: -1.25 });
        // Bauch auf dem Boden: Höhe des Beckens folgt der Dicke des Rumpfs
        const bauch = (s.wirbel.becken[0] - 0.5 * H) * 1.02;
        mische(h.sitzen * (1 - h.liegen), { by: bauch + 0.05 * H, bz: s.wirbel.becken[1] + 0.13, bp: -0.74 + 0.25 * this.welpe, rp: 0.06, cp: 0.12, hz: 0.27 * H, hm: -1.35, vz: -0.03 });
        mische(h.liegen, { by: bauch + 0.02, bz: s.wirbel.becken[1], bp: -0.1, rp: 0.02, cp: 0.02, hz: 0.24 * H, hm: -1.38, vz: 0.26 * H, vm: -1.42 });

        const rolle = h.rolle * 2.55;
        k.becken.position.set(0, lage.by + Math.sin(Math.min(rolle, Math.PI) / 2) ** 2 * 0.09, lage.bz);
        const atem = Math.sin(t * (1.6 + 9 * h.hecheln)) * (0.012 + 0.01 * h.hecheln);
        k.brust.scale.set(1 + atem, 1 + atem * 0.6, 1);
        const biegung = clamp(this.kurve * 0.16, -0.3, 0.3), kringel = h.schlafen * 0.5;
        const schwung = regung * (1 - gang.galopp) * 0.05 * Math.sin(takt);
        const wedelhuefte = h.wedeln * 0.07 * Math.sin(t * 15);
        k.becken.rotation.set(lage.bp, -biegung - schwung + wedelhuefte, rolle + schwung * 0.6);
        k.ruecken.rotation.set(lage.rp, biegung + schwung + kringel - wedelhuefte, 0);
        k.brust.rotation.set(lage.cp, biegung + schwung + kringel, 0);
        const wirbel = (elter, kind, p, a) => { const d = dreh(minus(s.wirbel[kind], s.wirbel[elter]), a); return [p[0] + d[0], p[1] + d[1]]; };
        const P0 = [k.becken.position.y, lage.bz], P1 = wirbel('becken', 'ruecken', P0, lage.bp), P2 = wirbel('ruecken', 'brust', P1, lage.bp + lage.rp);
        const aBrust = lage.bp + lage.rp + lage.cp;

        // Hals und Kopf: Absicht plus Ausgleich, damit der Kopf beim Laufen ruhig bleibt
        const nick = regung * (1 - gang.trab) * 0.035 * Math.cos(takt * 2);
        const ruhig = h.schlafen, grund = -aBrust * 0.55;
        let np = grund + nick + gang.trab * 0.2 + gang.galopp * 0.18 - h.kopf * 0.4 + h.ducken * 0.5 + h.tief * (1.42 - (1 - this.beinlang) * 0.9) - h.heulen * 0.42 - h.bogen * 0.25 + h.graben * 0.8;
        let kp = -aBrust * 0.45 - nick - gang.trab * 0.12 - gang.galopp * 0.16 + h.kopf * 0.3 - h.ducken * 0.42 - h.tief * 0.35 - h.heulen * 0.95 + h.bogen * 0.1;
        np = lerp(np, 1.12, ruhig);
        kp = lerp(kp, -0.85, ruhig);
        const by = h.blick * 0.5 + kringel * 1.1 + biegung * 0.8;
        k.hals.rotation.set(np, by, 0);
        k.kopf.rotation.set(kp, by, h.neigen * 0.4);
        k.kiefer.rotation.x = 0.03 + h.maul * 0.62 + h.hecheln * (0.24 + 0.03 * Math.sin(t * 22)) + h.heulen * 0.24;
        k.auge.scale.y = lerp(1, 0.1, Math.max(h.zu, h.schlafen, h.heulen * 0.7, blinzeln(t)));
        for (const [o, x] of [['ohrL', 1], ['ohrR', -1]]) {
            const zuck = Math.max(0, Math.sin(t * 0.7 + x) - 0.985) * 12;
            const zurueck = Math.max(0, -h.ohren), vor = Math.max(0, h.ohren);
            k[o].rotation.set(-zurueck * 0.95 + vor * 0.16 - h.heulen * 0.6, (-zurueck * 0.5 + vor * 0.15 + zuck) * x, (-zurueck * 0.45 + vor * 0.08) * x);
        }

        // Schwanz. Die Stellung gilt gegenüber dem Boden, nicht gegenüber dem Becken.
        const unten = Math.max(h.sitzen, h.liegen);
        let sw = h.schwanz >= 0 ? h.schwanz * 1.5 : h.schwanz * 0.75;
        sw += gang.trab * 0.35 + gang.galopp * 0.65;
        sw = lerp(sw, Math.max(sw, 0.98), unten) - lage.bp;
        const wag = h.wedeln * 0.55 * Math.sin(t * 15) + schwung * 2;
        k.schwanz1.rotation.set(sw * 0.75, wag * 0.6 - kringel * 1.7, 0);
        k.schwanz2.rotation.set(sw * 0.2 + regung * 0.06 * Math.sin(takt * 2), wag * 0.5 - kringel * 1.5, 0);
        k.schwanz3.rotation.set(sw * 0.05 + h.schwanz * 0.12, wag * 0.4 - kringel * 1.3, 0);

        for (const b of this.beine) this.stelleBein(b, { lage, P0, P2, aBrust, gang, stand, weite, regung, trippeln, t, h, tempo });
        this.u.uNacken.value = h.nacken;
    }

    stelleBein(b, { lage, P0, P2, aBrust, gang, stand, weite, regung, trippeln, t, h, tempo })
    {
        const s = this.spec, f = this.beinlang, elter = b.vorn ? 'brust' : 'becken';
        const a0 = b.vorn ? aBrust : lage.bp, P = b.vorn ? P2 : P0;
        const o = dreh(minus(b.g[0], s.wirbel[elter]), a0);
        const huefte = [P[0] + o[0], P[1] + o[1]];
        let fz = b.boden[1] + (b.vorn ? lage.vz : lage.hz), fy = 0.03 * f + (b.vorn ? lage.vy : lage.hy), m = b.vorn ? lage.vm : lage.hm, zehe = 0;
        // Schrittfolge: Standphase am Boden, danach vorschwingen
        const p = (((this.phase + vorsatz(gang, b.i)) % 1) + 1) % 1;
        let dz, hub = 0;
        if (p < stand) {
            const q = p / stand * 2 - 1;
            dz = -weite * q;
            m += regung * (q > 0 ? q * 0.42 : q * 0.3) * smooth(0, 1, tempo);
            zehe = regung * Math.max(0, q - 0.55) * 1.2;
        } else {
            const q = (p - stand) / (1 - stand), sanft = q * q * (3 - 2 * q);
            dz = lerp(-weite, weite, lerp(q, sanft, 0.7));
            const bogen = Math.sin(q * Math.PI);
            hub = bogen * lerp(0.055, 0.15, Math.max(gang.trab * 0.5, gang.galopp)) * regung;
            m += regung * bogen * (b.vorn ? 1.15 : 0.55) * (0.6 + 0.4 * gang.trab) + regung * (0.42 * (1 - q) - 0.3 * q) * smooth(0, 1, tempo);
            zehe = regung * bogen * 0.9;
        }
        if (trippeln > 0.01) dz *= 1 - trippeln;
        fz += dz;
        fy += hub;
        let raus = 0;
        if (b.i === 2) {
            const kr = h.kratzen, w = Math.max(h.bein, kr);
            if (w > 0.001) {
                fy = lerp(fy, kr > h.bein ? 0.42 + 0.05 * Math.sin(t * 38) : 0.4, w);
                fz = lerp(fz, kr > h.bein ? 0.22 + 0.05 * Math.cos(t * 38) : -0.3, w);
                m = lerp(m, 0.7, w);
                raus = (kr > h.bein ? 0.5 : 0.95) * w;
            }
        }
        if (b.vorn && h.graben > 0.01) {
            const g = Math.sin(t * 17 + b.i * Math.PI);
            fz += h.graben * (0.1 + 0.13 * g);
            fy += h.graben * Math.max(0, Math.cos(t * 17 + b.i * Math.PI)) * 0.1;
            m += h.graben * 0.4;
        }
        if (h.rolle > 0.01) { fz += h.rolle * (b.vorn ? -0.12 : 0.02); m = lerp(m, b.vorn ? 1.2 : 0.3, h.rolle); fy += h.rolle * -0.06; }
        const [la, lb, lc] = b.lang.map(l => l * f), rohr = b.strecke[2].map(x => -x * f);
        const v = dreh(rohr, m), gelenk = [fy + v[0], fz + v[1]];
        let d = minus(gelenk, huefte), weit = Math.hypot(...d);
        // Reicht das Bein nicht, gleitet das Schulterblatt mit. So bleibt die Pfote am Boden.
        const max = (la + lb) * 0.985, fehlt = clamp(weit - max, 0, 0.12 * this.hoch);
        const mit = [d[0] / weit * fehlt, d[1] / weit * fehlt];
        d = minus(d, mit);
        weit = clamp(Math.hypot(...d), Math.abs(la - lb) + 0.004, max);
        const richtung = winkel(...d), A = Math.acos(clamp((la * la + weit * weit - lb * lb) / (2 * la * weit), -1, 1)) * (b.vorn ? 1 : -1);
        const knie = [Math.cos(richtung + A) * la, Math.sin(richtung + A) * la], rest = minus([Math.cos(richtung) * weit, Math.sin(richtung) * weit], knie);
        const w1 = winkel(...knie) - winkel(...b.strecke[0]), w2 = winkel(...rest) - winkel(...b.strecke[1]);
        const [k0, k1, k2, k3] = b.knochen, zurueck = dreh(mit, -a0);
        k0.position.set(k0.userData.lokal.x, k0.userData.lokal.y + zurueck[0], k0.userData.lokal.z + zurueck[1]);
        k0.rotation.set(w1 - a0, 0, raus * b.seite);
        k1.rotation.x = w2 - w1;
        k2.rotation.x = m - w2;
        k3.rotation.x = zehe - m;
    }

    /** Weltort eines Knochens, etwa für Kamera oder Atemwolke */
    ort(name, ziel) { return this.k[name].getWorldPosition(ziel); }
}

const blinzeln = t => Math.sin(t * 0.9) > 0.997 || Math.sin(t * 1.37 + 2) > 0.998 ? 1 : 0;
