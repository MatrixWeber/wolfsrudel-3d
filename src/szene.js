import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Figur, setzeFellstufe } from './figur.js';
import { Landschaft } from './landschaft.js';
import { hoehe } from './gelaende.js';
import { schnee } from './modell.js';

const START = { ort: new THREE.Vector3(0.4, 2.7, 13.2), ziel: new THREE.Vector3(-3, 1.1, -2.2) };
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FELLTON = ['#ffffff', '#e9dcc8', '#cfcac6', '#f1e2cf', '#d9d0c4'];

export class Szene
{
    constructor(leinwand)
    {
        this.renderer = new THREE.WebGLRenderer({ canvas: leinwand, antialias: true, powerPreference: 'high-performance' });
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.05;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.autoUpdate = false;
        this.szene = new THREE.Scene();
        this.kamera = new THREE.PerspectiveCamera(38, 1, 0.08, 420);
        this.steuerung = new OrbitControls(this.kamera, leinwand);
        Object.assign(this.steuerung, { enableDamping: true, dampingFactor: 0.08, maxPolarAngle: 1.56, minDistance: 1.4, maxDistance: 60, enablePan: false });
        this.kamera.position.copy(START.ort);
        this.steuerung.target.copy(START.ziel);
        this.land = new Landschaft(this.szene);
        this.figuren = new Map();
        this.ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.637, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb067', transparent: true, opacity: 0.65, depthWrite: false, fog: false }));
        this.szene.add(this.ring);
        this.folgt = null;
        this.fahrt = null;
        this.tasten = new Set();
        // Die ersten Bilder zählen nicht, da werden noch Shader übersetzt
        this.dauer = { summe: 0, bilder: -90 };
        this.stufe = 0;
        this.groesse();
        addEventListener('resize', () => this.groesse());
        leinwand.addEventListener('wheel', e => { this.abstand = THREE.MathUtils.clamp((this.abstand ?? 5) * (e.deltaY > 0 ? 1.1 : 0.9), 1.8, 25); }, { passive: true });
    }

    groesse()
    {
        this.renderer.setPixelRatio([Math.min(devicePixelRatio, 1.75), 1, 0.85, 0.7][this.stufe]);
        this.renderer.setSize(innerWidth, innerHeight, false);
        this.kamera.aspect = innerWidth / innerHeight;
        this.kamera.fov = this.kamera.aspect < 1 ? 58 : 38;
        this.kamera.updateProjectionMatrix();
    }

    /** Neue Bühne: alle Figuren gehören zum alten Rudel und müssen weg. */
    leere()
    {
        for (const f of this.figuren.values()) this.entferne(f);
        this.figuren.clear();
        this.land.loescheSpuren();
        this.land.sofort = true;
    }
    entferne(f) { this.szene.remove(f.objekt); f.stoff.dispose(); f.netz.skeleton.dispose(); }

    zeichneTiere(leben, dt)
    {
        const da = new Set(leben.alleTiere), winter = schnee(leben.rudel.tag);
        for (const [k, f] of this.figuren) if (!da.has(k)) { this.entferne(f); this.figuren.delete(k); }
        for (const k of da) {
            let f = this.figuren.get(k);
            if (!f) {
                f = new Figur({ art: k.art, ton: k.ton ?? (k.wolf ? FELLTON[Math.floor(k.wolf.fell * FELLTON.length)] : undefined), saat: (k.wolf?.fell ?? leben.zufall()) });
                f.haltung(k.h);
                f.sofort();
                this.figuren.set(k, f);
                this.szene.add(f.objekt);
            }
            f.form(k.groesse, k.welpe);
            f.haltung(k.h);
            f.bewege(dt, k.v, k.dreh);
            f.objekt.visible = k.da > 0.01;
            f.objekt.position.set(k.p.x, k.p.y, k.p.z);
            const r = 0.35 * k.groesse, sx = Math.sin(k.dir) * r, sz = Math.cos(k.dir) * r;
            // Am Hang neigt sich der Körper mit. In der Höhle ist der Boden eben.
            const neigung = k.p.y === 0.02 ? 0 : Math.atan2(hoehe(k.p.x - sx, k.p.z - sz) - hoehe(k.p.x + sx, k.p.z + sz), 2 * r);
            f.neigung = THREE.MathUtils.lerp(f.neigung ?? 0, Math.max(-0.5, Math.min(0.5, neigung)), Math.min(1, dt * 6));
            f.objekt.rotation.set(f.neigung, k.dir, 0);
            f.u.uDa.value = k.da;
            f.u.uRaeude.value = k.wolf?.raeude ?? 0;
            f.u.uFell.value = k.art === 'wolf' ? 0.72 + 0.38 * winter + 0.15 * k.welpe : 1;
            if (k.wolf) f.stoff.color.set(FELLTON[Math.floor(k.wolf.fell * FELLTON.length)]).lerp(WELPENTON, k.welpe * 0.75).multiplyScalar(1 + 0.35 * winter);
        }
    }

    /** Nächster Wolf zum Klickpunkt am Bildschirm */
    treffer(x, y, leben)
    {
        let bester = null, wert = Infinity;
        for (const k of leben.woelfe) {
            hilf.set(k.p.x, k.p.y + 0.4 * k.groesse, k.p.z);
            const tiefe = hilf.distanceTo(this.kamera.position);
            hilf.project(this.kamera);
            if (hilf.z > 1) continue;
            const d = Math.hypot((hilf.x + 1) / 2 * innerWidth - x, (1 - hilf.y) / 2 * innerHeight - y);
            if (d < Math.max(22, 0.85 * k.groesse * innerHeight / tiefe) && d + tiefe * 0.3 < wert) { wert = d + tiefe * 0.3; bester = k; }
        }
        return bester;
    }

    folge(k, abstand = 5)
    {
        this.folgt = k;
        this.abstand = abstand;
        this.fahrt = null;
        this.blickwinkel = null;
    }
    zeigeUebersicht() { this.folge(null); this.fahre(START.ort, START.ziel); }
    fahre(ort, ziel)
    {
        this.fahrt = { ort: ort.clone(), ziel: ziel.clone() };
        if (ruhig) { this.kamera.position.copy(ort); this.steuerung.target.copy(ziel); this.fahrt = null; }
    }
    /** Fährt an einen Ort im Gelände, leicht von vorn oben gesehen. */
    zeigeOrt(o, weit = 16) { this.folge(null); this.fahre(new THREE.Vector3(o.x + weit * 0.15, hoehe(o.x, o.z) + weit * 0.32, o.z + weit), new THREE.Vector3(o.x, hoehe(o.x, o.z) + 0.6, o.z)); }

    kamerafuehrung(dt, leben)
    {
        const ziel = this.steuerung.target, regie = this.frei ? null : leben.kamera, loch = this.land.u.uLoch.value;
        this.steuerung.enabled = !regie && !this.folgt;
        if (this.tasten.size) {
            const an = t => Number(this.tasten.has(`Arrow${t}`)), weite = Math.max(4, this.kamera.position.distanceTo(ziel)) * dt * 0.6;
            const rechts = hilf.setFromMatrixColumn(this.kamera.matrix, 0).setY(0).normalize(), vor = hilf2.set(rechts.z, 0, -rechts.x);
            hilf.multiplyScalar((an('Right') - an('Left')) * weite).addScaledVector(vor, (an('Up') - an('Down')) * weite);
            hilf.add(ziel).clamp(WEITE_MIN, WEITE_MAX).sub(ziel).setY(0);
            hilf.y = hoehe(ziel.x + hilf.x, ziel.z + hilf.z) - hoehe(ziel.x, ziel.z);
            ziel.add(hilf);
            this.kamera.position.add(hilf);
        }
        if (regie || this.folgt) {
            const r = regie ?? { auf: this.folgt, abstand: this.abstand }, neu = this.letzteRegie !== r;
            const liste = r.auf ? [r.auf] : r.paar ?? r.mitte ?? [];
            if (r.ziel) hilf.set(r.ziel.x, r.ziel.y, r.ziel.z);
            else {
                hilf.set(0, 0, 0);
                for (const k of liste) hilf.add(hilf2.set(k.p.x, k.p.y + (k.h.liegen ? 0.25 : 0.5) * k.groesse, k.p.z));
                hilf.divideScalar(liste.length);
            }
            if (r.fest) hilf2.set(r.fest.x, r.fest.y + (r.fest.y > 1 ? Math.max(0, hoehe(r.fest.x, r.fest.z)) : 0), r.fest.z);
            else {
                // Seitlich von vorn auf das Tier blicken. Der Winkel folgt nur träge, damit es beim Umdrehen nicht schwindlig macht.
                let w = 0.25;
                if (r.auf) { const zur = r.auf.dir + 0.95; w = this.blickwinkel ?? naechster(zur, r.auf.dir - 0.95, 0.2); const soll = naechster(zur, r.auf.dir - 0.95, w), d = Math.atan2(Math.sin(soll - w), Math.cos(soll - w)); w += Math.abs(d) > 0.6 ? d * (1 - Math.exp(-dt * 0.35)) : 0; }
                else if (r.paar) { const [a, b] = r.paar, q = Math.atan2(b.p.x - a.p.x, b.p.z - a.p.z); const zur = naechster(q + Math.PI / 2, q - Math.PI / 2, 0.3); w = this.blickwinkel ?? zur; const d = Math.atan2(Math.sin(zur - w), Math.cos(zur - w)); w += d * (1 - Math.exp(-dt * 0.5)); }
                else if (r.seite) w = 0.35 * r.seite;
                this.blickwinkel = w;
                const weite = liste.length > 1 ? Math.max(r.abstand, 1.35 * Math.max(...liste.map(k => Math.hypot(k.p.x - hilf.x, k.p.z - hilf.z))) + 3) : r.abstand * (0.45 + 0.55 * liste[0].groesse);
                hilf2.set(Math.sin(w), 0.24, Math.cos(w)).multiplyScalar(weite).add(hilf);
                hilf2.y = Math.max(hilf2.y, hoehe(hilf2.x, hilf2.z) + 0.45);
            }
            const hart = neu && (ruhig || leben.blende > 0.95 || this.sprung);
            const eile = r.schnell ? 2.6 : 1.7;
            this.kamera.position.lerp(hilf2, hart ? 1 : 1 - Math.exp(-dt * eile));
            ziel.lerp(hilf, hart ? 1 : 1 - Math.exp(-dt * (r.schnell ? 6 : 3)));
            this.sprung = false;
            this.letzteRegie = r === regie ? r : null;
            this.kamera.lookAt(ziel);
        } else {
            this.letzteRegie = null;
            if (this.fahrt) {
                const a = 1 - Math.exp(-dt * 2.6);
                this.kamera.position.lerp(this.fahrt.ort, a);
                ziel.lerp(this.fahrt.ziel, a);
                if (this.kamera.position.distanceTo(this.fahrt.ort) < 0.08) this.fahrt = null;
            }
            this.steuerung.update();
        }
        this.kamera.position.y = Math.max(this.kamera.position.y, hoehe(this.kamera.position.x, this.kamera.position.z) + 0.3);
        // Bäume zwischen Kamera und Blickziel werden durchsichtig
        const h = this.renderer.domElement;
        this.kamera.updateMatrixWorld();
        hilf.copy(ziel).project(this.kamera);
        loch.set((hilf.x + 1) / 2 * h.width, (hilf.y + 1) / 2 * h.height, h.height * 0.42, this.kamera.position.distanceTo(ziel));
    }

    zeichne(leben, dt, auswahl)
    {
        this.kamerafuehrung(dt, leben);
        this.zeichneTiere(leben, dt);
        this.land.aktualisiere(leben.rudel, leben, dt, this.kamera, this.steuerung.target);
        this.ring.visible = Boolean(auswahl) && auswahl.p.y !== 0.02;
        if (auswahl) {
            this.ring.position.set(auswahl.p.x, auswahl.p.y + 0.04, auswahl.p.z);
            this.ring.scale.setScalar(0.5 + 0.75 * auswahl.groesse);
        }
        // Schatten nur in jedem zweiten Bild neu, das fällt nicht auf und spart viel
        this.renderer.shadowMap.needsUpdate = this.gerade = !this.gerade;
        this.renderer.render(this.szene, this.kamera);
    }

    /** Senkt bei anhaltend niedriger Bildrate die Qualität: Auflösung, Haarlagen, Gras, zuletzt die Schatten. */
    pruefeTempo(dt)
    {
        if (document.hidden || dt > 0.4) return;
        if (++this.dauer.bilder <= 0) return;
        this.dauer.summe += dt;
        if (this.dauer.bilder < 120) return;
        this.bildrate = this.dauer.bilder / this.dauer.summe;
        this.dauer = { summe: 0, bilder: 0 };
        if (this.stufe >= 3 || this.bildrate > [50, 42, 32][this.stufe]) return;
        this.stufe++;
        setzeFellstufe([1, 0.8, 0.6, 0.45][this.stufe]);
        this.land.spare(this.stufe);
        this.groesse();
    }
}

const naechster = (a, b, zu) => Math.cos(a - zu) > Math.cos(b - zu) ? a : b;
const hilf = new THREE.Vector3(), hilf2 = new THREE.Vector3();
const WELPENTON = new THREE.Color('#8d7460');
const WEITE_MIN = new THREE.Vector3(-85, -5, -50), WEITE_MAX = new THREE.Vector3(60, 20, 30);
