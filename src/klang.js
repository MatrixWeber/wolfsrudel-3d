// Künstliches Heulen aus Oszillatoren. Klingt nur, wenn das Rudel in der Szene heult.
let ton = null, ziel = null, stumm = false;

function starte()
{
    ton = new AudioContext();
    ziel = ton.createGain();
    // Nachhall des Waldes: abklingendes Rauschen als Raumantwort
    const lang = ton.sampleRate * 3.2, raum = ton.createBuffer(2, lang, ton.sampleRate), hall = ton.createConvolver(), nass = ton.createGain();
    for (const c of [0, 1]) { const d = raum.getChannelData(c); for (let i = 0; i < lang; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / lang) ** 3.2; }
    hall.buffer = raum;
    nass.gain.value = 0.5;
    ziel.connect(ton.destination);
    ziel.connect(hall).connect(nass).connect(ton.destination);
    ziel.gain.value = stumm ? 0 : 1;
}

/** Ein Ruf: steigt an, hält mit leichtem Beben und fällt am Ende ab. */
function ruf(ab, hoch, laut, seite)
{
    const d = 3.4 + Math.random() * 1.2, huelle = ton.createGain(), pan = ton.createStereoPanner(), beben = ton.createOscillator(), hub = ton.createGain();
    pan.pan.value = seite;
    beben.frequency.value = 4.6 + Math.random();
    hub.gain.setValueAtTime(0, ab);
    hub.gain.linearRampToValueAtTime(hoch * 0.012, ab + d * 0.6);
    beben.connect(hub);
    huelle.gain.setValueAtTime(0, ab);
    huelle.gain.linearRampToValueAtTime(laut, ab + 0.5);
    huelle.gain.setValueAtTime(laut, ab + d * 0.65);
    huelle.gain.exponentialRampToValueAtTime(0.0004, ab + d);
    const mund = ton.createBiquadFilter();
    Object.assign(mund, { type: 'lowpass' });
    mund.Q.value = 2;
    mund.frequency.setValueAtTime(hoch * 1.3, ab);
    mund.frequency.linearRampToValueAtTime(hoch * 2.6, ab + d * 0.4);
    mund.frequency.linearRampToValueAtTime(hoch * 1.2, ab + d);
    for (const [form, faktor, anteil] of [['sine', 1, 0.8], ['triangle', 1.002, 0.35], ['sawtooth', 1, 0.09]]) {
        const o = ton.createOscillator(), g = ton.createGain(), f = hoch * faktor;
        o.type = form;
        g.gain.value = anteil;
        o.frequency.setValueAtTime(f * 0.58, ab);
        o.frequency.exponentialRampToValueAtTime(f, ab + 0.75);
        o.frequency.linearRampToValueAtTime(f * 0.96, ab + d * 0.66);
        o.frequency.exponentialRampToValueAtTime(f * 0.6, ab + d);
        hub.connect(o.frequency);
        o.connect(g).connect(mund);
        o.start(ab);
        o.stop(ab + d);
    }
    mund.connect(huelle).connect(pan).connect(ziel);
    beben.start(ab);
    beben.stop(ab + d);
}

/** Startet die Rufe für so viele Stimmen. Muss auf eine Nutzereingabe folgen, sonst sperrt der Browser den Ton. */
export function heule(stimmen)
{
    if (!ton) starte();
    ton.resume();
    ziel.gain.setTargetAtTime(stumm ? 0 : 1, ton.currentTime, 0.05);
    for (let i = 0; i < Math.min(stimmen, 6); i++)
        for (let r = 0; r < (stimmen > 1 ? 3 : 1); r++) ruf(ton.currentTime + 0.1 + i * 0.7 + r * 5.2, 360 + ((i * 97) % 190) + Math.random() * 25, 0.17 / Math.sqrt(Math.min(stimmen, 6)), (i % 2 ? 1 : -1) * Math.min(0.8, i * 0.2));
}
/** Blendet laufende Rufe aus und beendet sie. */
export function still()
{
    if (!ton) return;
    const alt = ton, aus = ziel;
    aus.gain.setTargetAtTime(0, alt.currentTime, 0.25);
    ton = ziel = null;
    setTimeout(() => alt.close(), 1500);
}
export function setzeStumm(an) { stumm = an; if (ton) ziel.gain.setTargetAtTime(an ? 0 : 1, ton.currentTime, 0.05); }
