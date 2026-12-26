import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { schnee, verlauf, zufallsquelle } from './modell.js';
import { BACH, BAEUME, BAU, BRUECKE_X, JAGDWIESE, STRASSE_Z, WEIDE, hoehe, huegel, sanft } from './gelaende.js';
import { MARKSTEIN } from './verhalten.js';

const zufall = zufallsquelle(9), rnd = (a, b) => a + (b - a) * zufall();
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const RAUSCHEN = `
    float wuerfel(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float rausch(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(wuerfel(i), wuerfel(i + vec2(1, 0)), f.x), mix(wuerfel(i + vec2(0, 1)), wuerfel(i + vec2(1, 1)), f.x), f.y); }`;

// Nebel vor der Tonwertkurve mischen, dann passt er genau zum Himmel. Zur Sonne hin leuchtet er.
THREE.ShaderChunk.fog_fragment = '';
THREE.ShaderChunk.tonemapping_fragment = `
    #ifdef USE_FOG
        vec3 nebelfarbe = sRGBTransferEOTF(vec4(fogColor, 1.0)).rgb;
        #ifdef SONNENDUNST
            nebelfarbe += uSonnenlicht * 0.05 * pow(max(dot(normalize(vWelt - cameraPosition), uSonne), 0.0), 5.0);
        #endif
        gl_FragColor.rgb = mix(nebelfarbe, gl_FragColor.rgb, exp(-fogDensity * fogDensity * vFogDepth * vFogDepth));
    #endif
    ${THREE.ShaderChunk.tonemapping_fragment}`;

// Boden und Halme teilen sich die Farbe, so wächst das Gras sichtbar aus der Wiese
const WIESE = `
    vec3 wiese(vec2 p) { return uGras * mix(vec3(1.16, 0.98, 0.8), vec3(0.76, 1.02, 0.8), smoothstep(0.25, 0.75, rausch(p * 0.17))) * (0.8 + 0.4 * rausch(p * 0.8 + 3.0)); }`;

// Mitte und Kantenlänge des Bereichs, in dem Spuren im Schnee bleiben
const SPUR = { x: 0, z: -4, weite: 68, punkte: 2048 };
const ZEITEN = {
    tag: { oben: '#3f7fb8', unten: '#bcd6e2', licht: '#ffe6bd', staerke: 4.1, sonne: [-0.62, 0.55, 0.36], himmel: '#b9d4ee', erde: '#57583a', fuell: 1.45, nebel: '#a3bfcc', dichte: 0.007, stern: 0, glut: 0 },
    daemmerung: { oben: '#34507a', unten: '#eeb079', licht: '#ff9c55', staerke: 5.2, sonne: [-0.86, 0.27, -0.28], himmel: '#8ea6cf', erde: '#54453c', fuell: 2.3, nebel: '#b58c78', dichte: 0.0125, stern: 0.12, glut: 1 },
    nacht: { oben: '#0a1630', unten: '#29436b', licht: '#a9c8ff', staerke: 3.3, sonne: [0.5, 0.62, -0.42], himmel: '#5b7fb8', erde: '#1d2632', fuell: 2.7, nebel: '#223a59', dichte: 0.0125, stern: 1, glut: 0 },
};
const JAHR = {
    gras: [[1, '#8d8560'], [80, '#8b8c56'], [120, '#7c9150'], [180, '#77874a'], [240, '#8a8c48'], [300, '#94814c'], [366, '#8d8560']],
    laub: [[1, '#6b5a44'], [100, '#b4cb68'], [150, '#86a94c'], [235, '#8ea04a'], [275, '#e6ab35'], [305, '#c07a30'], [366, '#6b5a44']],
};
const farbe = (liste, tag, ziel) => { const i = Math.max(1, liste.findIndex(p => p[0] >= tag)), [a, b] = [liste[i - 1], liste[i]]; return ziel.set(a[1]).lerp(hilf.set(b[1]), (tag - a[0]) / (b[0] - a[0])); };
const hilf = new THREE.Color();
const rausch2 = (x, z) => 0.5 + 0.499 * Math.sin(Math.round(x / 3) * 12.9 + Math.round(z / 3) * 78.2);

export class Landschaft
{
    constructor(szene)
    {
        this.szene = szene;
        this.u = { uZeit: { value: 0 }, uSchnee: { value: 0 }, uGrau: { value: 0 }, uLaub: { value: new THREE.Color() }, uBelaubt: { value: 1 }, uGras: { value: new THREE.Color() }, uSpuren: { value: null }, uLoch: { value: new THREE.Vector4(0, 0, 0, 0) }, uSonne: { value: V(0, 1, 0) }, uSonnenlicht: { value: new THREE.Color() }, uBluete: { value: 0 }, uHerbst: { value: 0 } };
        this.jetzt = Object.fromEntries(Object.entries(ZEITEN.daemmerung).map(([k, v]) => [k, typeof v === 'string' ? new THREE.Color(v) : Array.isArray(v) ? V(...v).normalize() : v]));
        szene.fog = new THREE.FogExp2('#ffffff', 0.012);
        this.licht();
        this.himmel();
        this.spuren();
        this.boden();
        this.hoehle();
        this.wald();
        this.bewuchs();
        this.bach();
        this.dunst();
        this.flocken();
        this.strasse();
        this.weide();
        this.rabenbild();
    }

    /** Lambert mit eigenen Ergänzungen. `loch` macht Pflanzen vor dem beobachteten Tier durchsichtig, `blatt` ist von beiden Seiten gleich hell und leuchtet im Gegenlicht. */
    stoff(params, { kopf = '', ort = '', bild = '', loch = false, blatt = false } = {})
    {
        const m = new THREE.MeshLambertMaterial(params);
        m.onBeforeCompile = s => {
            Object.assign(s.uniforms, this.u);
            const gemein = '#define SONNENDUNST\nuniform float uZeit, uSchnee, uGrau, uBelaubt, uBluete, uHerbst; uniform vec3 uSonne, uSonnenlicht; uniform vec3 uLaub, uGras; uniform sampler2D uSpuren; uniform vec4 uLoch; varying vec3 vWelt; varying vec3 vNorm; varying float vTiefe;' + RAUSCHEN + WIESE;
            s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${gemein}${kopf}`)
                .replace('#include <begin_vertex>', `vec3 transformed = position; vNorm = normal;
                    #ifdef USE_INSTANCING
                        vec4 fuss = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
                    #else
                        vec4 fuss = vec4(0.0);
                    #endif
                    ${ort}`)
                .replace('#include <project_vertex>', `#include <project_vertex>
                    vTiefe = -mvPosition.z;
                    #ifdef USE_INSTANCING
                        vWelt = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
                    #else
                        vWelt = (modelMatrix * vec4(transformed, 1.0)).xyz;
                    #endif`);
            s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${gemein}${kopf.replaceAll('attribute', '//')}`)
                .replace('#include <alphatest_fragment>', `${bild}
                    // Nachts sieht man kaum Farben
                    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2))), uGrau);
                    #include <alphatest_fragment>
                    ${loch ? 'if (vTiefe < 1.5 + 2.5 * wuerfel(gl_FragCoord.xy)) discard; if (uLoch.w > 0.0 && vTiefe < uLoch.w - 0.8) { float l = length(gl_FragCoord.xy - uLoch.xy) / uLoch.z; if (l < 0.75 + 0.5 * wuerfel(gl_FragCoord.xy)) discard; }' : ''}`);
            if (blatt) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
                .replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * uSonnenlicht * 0.22 * pow(max(dot(normalize(vWelt - cameraPosition), uSonne), 0.0), 3.0);\n#include <opaque_fragment>');
        };
        m.customProgramCacheKey = () => kopf + ort + bild + loch + blatt;
        return m;
    }

    licht()
    {
        this.sonne = new THREE.DirectionalLight('#fff', 3);
        this.sonne.castShadow = true;
        this.sonne.shadow.mapSize.set(2048, 2048);
        Object.assign(this.sonne.shadow, { bias: -0.0006, normalBias: 0.03, radius: 2 });
        Object.assign(this.sonne.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 130 });
        this.fuell = new THREE.HemisphereLight('#fff', '#555', 1);
        this.hoehlenlicht = new THREE.PointLight('#ffb877', 4.5, 6, 1.4);
        this.hoehlenlicht.position.set(BAU.kammer.x + 0.4, 1.05, BAU.schnitt + 0.7);
        this.szene.add(this.sonne, this.sonne.target, this.fuell, this.hoehlenlicht);
    }

    himmel()
    {
        this.himmelsstoff = new THREE.ShaderMaterial({
            side: THREE.BackSide, depthWrite: false, fog: false,
            uniforms: { oben: { value: this.jetzt.oben }, unten: { value: this.jetzt.unten }, nebel: { value: this.jetzt.nebel }, sonne: { value: this.jetzt.sonne }, stern: { value: 0 }, glut: { value: 1 }, uZeit: this.u.uZeit },
            vertexShader: 'varying vec3 r; void main() { r = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: `uniform vec3 oben, unten, nebel, sonne; uniform float stern, glut, uZeit; varying vec3 r; ${RAUSCHEN}
                void main() {
                    vec3 n = normalize(r);
                    vec3 f = mix(unten, oben, pow(clamp(n.y * 1.7, 0.0, 1.0), 0.65));
                    float g = max(dot(n, sonne), 0.0), nachts = step(0.5, stern);
                    f += vec3(1.0, 0.55, 0.25) * (pow(g, 6.0) * 0.5 * glut + pow(g, 14.0) * 0.12 * (1.0 - nachts) + pow(g, 700.0) * 5.0 * (1.0 - nachts));
                    vec2 raster = vec2(atan(n.x, n.z) * 42.0, n.y * 50.0), feld = floor(raster);
                    float s = wuerfel(feld);
                    f += vec3(0.85, 0.92, 1.1) * step(0.84, s) * smoothstep(0.09, 0.0, length(fract(raster) - 0.3 - 0.4 * vec2(wuerfel(feld + 3.1), wuerfel(feld + 8.7)))) * (0.7 + 0.4 * sin(uZeit * 1.7 + s * 400.0)) * stern * smoothstep(0.08, 0.35, n.y);
                    if (n.y > 0.01) {
                        vec2 p = n.xz / (n.y + 0.2) * 1.5 + uZeit * 0.003;
                        p += 0.5 * rausch(p * 1.3);
                        float w = rausch(p * vec2(0.7, 1.4)) * 0.5 + rausch(p * 2.1 + 7.0) * 0.26 + rausch(p * 4.7) * 0.15 + rausch(p * 10.0) * 0.09;
                        float d = smoothstep(0.46, 0.7, w) * smoothstep(0.02, 0.22, n.y);
                        // Dünne Ränder leuchten zur Sonne hin, dicke Mitten sind unten grau
                        vec3 rand = mix(unten * 1.1 + 0.16, vec3(1.25, 0.58, 0.38), glut * 0.75 * pow(g * 0.5 + 0.5, 2.0)), kern = mix(unten, oben, 0.35) * 0.95;
                        f = mix(f, mix(mix(rand, kern, smoothstep(0.55, 0.85, w)), f * 1.7 + 0.01, nachts), d * 0.8);
                    }
                    float m = dot(n, sonne);
                    f = mix(f + vec3(0.2, 0.27, 0.4) * pow(max(m, 0.0), 150.0) * nachts, vec3(1.25, 1.22, 1.08) * (0.72 + 0.35 * rausch(n.xy * 55.0)), smoothstep(0.9989, 0.9991, m) * nachts);
                    f = mix(f, nebel, smoothstep(0.13, -0.02, n.y) * 0.85);
                    gl_FragColor = vec4(f, 1.0);
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                }`,
        });
        this.kuppel = new THREE.Mesh(new THREE.SphereGeometry(300, 40, 20), this.himmelsstoff);
        this.kuppel.renderOrder = -1;
        this.szene.add(this.kuppel);
    }

    spuren()
    {
        const c = document.createElement('canvas');
        c.width = c.height = SPUR.punkte;
        this.spurbild = c.getContext('2d');
        this.spurbild.fillStyle = '#000';
        this.spurbild.fillRect(0, 0, c.width, c.height);
        this.u.uSpuren.value = new THREE.CanvasTexture(c);
        this.u.uSpuren.value.flipY = false;
        this.spurUhr = this.verwehUhr = 0;
        this.letzte = new Map();
    }
    loescheSpuren() { this.spurbild.fillStyle = '#000'; this.spurbild.fillRect(0, 0, SPUR.punkte, SPUR.punkte); this.u.uSpuren.value.needsUpdate = true; this.letzte.clear(); }

    /** Drückt Pfoten in den Schnee, für jedes Tier alle paar Handbreit. */
    zeichneSpuren(tiere, dt)
    {
        if (this.u.uSchnee.value < 0.3) return;
        const b = this.spurbild, m = SPUR.punkte / SPUR.weite;
        for (const k of tiere) {
            const l = this.letzte.get(k) ?? { x: k.p.x, z: k.p.z, n: 0 };
            this.letzte.set(k, l);
            const weit = Math.hypot(k.p.x - l.x, k.p.z - l.z);
            if (weit > 3) { Object.assign(l, { x: k.p.x, z: k.p.z }); continue; }
            if (weit < 0.3 * k.groesse) continue;
            Object.assign(l, { x: k.p.x, z: k.p.z, n: l.n + 1 });
            const s = (l.n % 2 ? 1 : -1) * 0.075 * k.groesse, r = (0.045 + 0.02 * k.groesse) * m;
            b.fillStyle = 'rgba(255,255,255,0.8)';
            b.beginPath();
            b.ellipse((k.p.x + Math.cos(k.dir) * s - SPUR.x + SPUR.weite / 2) * m, (k.p.z - Math.sin(k.dir) * s - SPUR.z + SPUR.weite / 2) * m, r * 0.8, r * 1.2, -k.dir, 0, 7);
            b.fill();
        }
        if ((this.verwehUhr += dt) > 4) { this.verwehUhr = 0; b.fillStyle = 'rgba(0,0,0,0.035)'; b.fillRect(0, 0, SPUR.punkte, SPUR.punkte); }
        if ((this.spurUhr += dt) > 0.4) { this.spurUhr = 0; this.u.uSpuren.value.needsUpdate = true; }
    }

    boden()
    {
        // Innen feines Gitter, nach außen gröber. Eine doppelte Reihe liegt genau am Schnitt durch den Hügel.
        const reihe = (mitte, n, weite) => Array.from({ length: n * 2 + 1 }, (_, i) => { const t = (i - n) / n; return mitte + weite * (0.2 * t + 0.8 * t * t * t); });
        // Am Schnitt selbst bleibt ein Spalt offen, dort sieht man in die Höhle.
        const X = reihe(-4, 120, 190), Z = [...reihe(-4.6, 105, 175).filter(z => Math.abs(z - BAU.schnitt) > 0.05), BAU.schnitt, BAU.schnitt + 0.004].sort((a, b) => a - b);
        const p = [], i = [];
        for (const z of Z) for (const x of X) p.push(x, hoehe(x, z), z);
        for (let a = 0; a < Z.length - 1; a++) for (let b = 0; b < X.length - 1; b++) { if (Z[a] === BAU.schnitt && X[b + 1] > BAU.kammer.x - 2.5 && X[b] < -9.6) continue; const q = a * X.length + b; i.push(q, q + X.length, q + 1, q + 1, q + X.length, q + X.length + 1); }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setIndex(i);
        g.computeVertexNormals();
        // Am Schnitt sollen beide Kanten waagerechtes Gelände zeigen
        const nor = g.attributes.normal, pos = g.attributes.position;
        for (let k = 0; k < pos.count; k++) if (Math.abs(pos.getZ(k) - BAU.schnitt) < 0.01) nor.setXYZ(k, 0, 1, 0);
        this.grund = new THREE.Mesh(g, this.stoff({}, { bild: `
            vec2 w = vWelt.xz;
            // Öffnung des Höhlengangs an der rechten Flanke
            if (w.x > ${(BAU.rechts - 1.9).toFixed(2)} && w.x < ${(BAU.rechts + 0.1).toFixed(2)} && vWelt.y > 0.06 && vWelt.y < 0.95 && abs(w.y - ${BAU.gang.toFixed(2)}) < 0.52 * sqrt(max(0.0, 1.0 - pow(vWelt.y / 0.98, 3.0)))) discard;
            float gross = rausch(w * 0.16), mittel = rausch(w * 0.7 + 9.0), fein = rausch(w * 5.0), korn = rausch(w * 34.0) * 0.6 + rausch(w * 71.0) * 0.4;
            float relief = rausch(w * 22.0) - rausch(w * 22.0 + uSonne.xz * 0.9);
            vec3 nadel = mix(vec3(0.1, 0.062, 0.038), vec3(0.27, 0.17, 0.1), fein * 0.4 + korn * 0.6);
            vec3 moos = mix(vec3(0.085, 0.12, 0.035), vec3(0.17, 0.21, 0.06), fein * 0.5 + korn * 0.5);
            vec3 gras = wiese(w) * (0.42 + 0.14 * fein + 0.2 * korn);
            vec3 sand = vec3(0.42, 0.33, 0.21) * (0.8 + 0.25 * fein + 0.15 * korn);
            float offen = max(max(smoothstep(15.0, 7.0, length(w - vec2(0.0, 3.0))), smoothstep(${JAGDWIESE.r + 6}.0, ${JAGDWIESE.r - 6}.0, length(w - vec2(${JAGDWIESE.x}.0, ${JAGDWIESE.z}.0)))), max(smoothstep(17.0, 9.0, length(w - vec2(${WEIDE.x}.0, ${WEIDE.z}.0))), smoothstep(10.0, 5.0, length(w - vec2(14.0, -8.0)))));
            offen = max(offen, smoothstep(2.0, 16.0, w.y - abs(w.x) * 0.8));
            vec3 f = mix(nadel, moos, smoothstep(0.42, 0.62, gross * 0.6 + mittel * 0.4));
            f = mix(f, gras, clamp(offen * 1.3 - mittel * 0.45, 0.0, 1.0));
            f = mix(f, sand, smoothstep(3.6, 0.6, length((w - vec2(-5.6, -3.6)) * vec2(0.8, 1.1)) + mittel * 1.6 - 0.8));
            // Einzelne Blätter, im Herbst viele
            vec2 bz = w * 7.0, bf = floor(bz), bo = fract(bz) - 0.3 - 0.4 * vec2(wuerfel(bf + 1.0), wuerfel(bf + 6.0)); float br = wuerfel(bf + 11.0), bw = br * 40.0;
            bo = mat2(cos(bw), -sin(bw), sin(bw), cos(bw)) * bo;
            f = mix(f, mix(vec3(0.3, 0.15, 0.05), vec3(0.62, 0.36, 0.07), wuerfel(bf + 4.0)), smoothstep(0.24, 0.18, length(bo * vec2(1.0, 1.9))) * step(1.0 - 0.06 - 0.5 * uHerbst * smoothstep(0.3, 0.6, mittel), br));
            f *= 1.0 + 0.3 * relief + 0.35 * (rausch(w * 130.0) - 0.5) * smoothstep(14.0, 3.0, vTiefe);
            float decke = smoothstep(0.0, 0.35, uSchnee * 1.25 - (1.0 - vNorm.y) * 1.2 - (mittel * 0.5 + fein * 0.22) * (1.0 - uSchnee));
            vec2 st = (w - vec2(${SPUR.x}.0, ${SPUR.z}.0)) / ${SPUR.weite}.0 + 0.5;
            float spur = all(lessThan(abs(st - 0.5), vec2(0.5))) ? texture2D(uSpuren, st).r : 0.0;
            float rand = all(lessThan(abs(st - 0.5), vec2(0.49))) ? texture2D(uSpuren, st + vec2(0.0009, 0.0006)).r : 0.0;
            vec3 weiss = mix(vec3(0.74, 0.79, 0.87), vec3(0.88, 0.9, 0.93), rausch(w * 1.3) * 0.7 + korn * 0.3);
            weiss = mix(weiss, vec3(0.42, 0.47, 0.58), spur * 0.85) + max(0.0, rand - spur) * 0.12;
            diffuseColor.rgb = mix(f, weiss, decke);` }));
        this.grund.castShadow = this.grund.receiveShadow = true;
        this.grund.material.shadowSide = THREE.DoubleSide;
        this.szene.add(this.grund);
    }

    hoehle()
    {
        const { schnitt: z0, links, rechts, kammer, gang } = BAU, g = new THREE.Group();
        const erde = this.stoff({ side: THREE.DoubleSide }, { bild: `
            float s = rausch(vWelt.xy * vec2(2.2, 9.0)) * 0.5 + rausch(vWelt.xy * 14.0) * 0.3 + rausch(vWelt.xz * 11.0) * 0.2;
            vec3 f = mix(vec3(0.13, 0.085, 0.052), vec3(0.34, 0.235, 0.145), s) * (0.75 + 0.45 * rausch(vWelt.xy * 60.0));
            f *= 1.0 + 0.55 * (rausch(vWelt.xy * 26.0 + vWelt.z * 9.0) - rausch(vWelt.xy * 26.0 + vWelt.z * 9.0 + vec2(-0.4, 0.5)));
            vec2 kz = vWelt.xy * 4.5 + vWelt.z * 3.0, kf = floor(kz); float kr = wuerfel(kf + 2.0);
            vec2 km = fract(kz) - 0.35 - 0.3 * vec2(wuerfel(kf + 5.0), wuerfel(kf + 9.0));
            f = mix(f, vec3(0.3, 0.27, 0.23) * (0.5 + 0.7 * rausch(kz * 4.0)), smoothstep(0.05, 0.0, length(km * vec2(0.7 + kr, 1.5)) - 0.3 * (kr - 0.72)) * step(0.76, kr) * step(vNorm.y, 0.5));
            if (vNorm.y > 0.9) f = mix(vec3(0.25, 0.165, 0.095), vec3(0.44, 0.32, 0.19), rausch(vWelt.xz * 6.0) * 0.6 + rausch(vWelt.xz * 50.0) * 0.4);
            float tief = vWelt.z > ${(z0 - 0.03).toFixed(2)} ? 0.0 : 1.0;
            f = mix(f, vec3(0.055, 0.038, 0.025), (1.0 - tief) * smoothstep(0.5, 0.05, vNorm.x + 0.25 * rausch(vWelt.xy * 5.0)));
            diffuseColor.rgb = f * mix(1.0, 0.8, tief);` });
        // Umriss von Kammer und Gang im Schnitt, von links unten im Uhrzeigersinn
        const oben = x => x < -11 ? 0.12 + 1.2 * Math.sqrt(Math.max(0, 1 - ((x - kammer.x) / 2.45) ** 2)) : 0;
        const rand = [];
        for (let i = 0; i <= 40; i++) {
            const x = THREE.MathUtils.lerp(kammer.x - 2.42, rechts - 0.2, i / 40);
            const y = Math.max(oben(x), x > -11.6 ? 0.93 + 0.05 * Math.sin(x * 5) : 0);
            rand.push([x, i === 0 ? 0.001 : Math.max(0.02, Math.min(y + 0.03 * Math.sin(x * 9), huegel(x, z0 - 0.01) - 0.05))]);
        }
        // Vorderseite als senkrechter Streifen zwischen Höhlendecke und Hügelkante. Die Normale trägt in x den Abstand zur Oberkante.
        const p = [], n = [], idx = [], N = 150;
        // Kurz vor dem Ausgang bleibt die Erde stehen, sonst sähe man von außen durch den Hügel hindurch
        const decke = x => { if (x < rand[0][0] || x > -9.7) return 0; const i = Math.min(39, Math.floor((x - rand[0][0]) / (rand[1][0] - rand[0][0]))), t = (x - rand[i][0]) / (rand[i + 1][0] - rand[i][0]); return THREE.MathUtils.lerp(rand[i][1], rand[i + 1][1], t); };
        for (let i = 0; i <= N; i++) {
            const x = THREE.MathUtils.lerp(links, rechts + 0.1, i / N), o = Math.max(huegel(x, z0 - 0.001) + hoehe(x, z0 + 0.05), -0.05), u = Math.min(o, decke(x) || -0.15);
            for (let j = 0; j <= 6; j++) { const y = THREE.MathUtils.lerp(u, o, j / 6); p.push(x, y, z0 + 0.01); n.push(o - y, 0, 1); }
        }
        for (let i = 0; i < N; i++) for (let j = 0; j < 6; j++) { const a = i * 7 + j; idx.push(a, a + 7, a + 1, a + 1, a + 7, a + 8); }
        const front = new THREE.BufferGeometry();
        front.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        front.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
        front.setIndex(idx);
        // Innenraum: der Umriss wird nach hinten immer kleiner
        const ip = [], ii = [], R = 7;
        for (let r = 0; r <= R; r++) for (const [x, y] of rand) {
            const t = r / R, gross = x < -10.4, tiefe = gross ? 1.75 : 1.32, eng = Math.sqrt(1 - t * t);
            ip.push(gross ? kammer.x + (x - kammer.x) * (0.45 + 0.55 * eng) : x, y * eng - 0.04 * t, z0 - t * tiefe);
        }
        const B = rand.length;
        for (let r = 0; r < R; r++) for (let b = 0; b < B - 1; b++) { const a = r * B + b; ii.push(a, a + 1, a + B, a + 1, a + B + 1, a + B); }
        const innen = new THREE.BufferGeometry();
        innen.setAttribute('position', new THREE.Float32BufferAttribute(ip, 3));
        innen.setIndex(ii);
        innen.computeVertexNormals();
        const sohle = new THREE.BoxGeometry(9.2, 0.2, 4.4, 23, 1, 1).translate(-11.6, -0.088, z0 - 2.17);
        // Am Ausgang taucht die Sohle unter das Gelände, so bleibt weder Lücke noch Kante
        for (let i = 0, q = sohle.attributes.position; i < q.count; i++) if (q.getX(i) > -7.9) q.setY(i, -0.06 - (q.getX(i) + 7.8) * 0.15);
        // Erde hinter dem Gang, sonst sähe man vom Ausgang aus am Innenraum vorbei in den hohlen Hügel
        const hinter = new THREE.Shape([[-z0, 1.8], ...Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [-z0 + t * 1.32, 0.93 * Math.sqrt(1 - t * t)]; }), [-z0 + 4.4, 0], [-z0 + 4.4, 1.8]].map(q => new THREE.Vector2(...q)));
        const wand = new THREE.ShapeGeometry(hinter).rotateY(Math.PI / 2).translate(-9.4, 0, 0);
        // Seitenwand des Gangs, dicht unter der Hügelflanke
        const zs = gang - 0.53, flanke = Array.from({ length: 13 }, (_, i) => { const x = -9.4 + i * 0.14; return new THREE.Vector2(x, Math.min(1.25, Math.max(0.01, hoehe(x, zs) - 0.012))); });
        const seite = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-9.4, 0), ...flanke, new THREE.Vector2(-7.72, 0)])).translate(0, 0, zs);
        for (const geo of [front, innen, sohle, wand, seite]) { const m = new THREE.Mesh(geo, erde); m.receiveShadow = true; g.add(m); }
        // Wurzeln und Steine um den Eingang
        const holz = this.stoff({ color: '#4a3524' });
        const wurzeln = [];
        const wurzel = (dick, ...punkte) => {
            const k = new THREE.CatmullRomCurve3(punkte.map(q => V(...q))), t = new THREE.TubeGeometry(k, 14, dick, 5), q = t.attributes.position;
            // Zur Spitze hin dünner
            for (let i = 0; i < q.count; i++) { const u = Math.floor(i / 6) / 14, m = k.getPointAt(u); q.setXYZ(i, ...V(q.getX(i), q.getY(i), q.getZ(i)).sub(m).multiplyScalar(1 - 0.85 * u).add(m).toArray()); }
            wurzeln.push(t);
        };
        wurzel(0.024, [-9.5, 1.75, z0 - 0.5], [-8.7, 1.15, z0 - 0.25], [-8.1, 0.7, z0 + 0.06], [-7.8, 0.05, z0 + 0.12]);
        wurzel(0.02, [-9.3, 1.7, -6.3], [-8.4, 1.1, -6.25], [-7.9, 0.55, -6.2], [-7.5, 0, -6.1]);
        for (let i = 0; i < 30; i++) {
            const x = rnd(links + 0.8, -9.3), o = hoehe(x, z0 - 0.01), lang = Math.min(rnd(0.12, 0.7), o - decke(x) + 0.12), zug = rnd(-0.18, 0.18);
            if (lang > 0.1) wurzel(rnd(0.006, 0.017), [x, o - 0.03, z0 + 0.005], [x + zug * 0.6 + rnd(-0.04, 0.04), o - lang * 0.4, z0 + 0.025], [x + zug * 0.5, o - lang * 0.7, z0 + 0.03], [x + zug, o - lang, z0 + 0.03]);
        }
        const netz = new THREE.Mesh(mergeGeometries(wurzeln), holz);
        netz.castShadow = true;
        g.add(netz);
        this.szene.add(g);
    }

    /** Büschel als Bild: Nadeln oder Blätter auf durchsichtigem Grund */
    bueschel(art)
    {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const b = c.getContext('2d');
        b.translate(128, 128);
        const strich = (x, y, w, l, f, d) => { b.strokeStyle = f; b.lineWidth = d; b.beginPath(); b.moveTo(x, y); b.lineTo(x + Math.cos(w) * l, y + Math.sin(w) * l); b.stroke(); };
        if (art === 'kiefer') for (let i = 0; i < 46; i++) {
            const w = rnd(0, 6.28), r = Math.sqrt(zufall()) * 88, x = Math.cos(w) * r, y = Math.sin(w) * r * 0.72, h = rnd(0.55, 1);
            for (let j = 0; j < 22; j++) strich(x, y, rnd(0, 6.28), rnd(14, 34), `rgb(${105 * h + 20},${138 * h + 26},${72 * h + 22})`, 2);
        }
        if (art === 'fichte') for (let i = 0; i < 9; i++) {
            const w = -Math.PI / 2 + (i - 4) * 0.27, l = 118 - Math.abs(i - 4) * 9;
            for (let t = 0; t < 1; t += 0.03) for (const s of [-1, 1]) { const h = 0.6 + 0.4 * t; strich(Math.cos(w) * l * t, 96 + Math.sin(w) * l * 1.7 * t, w + s * 0.8, 15, `rgb(${46 + 34 * t * h},${66 + 48 * t * h},${46 + 22 * t * h})`, 3); }
        }
        if (art === 'blatt') for (let i = 0; i < 95; i++) {
            const w = rnd(0, 6.28), r = Math.sqrt(zufall()) * 112, h = rnd(150, 255);
            b.fillStyle = `rgb(${h},${h},${h})`;
            b.beginPath();
            b.ellipse(Math.cos(w) * r, Math.sin(w) * r, 10, 6.5, rnd(0, 3), 0, 7);
            b.fill();
        }
        if (art === 'farn') for (let i = 0; i < 9; i++) {
            const w = -Math.PI / 2 + (i - 4) * 0.33;
            for (let t = 0.1; t < 1; t += 0.045) for (const s of [-1, 1]) { const h = 0.65 + 0.35 * t; strich(Math.cos(w) * 118 * t, 118 + Math.sin(w) * 205 * t, w + s * 1.15, 26 * (1 - t) + 5, `rgb(${190 * h},${205 * h},${150 * h})`, 4); }
        }
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        return t;
    }

    wald()
    {
        const bild = { kiefer: this.bueschel('kiefer'), fichte: this.bueschel('fichte'), birke: this.bueschel('blatt') };
        const quad = (g, ort, drehung, normal) => {
            const q = new THREE.PlaneGeometry(g, g).applyMatrix4(new THREE.Matrix4().compose(ort, new THREE.Quaternion().setFromEuler(drehung), V(1, 1, 1)));
            // Rundum gleichmäßig beleuchtet: die Normale zeigt aus der Krone heraus
            for (let i = 0; i < 4; i++) q.attributes.normal.setXYZ(i, normal.x, normal.y, normal.z);
            return q;
        };
        const kegel = (h, r0, r1, seg, biegung = 0) => {
            const g = new THREE.CylinderGeometry(r1, r0, h, seg, 5, true).translate(0, h / 2, 0), p = g.attributes.position;
            for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + biegung * Math.sin(p.getY(i) / h * 2.6));
            return g;
        };
        const ast = (von, bis, r) => { const d = bis.clone().sub(von); return new THREE.CylinderGeometry(r * 0.4, r, d.length(), 5, 1, true).translate(0, d.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(von.x, von.y, von.z); };
        const euler = () => new THREE.Euler(rnd(-0.9, 0.9), rnd(0, 6.28), rnd(-0.5, 0.5));
        const form = (art, fein) => {
            const holz = [], laub = [];
            if (art === 'kiefer') {
                holz.push(kegel(12.5, 0.21, 0.07, fein ? 10 : 5, 0.22));
                const n = fein ? 17 : 10;
                for (let i = 0; i < n; i++) {
                    const y = 7.6 + i / n * 5.2, w = i * 2.4, r = rnd(0.9, 2.1) * (1 - (i / n) ** 2 * 0.65), ende = V(Math.cos(w) * r, y + rnd(0, 0.7), Math.sin(w) * r);
                    if (fein) holz.push(ast(V(0.1, y - 0.4, 0), ende, 0.05));
                    for (let j = 0; j < (fein ? 4 : 2); j++) laub.push(quad(fein ? rnd(1.2, 1.9) : 2.3, ende.clone().add(V(rnd(-0.6, 0.6), rnd(-0.1, 0.5), rnd(-0.6, 0.6))), euler(), ende.clone().setY(1.6 + 1.2 * i / n).normalize()));
                }
                if (fein) for (let i = 0; i < 6; i++) { const w = i * 2.1, y = 3 + i * 0.75; holz.push(ast(V(0, y, 0), V(Math.cos(w) * rnd(0.4, 0.9), y + 0.05, Math.sin(w) * rnd(0.4, 0.9)), 0.022)); }
            }
            if (art === 'fichte') {
                holz.push(kegel(11, 0.18, 0.03, fein ? 8 : 5));
                const lagen = fein ? 22 : 9;
                for (let i = 0; i < lagen; i++) {
                    const t = i / lagen, r = (1.75 * (1 - t) + 0.3) * rnd(0.85, 1.12), y = 0.8 + t * 9.8, n = fein ? 6 : 4;
                    for (let j = 0; j < n; j++) {
                        const w = j / n * 6.28 + i * 1.3 + rnd(-0.3, 0.3), q = new THREE.PlaneGeometry(r * (fein ? 1.15 : 1.9), r * 1.2).translate(0, r * 0.55, 0).rotateX(2.15 - 0.5 * t + rnd(-0.22, 0.22)).rotateY(w).translate(0, y + rnd(-0.1, 0.5), 0);
                        for (let k = 0; k < 4; k++) q.attributes.normal.setXYZ(k, Math.sin(w) * 0.75, 0.65, Math.cos(w) * 0.75);
                        laub.push(q);
                    }
                }
            }
            if (art === 'birke') {
                holz.push(kegel(10, 0.14, 0.03, fein ? 9 : 5, 0.3));
                const n = fein ? 22 : 7;
                for (let i = 0; i < n; i++) {
                    const y = 3.8 + i / n * 6, w = i * 2.4, r = rnd(0.7, 1.7) * Math.sin(0.5 + i / n * 2.4), ende = V(Math.cos(w) * r, y + 0.5, Math.sin(w) * r);
                    holz.push(ast(V(0.15, y - 0.5, 0), ende, 0.03));
                    for (let j = 0; j < (fein ? 3 : 2); j++) laub.push(quad(fein ? rnd(1.1, 1.7) : 2.7, ende.clone().add(V(rnd(-0.5, 0.5), rnd(-0.6, 0.3), rnd(-0.5, 0.5))), euler(), ende.clone().setY(0.9).normalize()));
                }
            }
            return [mergeGeometries(holz.map(g => g.toNonIndexed())), mergeGeometries(laub)];
        };
        const wind = 'transformed.xz += 0.035 * position.y * 0.12 * sin(uZeit * 0.9 + fuss.x * 0.3 + position.y * 0.5) + 0.02 * sin(uZeit * 2.3 + position.xz * 3.0);';
        const weiss = 'float auf = smoothstep(0.35, 0.75, rausch(vWelt.xz * 1.7 + vWelt.y) * 0.5 + vNorm.y * 0.5) * uSchnee; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.83, 0.87, 0.93), auf * 0.75);';
        const rinde = {
            kiefer: 'float s = rausch(vec2(atan(vNorm.x, vNorm.z) * 5.0, vWelt.y * 1.6)) * 0.6 + rausch(vec2(atan(vNorm.x, vNorm.z) * 11.0, vWelt.y * 5.0)) * 0.4; diffuseColor.rgb = mix(vec3(0.13, 0.095, 0.075), vec3(0.3, 0.215, 0.16), s); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.25, 0.115) * (0.7 + 0.5 * s), smoothstep(3.5, 7.5, vWelt.y));',
            fichte: 'diffuseColor.rgb = vec3(0.17, 0.115, 0.08) * (0.7 + 0.6 * rausch(vec2(atan(vNorm.x, vNorm.z) * 7.0, vWelt.y * 4.0)));',
            birke: 'float s = rausch(vec2(atan(vNorm.x, vNorm.z) * 1.6 + 5.0, vWelt.y * 6.0)); diffuseColor.rgb = mix(vec3(0.72, 0.69, 0.63), vec3(0.06), smoothstep(0.66, 0.74, s + 0.15 * smoothstep(1.3, 0.0, vWelt.y)));',
        };
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), hoch = V(0, 1, 0);
        this.fernwald = [];
        for (const art of ['kiefer', 'fichte', 'birke']) for (const fein of [true, false]) {
            const orte = BAEUME.filter(b => b.art === art && (Math.hypot(b.x, b.z + 4) < 42) === fein);
            if (!orte.length) continue;
            const [holz, laub] = form(art, fein);
            const teile = [[holz, this.stoff({ side: art === 'birke' ? THREE.DoubleSide : THREE.FrontSide }, { ort: wind, bild: rinde[art] + (art === 'birke' ? '' : ' diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9), uSchnee * smoothstep(0.55, 0.8, rausch(vWelt.yz * vec2(0.6, 2.0)) * 0.5 + vNorm.x * 0.5));'), loch: true })],
                [laub, this.stoff({ map: bild[art], alphaTest: 0.42, side: THREE.DoubleSide, color: { kiefer: '#f2f2d8', fichte: '#d3dccb', birke: '#ffffff' }[art] }, { ort: wind + ' vKrone = vec2(length(position.xz), position.y);', kopf: 'varying vec2 vKrone;', blatt: true, loch: true, bild: `diffuseColor.rgb *= mix(0.5, 1.2, smoothstep(0.1, 1.9, vKrone.x + ${art === 'fichte' ? 'vKrone.y * 0.13' : 'max(0.0, vKrone.y - 8.0) * 0.22'}));` + (art === 'birke' ? 'if (wuerfel(floor(vMapUv * 9.0) + floor(vWelt.xz * 0.7)) > uBelaubt) discard; diffuseColor.rgb *= uLaub;' : weiss) })]];
            for (const [g, s] of teile) {
                const netz = new THREE.InstancedMesh(g, s, orte.length);
                orte.forEach((b, i) => netz.setMatrixAt(i, m.compose(V(b.x, hoehe(b.x, b.z) - 0.05, b.z), q.setFromAxisAngle(hoch, b.dreh), V(b.s, b.s * (0.92 + 0.16 * (i % 5) / 5), b.s))));
                // Kein Baum hat genau die Farbe des nächsten
                if (s.map) orte.forEach((b, i) => netz.setColorAt(i, hilf.setRGB(1 + 0.2 * Math.sin(i * 7.3), 1 + 0.12 * Math.sin(i * 4.1), 1 + 0.16 * Math.sin(i * 9.7)).multiplyScalar(0.92 + 0.16 * Math.sin(i * 2.9))));
                netz.castShadow = fein;
                netz.receiveShadow = !s.map && fein;
                netz.frustumCulled = false;
                this.szene.add(netz);
                if (!fein) this.fernwald.push(netz);
            }
        }
        // Findling, an dem das Rudel markiert, und ein paar kleinere Steine
        const kugel = new THREE.IcosahedronGeometry(1, 4).deleteAttribute('normal').deleteAttribute('uv'), stein = mergeVertices(kugel), p = stein.attributes.position;
        for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)), f = 0.82 - 0.16 * Math.abs(Math.sin(v.x * 2.6 + v.z * 1.7 + 0.6)) + 0.13 * Math.sin(v.x * 4 + 1) * Math.cos(v.y * 3 + v.z * 2.5) + 0.07 * Math.sin(v.z * 8 + v.y * 5); p.setXYZ(i, v.x * f, Math.max(-0.4, v.y * f), v.z * f); }
        stein.computeVertexNormals();
        const steine = [[MARKSTEIN.x, MARKSTEIN.z, 0.62, 0.5], [6.9, 5.2, 0.3, 0.2], [-7, -2.9, 0.2, 0.14], [9.5, -3.5, 0.5, 0.35], [18.5, -5, 0.7, 0.5], [11, -13, 0.8, 0.6], [-14, 3.5, 0.6, 0.4], [-19, -6, 0.9, 0.7], [BACH(-6) - 1.9, -6, 0.35, 0.25], [BACH(-2) + 1.8, -2, 0.5, 0.35], [BACH(-13) - 1.7, -13, 0.4, 0.3]];
        const s = new THREE.InstancedMesh(stein, this.stoff({}, { bild: `vec2 sp = vWelt.xz * 5.0 + vWelt.y * vec2(4.0, 5.5); float s = rausch(sp) * 0.45 + rausch(sp * 3.1) * 0.3 + rausch(sp * 9.0) * 0.25;
            diffuseColor.rgb = mix(vec3(0.1, 0.098, 0.095), vec3(0.4, 0.38, 0.35), s) * (1.0 + 0.6 * (rausch(sp * 3.0) - rausch(sp * 3.0 + vec2(0.4, -0.3))));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.46, 0.47, 0.36), smoothstep(0.66, 0.72, rausch(sp * 1.6 + 20.0)) * 0.7);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.14, 0.035) * (0.6 + 0.9 * rausch(sp * 12.0)), smoothstep(0.6, 0.95, vNorm.y * 0.6 + rausch(vWelt.xz * 3.0) * 0.5) * 0.8);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.88, 0.93), smoothstep(0.25, 0.6, vNorm.y) * uSchnee);` }), steine.length);
        steine.forEach(([x, z, r, h], i) => s.setMatrixAt(i, m.compose(V(x, hoehe(x, z) + h * 0.25, z), q.setFromAxisAngle(hoch, i * 1.7), V(r, h * 1.3, r * 0.85))));
        s.castShadow = s.receiveShadow = true;
        this.szene.add(s);
        // Umgestürzter Stamm am Rand der Lichtung
        const stamm = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.24, 6.4, 12, 4).rotateZ(Math.PI / 2 + 0.02).rotateY(0.5).translate(6.5, 0.2, -4.4), this.stoff({}, { bild: 'float s = rausch(vec2(vWelt.x * 1.5, vWelt.y * 22.0 + vWelt.z * 16.0)); diffuseColor.rgb = mix(vec3(0.15, 0.11, 0.08), vec3(0.36, 0.28, 0.2), s); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.14, 0.2, 0.06), vec3(0.84, 0.88, 0.93), uSchnee), smoothstep(0.3, 0.8, vNorm.y + rausch(vWelt.xz * 4.0) * 0.3 - 0.1) * 0.85);' }));
        stamm.castShadow = stamm.receiveShadow = true;
        this.szene.add(stamm);
    }

    bewuchs()
    {
        // Grasbüschel aus gebogenen Halmen
        const halme = [];
        for (let i = 0; i < 7; i++) {
            const w = i * 2.4 + rnd(0, 0.5), h = rnd(0.55, 1), weg = 0.09 + 0.27 * Math.sqrt(i / 7), b = 0.034, bug = rnd(0.15, 0.4), g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute([-b, 0, 0, b, 0, 0, -b * 0.75, h * 0.55, bug * 0.3, b * 0.75, h * 0.55, bug * 0.3, 0, h, bug], 3));
            g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(5).fill([0, 1, 0]).flat(), 3));
            g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
            halme.push(g.rotateY(rnd(0, 6.28)).translate(Math.sin(w) * weg, 0, Math.cos(w) * weg));
        }
        for (const g of halme) for (let k = 0; k < 5; k++) g.attributes.normal.setXYZ(k, 0, 1, 0);
        const gras = mergeGeometries(halme), m = new THREE.Matrix4(), q = new THREE.Quaternion(), hoch = V(0, 1, 0);
        const setze = (netz, n, ort) => {
            let i = 0;
            for (let versuch = 0; versuch < n * 6 && i < n; versuch++) { const o = ort(); if (!o) continue; netz.setMatrixAt(i, m.compose(V(o.x, hoehe(o.x, o.z) - 0.02, o.z), q.setFromAxisAngle(hoch, rnd(0, 6.28)), V(o.s, o.s * rnd(0.7, 1.25), o.s))); i++; }
            netz.count = i;
            netz.frustumCulled = false;
            netz.receiveShadow = true;
            this.szene.add(netz);
            return netz;
        };
        const verboten = (x, z) => (z < BAU.schnitt + 0.12 && z > BAU.schnitt - 0.04 && x > BAU.links && x < BAU.rechts) || (Math.abs(z - BAU.gang) < 0.75 && x > -9.4 && x < BAU.rechts + 1.6) || Math.abs(x - BACH(z)) < 1.6 || Math.abs(z - STRASSE_Z) < 4.6 || Math.hypot(x + 5.6, (z + 3.6) * 1.2) < 2.6;
        const grasstoff = this.stoff({ side: THREE.DoubleSide }, {
            blatt: true,
            ort: 'transformed.y *= 1.0 - 0.86 * uSchnee; transformed.xz += position.y * position.y * vec2(0.1, 0.06) * (sin(uZeit * 1.6 + fuss.x * 0.7 + fuss.z * 0.5) + 0.5 * sin(uZeit * 3.7 + fuss.x * 2.0)); vHalm = position.y;',
            kopf: 'varying float vHalm;', bild: 'diffuseColor.rgb = wiese(vWelt.xz) * mix(0.42, 1.3, vHalm) * (0.8 + 0.4 * wuerfel(floor(vWelt.xz * 9.0))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.78, 0.82), uSchnee * smoothstep(0.4, 1.0, vHalm) * 0.5);',
        });
        this.gras = setze(new THREE.InstancedMesh(gras, grasstoff, 34000), 34000, () => {
            const wo = zufall(), r = Math.sqrt(zufall()), w = rnd(0, 6.28);
            const [mx, mz, weite, s] = wo < 0.62 ? [0, 4, 18, 0.42] : wo < 0.7 ? [14, -8, 10, 0.42] : wo < 0.76 ? [-12, -7.6, 5, 0.4] : wo < 0.92 ? [JAGDWIESE.x, JAGDWIESE.z, 34, 0.62] : [WEIDE.x, WEIDE.z, 15, 0.3];
            const x = mx + Math.sin(w) * r * weite, z = mz + Math.cos(w) * r * weite;
            if (verboten(x, z)) return null;
            // In der Mitte der Lichtung liegt das Gras flach, dort lebt das Rudel
            const niedrig = wo < 0.7 ? 0.36 + 0.5 * sanft(6, 16, Math.hypot(x - mx, z - mz)) * sanft(3, 7, Math.hypot(x + 11, z + 3)) : wo < 0.76 ? 0.55 : 1;
            return { x, z, s: s * niedrig * rnd(0.7, 1.4) };
        });
        // Überhängendes Gras an der Kante des Baus
        setze(new THREE.InstancedMesh(gras, grasstoff, 170), 170, () => { const x = rnd(BAU.links + 0.3, BAU.rechts - 1.3); return { x, z: BAU.schnitt - 0.03, s: rnd(0.2, 0.42) }; });
        // Blumen stehen in Gruppen auf der Lichtung
        const kopf = new THREE.CircleGeometry(0.018, 6).rotateX(-Math.PI / 2 + 0.5).translate(0, 0.25, 0), farben = ['#fff8ea', '#ffd84a', '#b79af0', '#fff8ea'], gruppen = Array.from({ length: 34 }, () => { const w = rnd(0, 6.28), r = rnd(4, 17); return [Math.sin(w) * r, 4 + Math.cos(w) * r]; });
        this.blumen = setze(new THREE.InstancedMesh(mergeGeometries([kopf, kopf.clone().translate(0.13, 0.03, 0.06), kopf.clone().translate(-0.05, -0.04, 0.15)]), this.stoff({ side: THREE.DoubleSide }, { blatt: true, ort: 'transformed *= uBluete; transformed.xz += position.y * position.y * vec2(0.1, 0.06) * sin(uZeit * 1.6 + fuss.x * 0.7 + fuss.z * 0.5);' }), 900), 900, () => {
            const g = gruppen[Math.floor(zufall() * gruppen.length)], x = g[0] + (zufall() + zufall() - 1) * 2.4, z = g[1] + (zufall() + zufall() - 1) * 2.4;
            return verboten(x, z) || huegel(x, z) > 0 ? null : { x, z, s: rnd(0.7, 1.2) };
        });
        for (let i = 0; i < this.blumen.count; i++) { const p = this.blumen.instanceMatrix.array; this.blumen.setColorAt(i, hilf.set(farben[Math.floor(rausch2(p[i * 16 + 12], p[i * 16 + 14]) * 4)])); }
        // Farn, Heide und Blaubeeren im Wald
        const kreuz = [0, 1.05, 2.1].map(w => { const g = new THREE.PlaneGeometry(1.1, 0.8).translate(0, 0.38, 0).rotateX(-0.25).rotateY(w); for (let k = 0; k < 4; k++) g.attributes.normal.setXYZ(k, 0, 1, 0); return g; });
        const busch = (farbstart, bild, menge, groesse, winter) => {
            const s = this.stoff({ map: this.bueschel(bild), alphaTest: 0.4, side: THREE.DoubleSide, color: farbstart }, { loch: true, blatt: true, ort: 'transformed.xz += position.y * 0.03 * sin(uZeit * 1.3 + fuss.xz);', bild: `if (${winter} > 0.0 && wuerfel(floor(vMapUv * 14.0)) < uSchnee * ${winter}) discard; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.86, 0.92), uSchnee * smoothstep(0.35, 0.8, vMapUv.y) * 0.8);` });
            return setze(new THREE.InstancedMesh(mergeGeometries(kreuz.map(g => g.clone())), s, menge), menge, () => {
                const b = BAEUME[Math.floor(zufall() * 420)], w = rnd(0, 6.28), r = rnd(0.5, 2.8), x = b.x + Math.sin(w) * r, z = b.z + Math.cos(w) * r;
                if (verboten(x, z) || Math.hypot(x, z - 2) < 10 || Math.hypot(x - 14, z + 8) < 6.5 || Math.hypot(x + 3.5, z + 1) < 6 || huegel(x, z) > 0) return null;
                return { x, z, s: groesse * rnd(0.6, 1.3) };
            });
        };
        this.buesche = [busch('#5f7a35', 'farn', 700, 1, 0.75), busch('#46592a', 'blatt', 900, 0.62, 0.3), busch('#8a5a78', 'blatt', 260, 0.45, 0.2)];
        for (const b of this.buesche) b.userData.voll = b.count;
        this.gras.userData.voll = this.gras.count;
        this.blumen.userData.voll = this.blumen.count;
    }

    bach()
    {
        const p = [], uv = [], i = [], n = 150;
        for (let k = 0; k <= n; k++) { const z = -90 + k * 1.15, x = BACH(z), y = Math.min(hoehe(x - 2.2, z), hoehe(x + 2.2, z)) - 0.16; for (const s of [-1, 1]) { p.push(x + s * 2.3, y, z); uv.push(s, z); } }
        for (let k = 0; k < n; k++) i.push(k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 1, k * 2 + 2, k * 2 + 3);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute('stelle', new THREE.Float32BufferAttribute(uv, 2));
        g.setIndex(i);
        g.computeVertexNormals();
        this.wasser = new THREE.Mesh(g, new THREE.ShaderMaterial({
            transparent: true, fog: true, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { himmel: { value: new THREE.Color() }, glanz: { value: new THREE.Color() }, richtung: { value: V(0, 1, 0) }, zeit: { value: 0 }, eis: { value: 0 } }]),
            vertexShader: `attribute vec2 stelle; varying vec2 s; varying vec3 w; #include <fog_pars_vertex>\nvoid main() { s = stelle; w = position; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}`.replace('; #include', ';\n#include'),
            fragmentShader: `uniform vec3 himmel, glanz, richtung; uniform float zeit, eis; varying vec2 s; varying vec3 w;\n#include <fog_pars_fragment>\n${RAUSCHEN}
                void main() {
                    vec2 q = w.xz * vec2(2.4, 1.3) + vec2(0.0, zeit * 0.9);
                    float a = rausch(q) + 0.5 * rausch(q * 2.3 + 4.0);
                    vec3 n = normalize(vec3(rausch(q + vec2(0.2, 0)) + 0.5 * rausch(q * 2.3 + vec2(4.4, 4.0)) - a, 1.5, rausch(q + vec2(0, 0.2)) + 0.5 * rausch(q * 2.3 + vec2(4.0, 4.4)) - a));
                    vec3 blick = normalize(cameraPosition - w);
                    float f = 0.06 + 0.94 * pow(1.0 - max(dot(n, blick), 0.0), 4.0);
                    vec3 c = mix(vec3(0.045, 0.05, 0.035), mix(himmel, vec3(dot(himmel, vec3(0.33))) * vec3(0.75, 1.0, 1.15), 0.7) * mix(0.35, 0.8, smoothstep(0.55, 1.05, a)), f) + glanz * pow(max(dot(reflect(-blick, n), richtung), 0.0), 60.0);
                    c = mix(c, himmel * 0.75 + 0.12, eis * smoothstep(0.35, 0.8, abs(s.x) + rausch(w.xz * 2.0) * 0.4));
                    gl_FragColor = vec4(c, 0.93);
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                    #include <fog_fragment>
                }`,
        }));
        this.szene.add(this.wasser);
    }

    /** Nebelschwaden am Boden, vor allem in der Dämmerung */
    dunst()
    {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const b = c.getContext('2d'), g = b.createRadialGradient(64, 64, 4, 64, 64, 64);
        g.addColorStop(0, 'rgba(255,255,255,0.6)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.2)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        b.fillStyle = g;
        b.fillRect(0, 0, 128, 128);
        const bild = new THREE.CanvasTexture(c);
        this.schwaden = Array.from({ length: 16 }, (_, i) => {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bild, transparent: true, depthWrite: false, fog: false }));
            const x = i < 11 ? rnd(-32, 34) : JAGDWIESE.x + rnd(-24, 24), z = i < 11 ? rnd(-30, -9) : JAGDWIESE.z + rnd(-26, -8);
            s.position.set(x, hoehe(x, z) + rnd(0.5, 1.3), z);
            s.scale.set(rnd(14, 26), rnd(2.4, 4.6), 1);
            s.userData = { x, w: rnd(0, 6) };
            this.szene.add(s);
            return s;
        });
    }

    flocken()
    {
        const n = 1500, p = new Float32Array(n * 3);
        for (let i = 0; i < n * 3; i++) p[i] = Math.random();
        const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3));
        this.schneefall = new THREE.Points(g, new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, uniforms: { zeit: this.u.uZeit, menge: { value: 0 }, mitte: { value: V(0, 0, 0) } },
            vertexShader: `uniform float zeit; uniform vec3 mitte; varying float a; void main() {
                vec3 p = position * vec3(34.0, 14.0, 34.0) + vec3(sin(zeit * 0.4 + position.y * 20.0), -zeit * (0.7 + position.x * 0.5), cos(zeit * 0.3 + position.x * 20.0));
                p = mod(p - mitte, vec3(34.0, 14.0, 34.0)) + mitte - vec3(17.0, 5.0, 17.0);
                vec4 m = viewMatrix * vec4(p, 1.0); a = smoothstep(0.6, 2.5, -m.z) * smoothstep(19.0, 12.0, -m.z);
                gl_PointSize = 42.0 * (0.5 + position.z) / -m.z; gl_Position = projectionMatrix * m; }`,
            fragmentShader: 'uniform float menge; varying float a; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.92, 0.95, 1.0), smoothstep(0.5, 0.1, d) * a * menge * 0.75); }',
        }));
        this.schneefall.frustumCulled = false;
        this.szene.add(this.schneefall);
    }

    strasse()
    {
        const g = this.strassenbild = new THREE.Group();
        const band = new THREE.PlaneGeometry(320, 6.4, 1, 1).rotateX(-Math.PI / 2).translate(0, 0.05, STRASSE_Z);
        const asphalt = new THREE.Mesh(band, this.stoff({}, { bild: `float m = abs(vWelt.z - ${STRASSE_Z}.0); diffuseColor.rgb = vec3(0.075, 0.077, 0.08) * (0.8 + 0.4 * wuerfel(floor(vWelt.xz * 20.0))); if ((m < 0.08 && fract(vWelt.x / 8.0) < 0.5) || abs(m - 2.95) < 0.06) diffuseColor.rgb = vec3(0.7); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.74, 0.8), uSchnee * smoothstep(0.5, 0.75, rausch(vWelt.xz * vec2(0.15, 2.0))) * 0.7);` }));
        asphalt.receiveShadow = true;
        g.add(asphalt);
        this.autos = [];
        for (const [i, f] of ['#8a2f2a', '#c9ccd0', '#31485f'].entries()) {
            const a = new THREE.Group(), lack = new THREE.MeshLambertMaterial({ color: f }), glas = new THREE.MeshLambertMaterial({ color: '#1c252b' }), dunkel = new THREE.MeshLambertMaterial({ color: '#121212' });
            const form = new THREE.Shape([[-2.1, 0.35], [-2.1, 0.85], [-1.5, 0.95], [-0.9, 1.42], [0.6, 1.44], [1.25, 0.98], [2.05, 0.82], [2.15, 0.35]].map(p => new THREE.Vector2(...p)));
            a.add(new THREE.Mesh(new THREE.ExtrudeGeometry(form, { depth: 1.6, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, 0, -0.8), lack));
            a.add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.34, 1.79).translate(-0.15, 1.17, 0), glas));
            for (const x of [-1.35, 1.35]) a.add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.78, 16).rotateX(Math.PI / 2).translate(x, 0.34, 0), dunkel));
            for (const z of [-0.6, 0.6]) {
                a.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6).translate(2.16, 0.66, z), new THREE.MeshBasicMaterial({ color: '#fff3cf' })));
                a.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6).translate(-2.13, 0.72, z), new THREE.MeshBasicMaterial({ color: '#d3261a' })));
            }
            const strahl = new THREE.Mesh(new THREE.ConeGeometry(2, 13, 20, 1, true).rotateZ(Math.PI / 2).scale(1, 0.35, 1).translate(8.6, 0.55, 0), new THREE.MeshBasicMaterial({ color: '#ffe9b5', transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
            a.add(strahl);
            a.userData = { x: -80 + i * 62, sinn: i % 2 ? -1 : 1, v: 17 + i * 2 };
            a.rotation.y = i % 2 ? Math.PI : 0;
            this.autos.push(a);
            g.add(a);
        }
        // Grünbrücke: bewachsene Platte mit Rampen, breit genug für Wild
        const br = this.bruecke = new THREE.Group(), beton = this.stoff({ color: '#8d8a83' });
        const profil = [[-17, -0.4], [-6.4, 4.9], [6.4, 4.9], [17, -0.4]];
        const flaeche = new THREE.PlaneGeometry(15, 34, 24, 50).rotateX(-Math.PI / 2), fp = flaeche.attributes.position;
        for (let i = 0; i < fp.count; i++) { const z = fp.getZ(i), x = fp.getX(i), t = profil.findIndex(q => q[0] >= z) || 1, [a, b] = [profil[t - 1], profil[t]]; fp.setY(i, a[1] + (b[1] - a[1]) * sanft(a[0], b[0] + 0.001, z) + 0.6 + 0.4 * sanft(5.5, 7.2, Math.abs(x)) + 0.12 * Math.sin(x * 2 + z)); }
        flaeche.computeVertexNormals();
        const gruen = new THREE.Mesh(flaeche, this.stoff({ side: THREE.DoubleSide }, { bild: 'diffuseColor.rgb = mix(uGras * (0.35 + 0.7 * rausch(vWelt.xz * 3.0)), vec3(0.82, 0.86, 0.92), uSchnee);' }));
        gruen.castShadow = gruen.receiveShadow = true;
        br.add(gruen);
        for (const z of [-4.6, 4.6]) br.add(new THREE.Mesh(new THREE.BoxGeometry(15, 5.4, 0.7).translate(0, 2.7, z), beton));
        const seite = new THREE.Shape([[-17, -0.6], [-6.4, 5.3], [6.4, 5.3], [17, -0.6], [4.6, -0.6], [4.6, 4.4], [-4.6, 4.4], [-4.6, -0.6]].map(q => new THREE.Vector2(...q)));
        for (const x of [-7.5, 7.5]) { const w = new THREE.Mesh(new THREE.ShapeGeometry(seite).rotateY(Math.PI / 2).translate(x, 0, 0), this.stoff({ color: '#8d8a83', side: THREE.DoubleSide })); w.castShadow = true; br.add(w); }
        const strauch = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), this.stoff({ color: '#4c6330' }, { bild: 'diffuseColor.rgb *= 0.6 + 0.8 * rausch(vWelt.xy * 6.0 + vWelt.z * 5.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9), uSchnee * smoothstep(0.2, 0.7, vNorm.y));' }), 22);
        for (let i = 0; i < 22; i++) strauch.setMatrixAt(i, new THREE.Matrix4().makeScale(rnd(0.5, 0.9), rnd(0.4, 0.9), rnd(0.5, 0.9)).setPosition((i % 2 ? 6.4 : -6.4) + rnd(-0.4, 0.4), 5.9, -6 + i * 0.57));
        br.add(strauch);
        br.position.set(BRUECKE_X, 0, STRASSE_Z);
        g.add(br);
        this.szene.add(g);
    }

    weide()
    {
        this.zaun = new THREE.Group();
        const n = 26, r = WEIDE.r + 0.6, pfahl = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 6).translate(0, 0.55, 0), new THREE.MeshLambertMaterial({ color: '#f2efe6' }), n), linien = [];
        const ort = (i, y) => { const w = i / n * Math.PI * 2, x = WEIDE.x + Math.sin(w) * r, z = WEIDE.z + Math.cos(w) * r; return V(x, hoehe(x, z) + y, z); };
        for (let i = 0; i < n; i++) {
            pfahl.setMatrixAt(i, new THREE.Matrix4().setPosition(ort(i, 0)));
            for (const y of [0.18, 0.4, 0.62, 0.84, 1.05]) linien.push(ort(i, y), ort(i + 1, y));
        }
        this.zaun.add(pfahl, new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(linien), new THREE.LineBasicMaterial({ color: '#f0dfa8' })));
        this.szene.add(this.zaun);
    }

    rabenbild()
    {
        const stoff = new THREE.MeshLambertMaterial({ color: '#2b2e38', side: THREE.DoubleSide });
        const leib = mergeGeometries([
            new THREE.SphereGeometry(1, 14, 10).scale(0.075, 0.075, 0.17).rotateX(-0.35).translate(0, 0.17, 0),
            new THREE.SphereGeometry(0.052, 12, 8).translate(0, 0.285, 0.155), new THREE.ConeGeometry(0.02, 0.09, 8).rotateX(Math.PI / 2 + 0.1).translate(0, 0.28, 0.235),
            new THREE.SphereGeometry(1, 10, 6).scale(0.045, 0.012, 0.12).rotateX(0.2).translate(0, 0.1, -0.22), new THREE.CylinderGeometry(0.006, 0.006, 0.12, 5).translate(0.03, 0.05, 0.01), new THREE.CylinderGeometry(0.006, 0.006, 0.12, 5).translate(-0.03, 0.05, 0.01),
        ]);
        const fluegel = new THREE.ShapeGeometry(new THREE.Shape([[0, 0.1], [0.24, 0.13], [0.46, 0.05], [0.55, -0.06], [0.36, -0.11], [0, -0.12]].map(p => new THREE.Vector2(...p)))).rotateX(Math.PI / 2);
        this.raben = Array.from({ length: 4 }, () => {
            const g = new THREE.Group(), L = new THREE.Mesh(fluegel, stoff), R = new THREE.Mesh(fluegel, stoff), k = new THREE.Mesh(leib, stoff);
            L.position.set(0.05, 0.2, 0.03);
            R.position.set(-0.05, 0.2, 0.03);
            R.scale.x = -1;
            for (const x of [L, R, k]) { x.castShadow = true; g.add(x); }
            this.szene.add(g);
            return { g, L, R, k };
        });
    }

    aktualisiere(rudel, leben, dt, kamera, ziel)
    {
        const { u, jetzt } = this, soll = ZEITEN[leben.tageszeit], a = this.sofort ? 1 : 1 - Math.exp(-dt * 1.6), tag = rudel.tag;
        this.sofort = false;
        u.uZeit.value += dt;
        for (const [k, v] of Object.entries(soll)) {
            if (typeof v === 'string') jetzt[k].lerp(hilf.set(v), a);
            else if (Array.isArray(v)) jetzt[k].lerp(V(...v).normalize(), a).normalize();
            else jetzt[k] += (v - jetzt[k]) * a;
        }
        const s = u.uSchnee.value = schnee(tag);
        farbe(JAHR.gras, tag, u.uGras.value);
        farbe(JAHR.laub, tag, u.uLaub.value);
        u.uGrau.value = Math.max(0, jetzt.stern - 0.12) * 0.75;
        u.uBelaubt.value = verlauf([[1, 0], [96, 0], [128, 1], [285, 1], [318, 0], [366, 0]], tag);
        u.uBluete.value = verlauf([[1, 0], [105, 0], [135, 1], [225, 1], [265, 0], [366, 0]], tag);
        u.uHerbst.value = verlauf([[1, 0.3], [90, 0.1], [130, 0], [255, 0], [295, 1], [330, 0.8], [366, 0.3]], tag);
        u.uSonne.value.copy(jetzt.sonne);
        u.uSonnenlicht.value.copy(jetzt.licht).multiplyScalar(jetzt.staerke);
        this.himmelsstoff.uniforms.stern.value = jetzt.stern;
        this.himmelsstoff.uniforms.glut.value = jetzt.glut;
        this.kuppel.position.copy(kamera.position);
        this.szene.fog.color.copy(jetzt.nebel);
        this.szene.fog.density = jetzt.dichte * (1 + 0.15 * s);
        this.sonne.color.copy(jetzt.licht);
        this.sonne.intensity = jetzt.staerke * (1 - 0.2 * s);
        this.fuell.color.copy(jetzt.himmel);
        this.fuell.groundColor.copy(jetzt.erde).lerp(hilf.set('#aab6c8').multiplyScalar(jetzt.stern > 0.5 ? 0.35 : 0.8), s * 0.7);
        this.fuell.intensity = jetzt.fuell * (1 - 0.12 * s);
        // Der Schatten folgt dem Blick in ganzen Metern, sonst flimmern die Kanten
        const m = this.sonne.target.position.set(Math.round(ziel.x), 0, Math.round(ziel.z));
        this.sonne.position.copy(m).addScaledVector(jetzt.sonne, 65);
        const w = this.wasser.material.uniforms;
        w.himmel.value.copy(jetzt.unten).lerp(jetzt.oben, 0.4);
        w.glanz.value.copy(jetzt.licht);
        w.richtung.value.copy(jetzt.sonne);
        w.zeit.value = u.uZeit.value;
        w.eis.value = s;
        for (const x of this.schwaden) { x.position.x = x.userData.x + 3 * Math.sin(u.uZeit.value * 0.05 + x.userData.w); x.material.color.copy(jetzt.nebel).lerp(hilf.set('#fff'), 0.12); x.material.opacity = 0.16 + 0.4 * jetzt.glut + 0.12 * jetzt.stern; }
        this.schneefall.material.uniforms.menge.value = s > 0.9 && tag % 9 < 6 ? 1 : 0;
        this.schneefall.visible = s > 0.9;
        this.schneefall.material.uniforms.mitte.value.copy(kamera.position);

        const { strasse, schafe } = rudel.ereignisse;
        this.strassenbild.visible = Boolean(strasse);
        this.bruecke.visible = Boolean(strasse?.bruecke);
        this.zaun.visible = Boolean(schafe?.schutz);
        if (strasse) for (const x of this.autos) {
            x.userData.x += x.userData.v * x.userData.sinn * dt;
            if (Math.abs(x.userData.x) > 130) x.userData.x = -130 * x.userData.sinn;
            x.position.set(x.userData.x, 0.05, STRASSE_Z + 1.6 * x.userData.sinn);
            x.children.at(-1).visible = leben.tageszeit !== 'tag';
        }
        leben.raben.forEach((r, i) => {
            const { g, L, R, k } = this.raben[i], fliegt = r.flug < 1, schlag = Math.sin(u.uZeit.value * 17 + i);
            g.position.set(r.p.x, r.p.y + (fliegt ? 0.1 : 0), r.p.z);
            g.rotation.y = r.dir;
            L.visible = R.visible = fliegt;
            L.rotation.z = schlag * 0.75 + 0.1;
            R.rotation.z = -L.rotation.z;
            const pick = Math.sin(u.uZeit.value * 1.3 + i * 2);
            k.rotation.x = fliegt ? 0.35 : pick > 0.6 ? Math.abs(Math.sin(u.uZeit.value * 7)) * 0.7 : 0;
        });
        this.zeichneSpuren(leben.alleTiere, dt);
    }

    /** Weniger Pflanzen und Schatten für schwächere Rechner */
    spare(stufe)
    {
        for (const x of [this.gras, ...this.buesche, this.blumen]) x.count = Math.floor(x.userData.voll * [1, 0.6, 0.4, 0.3][stufe]);
        if (stufe === 2) { this.sonne.shadow.mapSize.set(1024, 1024); this.sonne.shadow.map?.dispose(); this.sonne.shadow.map = null; }
        if (stufe === 3) this.sonne.castShadow = false;
    }
}
