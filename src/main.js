import { EREIGNISSE, Rudel, SPRUENGE, klasse } from './modell.js';
import { STRASSE_Z, SOMMERPLATZ, WEIDE } from './gelaende.js';
import { GESTEN, Rudelleben } from './verhalten.js';
import { KAPITEL, starteKapitel } from './leben.js';
import { Szene } from './szene.js';
import { heule, setzeStumm, still } from './klang.js';
import { aktuelleSprache, dauer, nenne, setzeSprache, SPRACHEN, t } from './sprache.js';
import { TEXTE } from './texte.js';
import { Vector3 } from 'three';

const $ = s => document.querySelector(s);
const TAG_SEKUNDEN = 2;
const URSACHE = { schwaeche: 'Schwäche', krankheit: 'Krankheit', hunger: 'Hunger', verkehr: 'Autounfall', abschuss: 'illegaler Abschuss', alter: 'Altersschwäche', kampf: 'Kampf mit fremden Wölfen', raeude: 'Räude' };
const leinwand = $('#bild'), szene = new Szene(leinwand);

let rudel, leben, auswahl = null, tempo = 1, offen = 0, gelesen = 0;
let kapitel = null, kapitelPause = false, heulte = false, tageszeit = 'daemmerung', baumstand = '';

const zeige = () => kapitel === null ? leben : szene.kapitelleben;
const dialogOffen = () => Boolean($('dialog[open]'));
const datum = tag => new Date(2023, 0, tag).toLocaleDateString(aktuelleSprache(), { day: 'numeric', month: 'long' });
const alterText = tage => tage < 14 ? dauer(tage, 'day') : tage < 90 ? dauer(Math.floor(tage / 7), 'week') : tage < 730 ? dauer(Math.floor(tage / 30.42), 'month') : dauer(Math.floor(tage / 365), 'year');

/** Beschriftet ein Element und merkt sich den deutschen Satz für einen späteren Sprachwechsel. */
function setze(e, satz, werte) { e.satz = satz; e.werte = werte; e.innerHTML = t(satz, werte); }

/** Zeigt das Rudel dort, wo es gerade lebt. */
const uebersicht = () => leben.zentrum === SOMMERPLATZ ? szene.zeigeOrt(SOMMERPLATZ, 12) : szene.zeigeUebersicht();

function neuesRudel()
{
    rudel = Rudel.neu(Math.floor(Math.random() * 1e6));
    leben = new Rudelleben(rudel, tageszeit);
    offen = gelesen = 0;
    $('#meldungen').replaceChildren();
    waehle(null);
    szene.leere();
    uebersicht();
    nachSchritt();
}

// --- Stammbaum und Karte ---

function kopf(w)
{
    const [fell, hell] = [['#8d8171', '#e4dccb'], ['#76614a', '#dcc7a6'], ['#6b6c6b', '#d8d8d2'], ['#9a7b58', '#ead7b8'], ['#5d554c', '#cfc4b2']][Math.floor(w.fell * 5)];
    return `<svg viewBox="0 0 40 42" aria-hidden="true"><path fill="${fell}" d="M5 1l10 9h10L35 1l2 18-6 8-6 13h-10L9 27l-6-8z"/><path fill="${hell}" d="M3 19l12 3 5 7 5-7 12-3-6 8-6 13h-10L9 27z"/><path fill="#2b211b" d="M8 6l5 6-5 3zM32 6l-5 6 5 3zM16.500 34h7l-2 4h-3z"/><path fill="#f0a63c" d="M11 19.500l5 1.800-1 1.700-3-1zM29 19.500l-5 1.800 1 1.700 3-1z"/></svg>`;
}
function knopf(w)
{
    const v = w.verbleib, b = document.createElement('button');
    b.className = `kind${v ? ' fort' : ''}`;
    b.dataset.id = w.id;
    const rolle = v ? v.art === 'tot' ? 'gestorben' : 'abgewandert' : w.eltern ? w.geschlecht === 'w' ? 'Mutter' : 'Vater' : '';
    b.innerHTML = `${kopf(w)}${nenne(w.name)}<small>${rolle && t(rolle, w)}</small>`;
    b.setAttribute('aria-pressed', auswahl?.wolf === w);
    b.onclick = () => waehle(w, !v);
    return b;
}
function zeichneBaum()
{
    const stand = rudel.alle.map(w => w.id + (w.verbleib?.art ?? '')).join() + (auswahl?.wolf.id ?? '');
    if (stand === baumstand) return;
    baumstand = stand;
    const paar = document.createElement('div');
    paar.className = 'paar';
    // Fehlt ein Elternteil, bleibt der letzte an seinem Platz blass sichtbar
    for (const g of ['w', 'm']) { const w = rudel.alle.findLast(x => x.eltern && x.geschlecht === g && !x.verbleib) ?? rudel.alle.findLast(x => x.eltern && x.geschlecht === g); paar.append(knopf(w)); }
    const wuerfe = Map.groupBy(rudel.alle.filter(w => w.mutter !== null), w => w.geboren);
    const letzte = [...wuerfe].sort((a, b) => a[0] - b[0]).filter(([geboren, l]) => rudel.zeit - geboren < 365 || l.some(w => !w.verbleib)).slice(-3);
    const fokus = document.activeElement?.closest?.('#baum')?.querySelector(':focus')?.dataset.id;
    $('#baum').replaceChildren(paar, ...letzte.map(([geboren, liste]) => {
        const d = document.createElement('div'), h = document.createElement('h3'), r = document.createElement('div');
        d.className = 'wurf';
        h.textContent = t(rudel.zeit - geboren < 365 ? 'Welpen' : rudel.zeit - geboren < 730 ? 'Jährlinge' : 'Erwachsene Kinder');
        r.append(...liste.map(knopf));
        d.append(h, r);
        return d;
    }));
    if (fokus) $(`#baum [data-id="${fokus}"]`)?.focus();
}

const ROLLE = {
    eltern: w => w.geschlecht === 'w' ? 'Mutter des Rudels' : 'Vater des Rudels',
    welpe: () => 'Welpe', jaehrling: () => 'Jährling', erwachsen: w => w.geschlecht === 'w' ? 'Erwachsene Tochter' : 'Erwachsener Sohn',
};
const ERKLAERUNG = {
    eltern: 'Die Eltern haben das Rudel gegründet. Sie gehen oft voran und bekommen in der Regel als Einzige Welpen.',
    welpe: 'Welpen lernen im Spiel alles, was sie später brauchen. Etwa jeder zweite überlebt das erste Jahr nicht.',
    jaehrling: 'Jährlinge helfen beim Füttern und passen auf die Welpen auf. Bald werden sie selbst losziehen.',
    erwachsen: 'In diesem Alter verlassen fast alle Wölfe ihre Eltern und suchen einen Partner.',
};
function waehle(w, folgen = false)
{
    const k = w && leben.koerper.get(w.id);
    auswahl = w ? { wolf: w, k } : null;
    if (folgen && k) szene.folge(k);
    else if (szene.folgt) szene.folge(null);
    $('#karte').hidden = !w;
    if (w) zeichneKarte();
    zeichneBaum();
}
function zeichneKarte()
{
    const { wolf: w, k } = auswahl, v = w.verbleib, tage = (v?.zeit ?? rudel.zeit) - w.geboren;
    const art = w.eltern ? 'eltern' : klasse(tage), name = id => rudel.alle.find(x => x.id === id)?.name;
    const karte = $('#karte');
    if (karte.dataset.id !== `${w.id}${v?.art}`) {
        karte.dataset.id = `${w.id}${v?.art}`;
        karte.innerHTML = `<button class="zu" aria-label="${t('Karte schließen')}">×</button><h2>${nenne(w.name)}</h2><p class="rolle"></p><p class="tut"></p><dl><dt>${t('Alter')}</dt><dd class="alter"></dd><dt>${t('Eltern')}</dt><dd>${w.mutter ? t('{a} und {b}', { a: name(w.mutter), b: name(w.vater) }) : t('aus einem anderen Rudel')}</dd><dt class="kr" hidden>${t('Fell')}</dt><dd class="kr" hidden>${t('kahle Stellen durch Räude')}</dd></dl><p class="info"></p>${v ? '' : '<div class="knoepfe"><button class="folgen"></button></div>'}`;
        karte.querySelector('.zu').onclick = () => waehle(null);
        const f = karte.querySelector('.folgen');
        if (f) f.onclick = () => szene.folge(szene.folgt ? null : auswahl.k);
    }
    const zeile = (s, text) => { const e = karte.querySelector(s); if (e && e.textContent !== text) e.textContent = text; };
    zeile('.rolle', t(ROLLE[art](w), w));
    zeile('.alter', alterText(tage));
    zeile('.info', t(ERKLAERUNG[art]));
    const ursache = URSACHE[v?.ursache];
    zeile('.tut', v ? v.art === 'tot' ? t(ursache ? 'Gestorben. Ursache: {ursache}' : 'Gestorben', { ursache, geschlecht: w.geschlecht }) : t('Ist abgewandert und sucht ein eigenes Revier', w) : `${nenne(w.name)} ${t(k?.status ?? 'ruht')}`);
    zeile('.folgen', t(szene.folgt ? 'Nicht mehr folgen' : 'Folgen'));
    for (const e of karte.querySelectorAll('.kr')) e.hidden = w.raeude < 0.25;
}

// --- Rudelzeit ---

function nachSchritt(sprung = false)
{
    leben.abgleichen(sprung);
    const neu = rudel.meldungen.slice(gelesen);
    gelesen = rudel.meldungen.length;
    for (const m of neu.slice(-3)) melde(m);
    if (auswahl) {
        auswahl.k = leben.koerper.get(auswahl.wolf.id);
        if (!auswahl.k && szene.folgt) szene.folge(null);
        zeichneKarte();
    }
    zeichneBaum();
    zeichneDatum();
    $('#zeiger').style.left = `${(rudel.tag - 1) / 3.65}%`;
    if ($('#ereigniswahl').matches(':popover-open')) zeichneEreignisse();
    if (rudel.ende && !dialogOffen()) {
        const [a, b] = rudel.alle.filter(w => w.eltern && w.verbleib).sort((a, b) => a.verbleib.zeit - b.verbleib.zeit).slice(-2);
        if (rudel.ende === 'beide') setze($('#endetext'), '{a} und {b} sind tot. Ohne die Eltern hält die Familie nicht zusammen.', { a: a.name, b: b.name });
        else setze($('#endetext'), '{name} ist tot, und bis zur Paarungszeit kam kein neuer Partner. Ohne Elternpaar hält die Familie nicht zusammen.', b ?? a);
        $('#ereigniswahl').hidePopover();
        $('#endedialog').showModal();
    }
}
function zeichneDatum()
{
    const zahl = rudel.woelfe.length;
    $('#datum').innerHTML = `${datum(rudel.tag)}<small>${t(zahl === 1 ? 'Jahr {jahr}, 1 Wolf' : 'Jahr {jahr}, {zahl} Wölfe', { jahr: rudel.jahr, zahl })}</small>`;
}
function melde({ zeit, text, art })
{
    const p = document.createElement('p'), b = document.createElement('b'), s = document.createElement('span');
    p.className = art;
    b.tag = zeit % 365 + 1;
    b.textContent = datum(b.tag);
    setze(s, text);
    p.append(b, s);
    $('#meldungen').append(p);
    while ($('#meldungen').children.length > 3) $('#meldungen').firstChild.remove();
    setTimeout(() => { p.classList.add('weg'); setTimeout(() => p.remove(), 700); }, 8000 + s.textContent.length * 40);
}
function setzeTempo(t)
{
    tempo = t;
    for (const b of $('#tempo').children) b.setAttribute('aria-pressed', Number(b.dataset.tempo) === t);
}
function setzeTageszeit(t)
{
    tageszeit = leben.tageszeit = t;
    for (const b of $('#tageszeit').children) b.setAttribute('aria-pressed', b.dataset.zeit === t);
}
for (const b of $('#tempo').children) b.onclick = () => setzeTempo(Number(b.dataset.tempo));
for (const b of $('#tageszeit').children) b.onclick = () => setzeTageszeit(b.dataset.zeit);
for (const [art, tag] of Object.entries(SPRUENGE)) {
    const b = document.createElement('button');
    setze(b, { winter: 'Winter', paarung: 'Paarungszeit', geburt: 'Geburt', sommer: 'Sommerplatz', herbst: 'Herbst' }[art]);
    b.style.left = `${(tag - 1) / 3.65}%`;
    b.onclick = () => {
        rudel.bis(tag);
        szene.land.loescheSpuren();
        szene.land.sofort = true;
        nachSchritt(true);
        offen = 0;
        if (auswahl?.k && szene.folgt) szene.folge(auswahl.k);
        else if (art === 'geburt') szene.fahre(new Vector3(-10.6, 1.7, 1.4), new Vector3(-11.8, 0.6, -5.4));
        else uebersicht();
    };
    $('#spruenge').append(b);
}

// --- Jagd, Heulen, Gesten, Ereignisse ---

$('#jagd').onclick = () => { if (!leben.starteJagd()) melde({ zeit: rudel.zeit, text: 'Gerade ist kein Wolf bereit zur Jagd.', art: '' }); };
$('#heulen').onclick = () => { leben.starteHeulen(); };
$('#regieEnde').onclick = () => leben.beendeRegie();
$('#uebersicht').onclick = () => { waehle(null); uebersicht(); };
for (const [art, { name }] of Object.entries(GESTEN)) {
    const b = document.createElement('button');
    setze(b, name);
    b.onclick = () => {
        $('#gestenwahl').hidePopover();
        if (!leben.starteGeste(art, auswahl?.k)) melde({ zeit: rudel.zeit, text: 'Dafür braucht es zwei wache Wölfe.', art: '' });
    };
    $('#gestenwahl .liste').append(b);
}

const FALL = {
    beute: 'Es gibt weniger Wild. Das Rudel hungert, und weniger Welpen überleben.',
    fremde: 'Ein anderes Rudel dringt ins Revier ein.',
    raeude: 'Milben befallen die Haut. Betroffene Wölfe verlieren Fell und werden schwach.',
    strasse: 'Autos sind für Wölfe eine der größten Gefahren.',
    schafe: 'Eine Herde weidet ohne Schutz in der Nähe des Rudels.',
};
const ORT = {
    strasse: () => szene.fahre(new Vector3(19, 6.5, -14.5), new Vector3(5, 1.6, STRASSE_Z)),
    schafe: () => szene.zeigeOrt(WEIDE, 20),
    fremde: () => szene.zeigeOrt({ x: 14, z: -23 }, 14),
};
function ausloesen(art) { $('#ereigniswahl').hidePopover(); rudel.ausloesen(art); waehle(null); nachSchritt(); ORT[art]?.(); }
function zeichneEreignisse()
{
    const e = rudel.ereignisse, liste = [];
    const fall = (name, text, knoepfe, hilfe) => {
        const d = document.createElement('div'), k = document.createElement('div');
        d.className = 'fall';
        d.innerHTML = `<h3>${t(name)}</h3><p>${t(text)}</p>`;
        const mach = ([satz, los]) => { const b = document.createElement('button'); b.textContent = t(satz); b.onclick = los; return b; };
        k.append(...knoepfe.map(mach));
        d.firstChild.after(k);
        if (hilfe) { const b = mach(hilfe); b.className = 'hilfe'; d.append(b); }
        liste.push(d);
    };
    for (const [art, { name }] of Object.entries(EREIGNISSE)) {
        const an = e[art];
        let text = FALL[art], hilfe = null;
        if (art === 'strasse' && an) { text = an.bruecke ? 'Die Grünbrücke führt Wölfe und Wild sicher über die Straße.' : text; if (!an.bruecke) hilfe = ['Grünbrücke bauen', () => { rudel.baueBruecke(); nachSchritt(); ORT.strasse(); }]; }
        if (art === 'schafe' && an) { text = [an.schutz ? '{herde} Schafe auf der Weide, {gerissen} gerissen. Zaun und Hunde schützen die Herde.' : '{herde} Schafe auf der Weide, {gerissen} gerissen. Die Herde ist ungeschützt.', an]; if (!an.schutz) hilfe = ['Elektrozaun und Herdenschutzhunde', () => { rudel.schuetzeHerde(); nachSchritt(); ORT.schafe(); }]; }
        const knoepfe = an ? ORT[art] ? [['Ansehen', () => { waehle(null); ORT[art](); }], ['Beenden', () => { rudel.beende(art); nachSchritt(); }]] : [['Beenden', () => { rudel.beende(art); nachSchritt(); }]] : [['Auslösen', () => ausloesen(art)]];
        fall(name, text, knoepfe, hilfe);
    }
    fall('Ein Elternteil stirbt', 'Findet der andere bis zur Paarungszeit einen neuen Partner, besteht das Rudel weiter.', rudel.eltern.map(w => [nenne(w.name), () => { $('#ereigniswahl').hidePopover(); rudel.stirbt(w, 'ereignis'); nachSchritt(); }]));
    const kinder = [...document.querySelectorAll('#ereigniswahl .liste button')], fokus = kinder.indexOf(document.activeElement);
    const stand = JSON.stringify(e, (k, v) => k === 'rest' ? undefined : v) + rudel.eltern.map(w => w.id);
    if ($('#ereigniswahl').dataset.stand === stand) return;
    $('#ereigniswahl').dataset.stand = stand;
    $('#ereigniswahl .liste').replaceChildren(...liste);
    if (fokus >= 0) document.querySelectorAll('#ereigniswahl .liste button')[fokus]?.focus();
}
$('#ereigniswahl').addEventListener('beforetoggle', zeichneEreignisse);

// --- Runas Leben ---

for (const [i, k] of KAPITEL.entries()) {
    const li = document.createElement('li'), b = document.createElement('button'), titel = document.createElement('span'), alter = document.createElement('small');
    setze(titel, k.name);
    setze(alter, k.text);
    b.append(titel, alter);
    b.onclick = () => zeigeKapitel(i);
    li.append(b);
    $('#kapitel ol').append(li);
}
function zeigeKapitel(n)
{
    leben.beendeRegie();
    waehle(null);
    kapitel = n;
    kapitelPause = false;
    szene.kapitelleben = starteKapitel(n);
    szene.leere();
    szene.folge(null);
    szene.sprung = true;
    [...$('#kapitel ol').children].forEach((li, i) => { li.className = i < n ? 'war' : ''; li.firstChild.toggleAttribute('aria-current', i === n); });
    $('#kapitelZurueck').disabled = n === 0;
    setze($('#kapitelVor'), n === KAPITEL.length - 1 ? 'Abschluss' : 'Weiter');
    setze($('#kapitelPause'), 'Pause');
    $('#kapitel').hidden = false;
    document.body.classList.add('kapitel');
}
function kapitelWeiter() { if (kapitel < KAPITEL.length - 1) zeigeKapitel(kapitel + 1); else if (!dialogOffen()) { kapitelPause = true; $('#lebensdialog').showModal(); } }
function kapitelSchluss()
{
    kapitel = null;
    szene.kapitelleben = null;
    $('#kapitel').hidden = true;
    document.body.classList.remove('kapitel');
    szene.leere();
    uebersicht();
}
$('#leben').onclick = () => zeigeKapitel(0);
$('#kapitelVor').onclick = kapitelWeiter;
$('#kapitelZurueck').onclick = () => zeigeKapitel(kapitel - 1);
$('#kapitelEnde').onclick = kapitelSchluss;
$('#kapitelPause').onclick = () => { kapitelPause = !kapitelPause; setze($('#kapitelPause'), kapitelPause ? 'Fortsetzen' : 'Pause'); };
$('#lebensdialog').onclose = e => { const nochmal = e.target.returnValue === 'nochmal'; e.target.returnValue = ''; if (nochmal) zeigeKapitel(0); else kapitelSchluss(); };

// --- Dialoge und Eingaben ---

$('#chef').onclick = () => {
    const [a, b] = rudel.eltern;
    if (b) setze($('#cheftext'), '{a} und {b} führen dieses Rudel. Nicht, weil sie alle anderen besiegt haben, sondern weil die anderen ihre Kinder sind.', { a: a.name, b: b.name });
    else setze($('#cheftext'), '{name} führt dieses Rudel gerade allein. Nicht durch Kampf, sondern als [Vater|Mutter].', a);
    $('#chefdialog').showModal();
};
$('#wissen').onclick = () => $('#wissensdialog').showModal();
$('#neu').onclick = neuesRudel;
$('#endedialog').onclose = neuesRudel;
$('#start').onclose = e => { if (e.target.returnValue === 'leben') zeigeKapitel(0); };
$('#ton').onclick = () => {
    const aus = $('#ton').getAttribute('aria-pressed') !== 'true';
    $('#ton').setAttribute('aria-pressed', aus);
    setze($('#ton'), aus ? 'Ton: aus' : 'Ton: an');
    setzeStumm(aus);
};

let druck = null;
leinwand.addEventListener('pointerdown', e => { druck = [e.clientX, e.clientY]; szene.fahrt = null; });
leinwand.addEventListener('pointerup', e => {
    if (!druck || Math.hypot(e.clientX - druck[0], e.clientY - druck[1]) > 6 || leben.regie || kapitel !== null) return;
    const k = szene.treffer(e.clientX, e.clientY, leben);
    waehle(k?.wolf ?? null, Boolean(k));
});
leinwand.addEventListener('pointermove', e => { if (!e.buttons) leinwand.classList.toggle('wolf', !leben.regie && kapitel === null && Boolean(szene.treffer(e.clientX, e.clientY, leben))); });
addEventListener('keydown', e => {
    if (dialogOffen() || document.querySelector(':popover-open')) return;
    if (e.key.startsWith('Arrow')) {
        e.preventDefault();
        if (leben.regie || kapitel !== null) return;
        if (szene.folgt) szene.folge(null);
        szene.fahrt = null;
        szene.tasten.add(e.key);
    }
    if (e.key !== 'Escape') return;
    if (kapitel !== null) kapitelSchluss();
    else if (leben.regie) leben.beendeRegie();
    else waehle(null);
});
addEventListener('keyup', e => szene.tasten.delete(e.key));
addEventListener('blur', () => szene.tasten.clear());

const leisten = new ResizeObserver(() => document.documentElement.style.setProperty('--fuss', `${($('#leiste').offsetHeight || $('#kapitel').offsetHeight || 24)}px`));
leisten.observe($('#leiste'));
leisten.observe($('#kapitel'));

// --- Sprachen ---

for (const e of document.querySelectorAll('body *')) {
    if (e.innerHTML in TEXTE) e.satz = e.innerHTML;
    if (e.ariaLabel in TEXTE) e.ariaSatz = e.ariaLabel;
}
for (const gruppe of document.querySelectorAll('.sprachen')) for (const [kuerzel, name] of Object.entries(SPRACHEN)) {
    const b = document.createElement('button');
    Object.assign(b, { type: 'button', textContent: kuerzel.toUpperCase(), title: name, ariaLabel: name, lang: kuerzel });
    b.onclick = () => { setzeSprache(kuerzel); uebersetzeSeite(); };
    gruppe.append(b);
}
function uebersetzeSeite()
{
    document.documentElement.lang = aktuelleSprache();
    document.title = t('Wolfsrudel 3D: Familie statt Alpha');
    for (const e of document.querySelectorAll('body *')) {
        if (e.satz) setze(e, e.satz, e.werte);
        if (e.ariaSatz) e.ariaLabel = t(e.ariaSatz);
    }
    for (const b of document.querySelectorAll('#meldungen b')) b.textContent = datum(b.tag);
    for (const b of document.querySelectorAll('.sprachen button')) b.setAttribute('aria-pressed', b.lang === aktuelleSprache());
    baumstand = $('#karte').dataset.id = $('#ereigniswahl').dataset.stand = '';
    zeichneBaum();
    zeichneDatum();
    zeichneEreignisse();
    if (auswahl) zeichneKarte();
}

// --- Hauptschleife ---

let vorher = performance.now(), kartenuhr = 0;
function bild(jetzt)
{
    requestAnimationFrame(bild);
    const roh = (jetzt - vorher) / 1000, dt = Math.min(roh, 0.05), l = zeige();
    vorher = jetzt;
    szene.pruefeTempo(roh);
    const ruht = dialogOffen() && !$('#start').open;
    // Während Jagd, Heulen und Gesten steht die Rudelzeit, beim Folgen läuft sie langsam
    if (kapitel === null && !leben.regie && !dialogOffen() && !rudel.ende) {
        offen += dt * tempo / (szene.folgt ? 12 : 1);
        while (offen >= TAG_SEKUNDEN && !rudel.ende) { offen -= TAG_SEKUNDEN; rudel.schritt(); nachSchritt(); }
    }
    const still_ = ruht || (kapitel !== null && kapitelPause);
    if (!still_) l.bewege(dt);
    // Ohne die Pause ginge der Abschlussdialog wieder auf, bevor sein close-Ereignis ankommt
    if (kapitel !== null && l.fertig && !kapitelPause && !dialogOffen()) return kapitelWeiter();

    if (l.heult !== heulte) { heulte = l.heult; if (heulte) heule(l.woelfe.filter(k => k.regie).length); else still(); }
    const inRegie = Boolean(l.regie);
    document.body.classList.toggle('regie', inRegie);
    $('#untertitel').hidden = !inRegie || !l.text;
    if (inRegie && $('#untertitel p').satz !== l.text) setze($('#untertitel p'), l.text);
    $('#blende').style.opacity = l.blende;
    if (auswahl && (kartenuhr += dt) > 0.4) { kartenuhr = 0; zeichneKarte(); }
    szene.zeichne(l, still_ ? 0 : dt, inRegie ? null : auswahl?.k);
}

neuesRudel();
uebersetzeSeite();
setzeTempo(1);
setzeTageszeit('daemmerung');
$('#start').showModal();
requestAnimationFrame(bild);
if (import.meta.env.DEV) Object.assign(window, { szene, hole: () => ({ rudel, leben: zeige(), kapitel }), zeigeKapitel });
